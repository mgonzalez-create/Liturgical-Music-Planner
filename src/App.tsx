import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, Cloud, CloudOff, Download, RefreshCw, Save } from 'lucide-react';
import {
  ActiveTab,
  AppSettings,
  CalendarDatabase,
  LiturgicalProgram,
  RepertoireHymn,
} from './types';
import { buildDefaultCalendarDatabase } from './data/litcal2027NA';
import { NOVEMBER_2026_SAMPLE } from './data/november2026Sample';
import { DEFAULT_REPERTOIRE } from './data/repertoire';
import {
  checkRepeats,
  generateProgramFromCalendar,
  makeId,
  MONTHS_EN,
  recalculateWeekdays,
} from './utils/programUtils';
import { triggerDownload } from './utils/textAndHtmlExport';
import {
  CloudWorkspaceState,
  loadCloudState,
  subscribeCloudState,
  supabaseConfigError,
  upsertCloudState,
} from './lib/supabase';
import { EditorView } from './components/EditorView';
import { PreviewView } from './components/PreviewView';
import { ImpositionView } from './components/ImpositionView';
import { RepertoireView } from './components/RepertoireView';
import { CalendarView } from './components/CalendarView';
import { LibraryDrawer } from './components/LibraryDrawer';
import { ExportModal } from './components/ExportModal';
import { PreviewModal, PreviewModalMode } from './components/PreviewModal';
import { PrintPortal } from './components/PrintPortal';

const STORAGE_KEYS = {
  programs: 'lc_programs_v2',
  activeId: 'lc_active_program_id_v2',
  draft: 'lc_active_draft_v2',
  calendar: 'lc_calendar_db_v2',
  repertoire: 'lc_repertoire_v2',
  settings: 'lc_settings_v2',
};

const DEFAULT_SETTINGS: AppSettings = {
  minRepeatDays: 6,
  checkAdjacentMonths: true,
  autoAddSaturdayAveMarisStella: true,
  defaultFontFamily: 'goudy',
  blankMissalPlaceholder: '___',
  printOrientation: 'landscape',
  warnBeforeClose: true,
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [calendarDb, setCalendarDb] = useState<CalendarDatabase>(() =>
    readStorage<CalendarDatabase>(STORAGE_KEYS.calendar, buildDefaultCalendarDatabase())
  );

  const [repertoire, setRepertoire] = useState<RepertoireHymn[]>(() =>
    readStorage<RepertoireHymn[]>(STORAGE_KEYS.repertoire, DEFAULT_REPERTOIRE)
  );

  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...readStorage<Partial<AppSettings>>(STORAGE_KEYS.settings, {}),
  }));

  const initialDraft = useMemo(() => {
    const stored = readStorage<LiturgicalProgram | null>(STORAGE_KEYS.draft, null);
    if (stored && Array.isArray(stored.days) && stored.id) return stored;
    return null;
  }, []);

  const [savedPrograms, setSavedPrograms] = useState<LiturgicalProgram[]>(() => {
    const stored = readStorage<LiturgicalProgram[]>(STORAGE_KEYS.programs, []);
    if (stored.length > 0) return stored;
    return [NOVEMBER_2026_SAMPLE];
  });

  const [activeId, setActiveId] = useState<string>(() => {
    const storedId = readStorage<string>(STORAGE_KEYS.activeId, '');
    if (storedId) return storedId;
    return NOVEMBER_2026_SAMPLE.id;
  });

  // Live working copy of the active program (separate from savedPrograms so Save & close-tab guard are real)
  const [activeProgram, setActiveProgram] = useState<LiturgicalProgram>(() => {
    const storedPrograms = readStorage<LiturgicalProgram[]>(STORAGE_KEYS.programs, []);
    const list = storedPrograms.length > 0 ? storedPrograms : [NOVEMBER_2026_SAMPLE];
    const storedId = readStorage<string>(STORAGE_KEYS.activeId, '') || NOVEMBER_2026_SAMPLE.id;
    const savedMatch = list.find((p) => p.id === storedId) || list[0] || NOVEMBER_2026_SAMPLE;
    const draft = readStorage<LiturgicalProgram | null>(STORAGE_KEYS.draft, null);
    if (draft && Array.isArray(draft.days) && draft.id === savedMatch.id) {
      return draft;
    }
    return savedMatch;
  });

  const [isDirty, setIsDirty] = useState<boolean>(() => {
    const storedPrograms = readStorage<LiturgicalProgram[]>(STORAGE_KEYS.programs, []);
    const list = storedPrograms.length > 0 ? storedPrograms : [NOVEMBER_2026_SAMPLE];
    const storedId = readStorage<string>(STORAGE_KEYS.activeId, '') || NOVEMBER_2026_SAMPLE.id;
    const savedMatch = list.find((p) => p.id === storedId) || list[0] || NOVEMBER_2026_SAMPLE;
    const draft = readStorage<LiturgicalProgram | null>(STORAGE_KEYS.draft, null);
    return Boolean(draft && Array.isArray(draft.days) && draft.id === savedMatch.id);
  });

  const [recoveredDraft, setRecoveredDraft] = useState<boolean>(() => Boolean(initialDraft && isDirty));
  const [lastSavedAt, setLastSavedAt] = useState<string>(() => activeProgram.updatedAt);

  // Cloud sync (Supabase) state
  type CloudSyncStatus = 'loading' | 'saving' | 'synced' | 'error' | 'unconfigured';
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>(
    supabaseConfigError ? 'unconfigured' : 'loading'
  );
  const [cloudError, setCloudError] = useState<string | null>(
    supabaseConfigError === 'missing_project_ref'
      ? 'La URL configurada es "https://supabase.co". Falta el subdominio del proyecto (ej. https://tu-proyecto.supabase.co) para conectar con la nube.'
      : null
  );
  const [configNoticeDismissed, setConfigNoticeDismissed] = useState(false);
  const [pendingRemoteEstado, setPendingRemoteEstado] = useState<CloudWorkspaceState | null>(null);

  const clientIdRef = useRef<string>(makeId('client'));
  const isCloudHydratedRef = useRef<boolean>(false);
  const lastAppliedUpdatedAtRef = useRef<string>('');
  const syncTimerRef = useRef<number | null>(null);
  const hasConnectedOnceRef = useRef<boolean>(false);

  // Confirmation dialog when switching programs with unsaved edits
  const [pendingSwitch, setPendingSwitch] = useState<{
    description: string;
    run: () => void;
  } | null>(null);

  // Undo / Redo stacks for the active program
  const [past, setPast] = useState<LiturgicalProgram[]>([]);
  const [future, setFuture] = useState<LiturgicalProgram[]>([]);

  const [activeTab, setActiveTab] = useState<ActiveTab>('editor');
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [previewModal, setPreviewModal] = useState<{ open: boolean; mode: PreviewModalMode }>({
    open: false,
    mode: 'format',
  });
  const [focusedDay, setFocusedDay] = useState<number | null>(1);
  const [toast, setToast] = useState<string | null>(null);

  const program = activeProgram;

  // Keep synchronous ref to latest workspace slices for debounced & async cloud callbacks
  const latestRef = useRef({
    savedPrograms,
    repertoire,
    calendarDb,
    settings,
    activeId,
    activeProgram,
    isDirty,
  });
  latestRef.current = {
    savedPrograms,
    repertoire,
    calendarDb,
    settings,
    activeId,
    activeProgram,
    isDirty,
  };

  // Persist official saved programs locally as fast offline cache
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.programs, JSON.stringify(savedPrograms));
    } catch {
      // ignore quota error silently
    }
  }, [savedPrograms]);

  // Persist recovery draft silently while dirty so unexpected crashes never lose typing
  useEffect(() => {
    try {
      if (isDirty) {
        localStorage.setItem(STORAGE_KEYS.draft, JSON.stringify(activeProgram));
      } else {
        localStorage.removeItem(STORAGE_KEYS.draft);
      }
    } catch {
      // ignore quota error silently
    }
  }, [activeProgram, isDirty]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.activeId, JSON.stringify(activeId));
    } catch {
      // ignore
    }
  }, [activeId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.calendar, JSON.stringify(calendarDb));
    } catch {
      // ignore
    }
  }, [calendarDb]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.repertoire, JSON.stringify(repertoire));
    } catch {
      // ignore
    }
  }, [repertoire]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  // Warn user before closing or refreshing tab if there are unsaved changes
  useEffect(() => {
    if (!settings.warnBeforeClose || !isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
      return '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [settings.warnBeforeClose, isDirty]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  const pushCloudSnapshot = useCallback(
    async (
      override?: Partial<
        Pick<CloudWorkspaceState, 'savedPrograms' | 'repertoire' | 'calendarDb' | 'settings' | 'updatedAt'>
      >,
      silent = false
    ): Promise<boolean> => {
      if (supabaseConfigError) {
        setCloudStatus('unconfigured');
        return false;
      }

      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }

      const nowIso = override?.updatedAt ?? new Date().toISOString();
      const payload: CloudWorkspaceState = {
        savedPrograms: override?.savedPrograms ?? latestRef.current.savedPrograms,
        repertoire: override?.repertoire ?? latestRef.current.repertoire,
        calendarDb: override?.calendarDb ?? latestRef.current.calendarDb,
        settings: override?.settings ?? latestRef.current.settings,
        updatedAt: nowIso,
        clientId: clientIdRef.current,
      };

      setCloudStatus('saving');
      const result = await upsertCloudState(payload);
      if (!result.ok) {
        setCloudStatus('error');
        setCloudError(result.error || 'No se pudo sincronizar con Supabase.');
        if (!silent) {
          showToast('Guardado en este navegador. No se pudo subir a la nube.');
        }
        return false;
      }

      lastAppliedUpdatedAtRef.current = nowIso;
      setCloudStatus('synced');
      setCloudError(null);
      setLastSavedAt(nowIso);
      return true;
    },
    [showToast]
  );

  // Debounced cloud sync for repertoire, calendarDb, and settings edits
  const scheduleCloudSync = useCallback(
    (
      override?: Partial<
        Pick<CloudWorkspaceState, 'savedPrograms' | 'repertoire' | 'calendarDb' | 'settings'>
      >
    ) => {
      if (supabaseConfigError || !isCloudHydratedRef.current) return;
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
      syncTimerRef.current = window.setTimeout(() => {
        syncTimerRef.current = null;
        void pushCloudSnapshot(override, true);
      }, 600);
    },
    [pushCloudSnapshot]
  );

  // Cancel any pending debounced timer on unmount
  useEffect(() => {
    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, []);

  const applyRemoteEstado = useCallback(
    (estado: CloudWorkspaceState, opts: { isInitial: boolean; forceActive?: boolean }) => {
      lastAppliedUpdatedAtRef.current = estado.updatedAt;

      const nextPrograms =
        estado.savedPrograms.length > 0
          ? estado.savedPrograms
          : latestRef.current.savedPrograms;
      const nextRepertoire =
        estado.repertoire.length > 0
          ? estado.repertoire
          : latestRef.current.repertoire;
      const nextCalendar =
        Object.keys(estado.calendarDb).length > 0
          ? estado.calendarDb
          : latestRef.current.calendarDb;
      const nextSettings: AppSettings = {
        ...DEFAULT_SETTINGS,
        ...latestRef.current.settings,
        ...estado.settings,
      };

      setSavedPrograms(nextPrograms);
      setRepertoire(nextRepertoire);
      setCalendarDb(nextCalendar);
      setSettings(nextSettings);
      setLastSavedAt(estado.updatedAt);

      if (opts.forceActive || !latestRef.current.isDirty) {
        const currentId = latestRef.current.activeId;
        const targetProgram =
          nextPrograms.find((p) => p.id === currentId) || nextPrograms[0];
        if (targetProgram) {
          setActiveId(targetProgram.id);
          setActiveProgram(targetProgram);
          setIsDirty(false);
          setRecoveredDraft(false);
          setPast([]);
          setFuture([]);
        }
        setPendingRemoteEstado(null);
        if (!opts.isInitial) {
          showToast('Actualizado en tiempo real por otro usuario.');
        }
      } else if (!opts.isInitial) {
        // Keep local unsaved typing intact and let user choose when to load remote version
        setPendingRemoteEstado(estado);
      }
    },
    [showToast]
  );

  // 1. Initial load from Supabase (id: 1 in music_planner) & first-time seed if empty
  // 2. Real-time subscription to postgres_changes (id=eq.1)
  useEffect(() => {
    if (supabaseConfigError) {
      setCloudStatus('unconfigured');
      return;
    }

    let cancelled = false;

    const hydrateFromCloud = async (isReconnect = false) => {
      if (!isReconnect) setCloudStatus('loading');
      const result = await loadCloudState();
      if (cancelled) return;

      if (result.error) {
        setCloudStatus('error');
        setCloudError(result.error);
        return;
      }

      if (result.estado) {
        isCloudHydratedRef.current = true;
        if (result.estado.updatedAt !== lastAppliedUpdatedAtRef.current) {
          applyRemoteEstado(result.estado, { isInitial: !isReconnect });
        }
        setCloudStatus('synced');
        setCloudError(null);
      } else {
        // Row id: 1 is empty or missing — seed it for the first time
        isCloudHydratedRef.current = true;
        await pushCloudSnapshot(undefined, true);
      }
    };

    void hydrateFromCloud(false);

    const unsubscribe = subscribeCloudState(
      (estado) => {
        if (cancelled) return;
        // Ignore our own echoed write and duplicate timestamps
        if (estado.clientId && estado.clientId === clientIdRef.current) return;
        if (estado.updatedAt && estado.updatedAt === lastAppliedUpdatedAtRef.current) return;
        applyRemoteEstado(estado, { isInitial: false });
      },
      (status, detail) => {
        if (cancelled) return;
        if (status === 'connected') {
          if (hasConnectedOnceRef.current && isCloudHydratedRef.current) {
            void hydrateFromCloud(true);
          }
          hasConnectedOnceRef.current = true;
          setCloudError((prev) => (prev && !prev.includes('subdominio') ? null : prev));
        } else if (status === 'error') {
          setCloudStatus('error');
          if (detail) {
            setCloudError(`Conexión en tiempo real interrumpida (${detail}).`);
          }
        }
      }
    );

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [applyRemoteEstado, pushCloudSnapshot]);

  // Wrapped mutators so every repertoire / calendar / settings change upserts to Supabase
  const handleSaveRepertoire = useCallback(
    (next: RepertoireHymn[]) => {
      setRepertoire(next);
      scheduleCloudSync({ repertoire: next });
    },
    [scheduleCloudSync]
  );

  const handleSaveCalendarDb = useCallback(
    (next: CalendarDatabase) => {
      setCalendarDb(next);
      scheduleCloudSync({ calendarDb: next });
    },
    [scheduleCloudSync]
  );

  const handleUpdateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        scheduleCloudSync({ settings: next });
        return next;
      });
    },
    [scheduleCloudSync]
  );

  // Explicitly save active working copy into savedPrograms, localStorage, and Supabase id: 1
  const commitSaveProgram = useCallback(
    (progToSave: LiturgicalProgram, showConfirmation = true) => {
      const nowIso = new Date().toISOString();
      const updated: LiturgicalProgram = { ...progToSave, updatedAt: nowIso };
      const prevList = latestRef.current.savedPrograms;
      const exists = prevList.some((p) => p.id === updated.id);
      const nextList = exists
        ? prevList.map((p) => (p.id === updated.id ? updated : p))
        : [updated, ...prevList];

      setSavedPrograms(nextList);
      try {
        localStorage.setItem(STORAGE_KEYS.programs, JSON.stringify(nextList));
        localStorage.removeItem(STORAGE_KEYS.draft);
      } catch {
        // ignore
      }

      setActiveProgram(updated);
      setActiveId(updated.id);
      setIsDirty(false);
      setRecoveredDraft(false);
      setPendingRemoteEstado(null);
      setLastSavedAt(nowIso);

      if (!supabaseConfigError) {
        void pushCloudSnapshot({ savedPrograms: nextList, updatedAt: nowIso }, !showConfirmation).then(
          (ok) => {
            if (ok && showConfirmation) {
              showToast('Progreso guardado en la nube.');
            }
          }
        );
      } else if (showConfirmation) {
        showToast('Progreso guardado localmente (falta configurar la URL de Supabase).');
      }
    },
    [pushCloudSnapshot, showToast]
  );

  const handleSaveProgress = useCallback(() => {
    commitSaveProgram(activeProgram, true);
  }, [activeProgram, commitSaveProgram]);

  const handleDiscardDraft = useCallback(() => {
    const savedMatch = savedPrograms.find((p) => p.id === activeId) || savedPrograms[0] || NOVEMBER_2026_SAMPLE;
    setActiveProgram(savedMatch);
    setPast([]);
    setFuture([]);
    setIsDirty(false);
    setRecoveredDraft(false);
    setLastSavedAt(savedMatch.updatedAt);
    try {
      localStorage.removeItem(STORAGE_KEYS.draft);
    } catch {
      // ignore
    }
    showToast('Borrador descartado. Se restauró la última versión guardada.');
  }, [savedPrograms, activeId, showToast]);

  const handleDownloadProgressFile = useCallback(() => {
    const baseName = `${MONTHS_EN[activeProgram.month]}_${activeProgram.year}`.replace(/\s+/g, '_');
    const blob = new Blob([JSON.stringify(activeProgram, null, 2)], {
      type: 'application/json',
    });
    triggerDownload(blob, `Progreso_${baseName}.json`);
    showToast('Archivo de progreso (.json) descargado.');
  }, [activeProgram, showToast]);

  const requestSwitch = useCallback(
    (description: string, run: () => void) => {
      if (!isDirty) {
        run();
        return;
      }
      setPendingSwitch({ description, run });
    },
    [isDirty]
  );

  const replaceActiveProgram = useCallback(
    (next: LiturgicalProgram, pushHistory = true) => {
      setActiveProgram((cur) => {
        if (pushHistory) {
          setPast((p) => [...p.slice(-29), cur]);
          setFuture([]);
        }
        return { ...next, updatedAt: new Date().toISOString() };
      });
      setActiveId(next.id);
      setIsDirty(true);
    },
    []
  );

  const handleChangeProgram = useCallback(
    (updater: (prev: LiturgicalProgram) => LiturgicalProgram) => {
      setActiveProgram((cur) => {
        setPast((p) => [...p.slice(-29), cur]);
        setFuture([]);
        return { ...updater(cur), updatedAt: new Date().toISOString() };
      });
      setIsDirty(true);
    },
    []
  );

  const handleUndo = useCallback(() => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [activeProgram, ...f.slice(0, 29)]);
    setActiveProgram(previous);
    setIsDirty(true);
  }, [past, activeProgram]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((p) => [...p.slice(-29), activeProgram]);
    setActiveProgram(next);
    setIsDirty(true);
  }, [future, activeProgram]);

  // Keyboard shortcuts: Ctrl+S / Cmd+S (always), Ctrl+Z / Ctrl+Shift+Z (outside text inputs)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveProgress();
        return;
      }
      const target = e.target as HTMLElement | null;
      const isEditingField =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (isEditingField) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleUndo, handleRedo, handleSaveProgress]);

  // Cross-month aware repeat checker
  const conflicts = useMemo(
    () =>
      checkRepeats(
        program,
        savedPrograms,
        settings.minRepeatDays,
        settings.checkAdjacentMonths
      ),
    [program, savedPrograms, settings.minRepeatDays, settings.checkAdjacentMonths]
  );

  const handleGenerateMonth = (month0: number, year: number) => {
    requestSwitch(`generar ${MONTHS_EN[month0]} ${year}`, () => {
      const created = generateProgramFromCalendar(month0, year, calendarDb, settings);
      const nextList = [created, ...latestRef.current.savedPrograms];
      setSavedPrograms(nextList);
      setActiveId(created.id);
      setActiveProgram(created);
      setPast([]);
      setFuture([]);
      setIsDirty(false);
      setRecoveredDraft(false);
      setLastSavedAt(created.updatedAt);
      setFocusedDay(1);
      setActiveTab('editor');
      void pushCloudSnapshot({ savedPrograms: nextList, updatedAt: created.updatedAt }, true);
      showToast(`Programa generado: ${MONTHS_EN[month0]} ${year}`);
    });
  };

  const handleRecalculateYear = (month0: number, year: number) => {
    const recalculated = recalculateWeekdays(program, year, month0);
    replaceActiveProgram(recalculated, true);
    showToast(`Días de la semana recalculados para ${MONTHS_EN[month0]} ${year}. Recuerda guardar progreso.`);
  };

  const handleSelectProgram = (p: LiturgicalProgram) => {
    if (p.id === activeId && !isDirty) {
      setActiveTab('editor');
      return;
    }
    requestSwitch(`abrir "${p.name}"`, () => {
      setActiveId(p.id);
      setActiveProgram(p);
      setPast([]);
      setFuture([]);
      setIsDirty(false);
      setRecoveredDraft(false);
      setLastSavedAt(p.updatedAt);
      setFocusedDay(p.days[0]?.day ?? null);
      setActiveTab('editor');
    });
  };

  const handleDuplicateProgram = (p: LiturgicalProgram) => {
    const source = p.id === activeId ? activeProgram : p;
    const copy: LiturgicalProgram = {
      ...JSON.parse(JSON.stringify(source)),
      id: makeId('prog'),
      name: `${source.name} (copia)`,
      updatedAt: new Date().toISOString(),
    };
    const nextList = [copy, ...latestRef.current.savedPrograms];
    setSavedPrograms(nextList);
    setActiveId(copy.id);
    setActiveProgram(copy);
    setPast([]);
    setFuture([]);
    setIsDirty(false);
    setRecoveredDraft(false);
    setLastSavedAt(copy.updatedAt);
    void pushCloudSnapshot({ savedPrograms: nextList, updatedAt: copy.updatedAt }, true);
    showToast('Programa duplicado.');
  };

  const handleDeleteProgram = (id: string) => {
    const nextList = latestRef.current.savedPrograms.filter((p) => p.id !== id);
    setSavedPrograms(nextList);
    if (id === activeId && nextList.length > 0) {
      setActiveId(nextList[0].id);
      setActiveProgram(nextList[0]);
      setIsDirty(false);
      setRecoveredDraft(false);
      setLastSavedAt(nextList[0].updatedAt);
    }
    void pushCloudSnapshot({ savedPrograms: nextList }, true);
    showToast('Programa eliminado.');
  };

  const handleLoadSampleNovember = () => {
    requestSwitch('cargar el modelo real November 2026', () => {
      const existing = latestRef.current.savedPrograms.find((p) => p.id === NOVEMBER_2026_SAMPLE.id);
      const target = existing || NOVEMBER_2026_SAMPLE;
      const nextList = existing
        ? latestRef.current.savedPrograms
        : [NOVEMBER_2026_SAMPLE, ...latestRef.current.savedPrograms];
      if (!existing) {
        setSavedPrograms(nextList);
        void pushCloudSnapshot({ savedPrograms: nextList }, true);
      }
      setActiveId(target.id);
      setActiveProgram(target);
      setPast([]);
      setFuture([]);
      setIsDirty(false);
      setRecoveredDraft(false);
      setLastSavedAt(target.updatedAt);
      setLibraryOpen(false);
      setActiveTab('editor');
      showToast('Modelo real November 2026 cargado.');
    });
  };

  const handleImportDocxProgram = (imported: LiturgicalProgram) => {
    requestSwitch(`importar "${imported.name}"`, () => {
      const nextList = [imported, ...latestRef.current.savedPrograms];
      setSavedPrograms(nextList);
      setActiveId(imported.id);
      setActiveProgram(imported);
      setPast([]);
      setFuture([]);
      setIsDirty(false);
      setRecoveredDraft(false);
      setLastSavedAt(imported.updatedAt);
      setFocusedDay(imported.days[0]?.day ?? null);
      setActiveTab('editor');
      void pushCloudSnapshot({ savedPrograms: nextList, updatedAt: imported.updatedAt }, true);
      showToast(`Importado "${imported.name}".`);
    });
  };

  const handleRestoreBackup = (data: {
    programs?: LiturgicalProgram[];
    calendarDb?: CalendarDatabase;
    repertoire?: RepertoireHymn[];
  }) => {
    const nextPrograms =
      data.programs && data.programs.length > 0
        ? data.programs
        : latestRef.current.savedPrograms;
    const nextCalendar = data.calendarDb ?? latestRef.current.calendarDb;
    const nextRepertoire = data.repertoire ?? latestRef.current.repertoire;

    if (data.programs && data.programs.length > 0) {
      setSavedPrograms(nextPrograms);
      setActiveId(nextPrograms[0].id);
      setActiveProgram(nextPrograms[0]);
      setIsDirty(false);
      setRecoveredDraft(false);
      setLastSavedAt(nextPrograms[0].updatedAt);
    }
    if (data.calendarDb) setCalendarDb(nextCalendar);
    if (data.repertoire) setRepertoire(nextRepertoire);

    void pushCloudSnapshot(
      {
        savedPrograms: nextPrograms,
        calendarDb: nextCalendar,
        repertoire: nextRepertoire,
      },
      true
    );
    showToast('Respaldo restaurado.');
  };

  const handleAddToRepertoire = (code: string, title: string) => {
    const normCode = code.toUpperCase().replace(/\s+/g, ' ');
    const book = normCode.charAt(0);
    const prev = latestRef.current.repertoire;
    if (prev.some((h) => h.code === normCode)) return;
    const next: RepertoireHymn[] = [
      ...prev,
      {
        id: makeId('hymn'),
        code: normCode,
        title,
        book: book === 'E' || book === 'G' || book === 'A' ? book : 'E',
      },
    ];
    setRepertoire(next);
    scheduleCloudSync({ repertoire: next });
    showToast(`${normCode} guardado en el repertorio.`);
  };

  const handleEditDayFromPreview = (dayNum: number) => {
    setFocusedDay(dayNum);
    setActiveTab('editor');
  };

  const handleGenerateFromMonthKey = (key: string) => {
    const [y, m] = key.split('-').map(Number);
    if (!y || !m) return;
    handleGenerateMonth(m - 1, y);
  };

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'editor', label: 'Editor' },
    { id: 'preview', label: 'Folleto' },
    { id: 'imposition', label: 'Impresión' },
    { id: 'repertoire', label: 'Repertorio' },
    { id: 'calendar', label: 'Calendario' },
  ];

  return (
    <div className="min-h-screen bg-[#F6F4EF] text-[#1E1C1A] flex flex-col">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="no-print sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#E2DDD3]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('editor')}
            className="font-booklet font-bold text-xl tracking-tight text-[#1E1C1A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Liturgical Calendar
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 h-full" aria-label="Secciones">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`h-full flex items-center text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#7A1F2B] text-[#1E1C1A]'
                      : 'border-transparent text-[#655F57] hover:text-[#1E1C1A]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Save & Export */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSaveProgress}
              title={isDirty ? 'Hay cambios sin guardar (Ctrl+S)' : 'Todos los cambios están guardados (Ctrl+S)'}
              className={`h-9 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer border ${
                isDirty
                  ? 'bg-[#FDF3E7] border-[#D9A76A] text-[#7C470C] hover:bg-[#F9E6CD]'
                  : 'bg-[#FAF9F6] border-[#DED8CC] text-[#4A443C] hover:bg-[#EFECE5]'
              }`}
            >
              {isDirty ? (
                <Save className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Check className="w-3.5 h-3.5 text-[#2D5A3D] shrink-0" />
              )}
              <span className="hidden sm:inline">{isDirty ? 'Guardar' : 'Guardado'}</span>
            </button>

            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="h-9 px-4 text-xs font-medium bg-[#7A1F2B] text-white rounded-md hover:bg-[#641822] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <nav className="md:hidden flex items-center gap-4 px-4 border-t border-[#F1EDE4] overflow-x-auto h-10" aria-label="Secciones móvil">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`h-full flex items-center text-xs font-medium whitespace-nowrap shrink-0 border-b-2 ${
                  active ? 'border-[#7A1F2B] text-[#1E1C1A]' : 'border-transparent text-[#655F57]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="no-print flex-1">
        {supabaseConfigError === 'missing_project_ref' && !configNoticeDismissed && (
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-4">
            <div className="bg-[#FDF3E7] border border-[#E8C59B] rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#7C470C]">
              <div className="flex items-center gap-2 min-w-0">
                <CloudOff className="w-4 h-4 shrink-0 text-[#9A5B13]" />
                <span>
                  La conexión a Supabase está lista, pero la URL <code className="font-mono">https://supabase.co</code> no incluye el identificador de tu proyecto. Reemplázala por tu URL de proyecto (<code className="font-mono">https://&lt;tu-proyecto&gt;.supabase.co</code>) para activar la sincronización en tiempo real.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setConfigNoticeDismissed(true)}
                className="h-7 px-2.5 rounded border border-[#D1B28A] bg-white text-[#7C470C] hover:bg-[#FAF5EE] cursor-pointer shrink-0"
              >
                Ocultar
              </button>
            </div>
          </div>
        )}

        {cloudStatus === 'error' && cloudError && supabaseConfigError === null && (
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-4">
            <div className="bg-[#FDF2F3] border border-[#E5BEC2] rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#7A1F2B]">
              <div className="flex items-center gap-2 min-w-0">
                <CloudOff className="w-4 h-4 shrink-0" />
                <span className="truncate">Error de sincronización con Supabase: {cloudError}</span>
              </div>
              <button
                type="button"
                onClick={() => void pushCloudSnapshot(undefined, false)}
                className="h-7 px-2.5 rounded border border-[#D4A1A8] bg-white text-[#7A1F2B] hover:bg-[#FAF0F1] cursor-pointer flex items-center gap-1 shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
                Reintentar
              </button>
            </div>
          </div>
        )}

        {pendingRemoteEstado && (
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-4">
            <div className="bg-[#EEF4F8] border border-[#BDD2E2] rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#1D3E57]">
              <div className="flex items-center gap-2">
                <Cloud className="w-4 h-4 shrink-0 text-[#2B5D84]" />
                <span>
                  Otro usuario guardó cambios nuevos en la nube mientras editabas.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPendingRemoteEstado(null)}
                  className="h-7 px-2.5 rounded border border-[#BDD2E2] bg-white text-[#1D3E57] hover:bg-[#F4F8FB] cursor-pointer"
                >
                  Mantener mi borrador
                </button>
                <button
                  type="button"
                  onClick={() => applyRemoteEstado(pendingRemoteEstado, { isInitial: false, forceActive: true })}
                  className="h-7 px-3 rounded bg-[#2B5D84] text-white font-medium hover:bg-[#224A6A] cursor-pointer"
                >
                  Cargar versión reciente
                </button>
              </div>
            </div>
          </div>
        )}

        {recoveredDraft && (
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-4">
            <div className="bg-[#FDF3E7] border border-[#E8C59B] rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#7C470C]">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-[#9A5B13]" />
                <span>
                  Se recuperó un borrador con <strong>cambios sin guardar</strong> de tu última sesión.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleDiscardDraft}
                  className="h-7 px-2.5 rounded border border-[#D1B28A] bg-white text-[#7C470C] hover:bg-[#FAF5EE] cursor-pointer"
                >
                  Descartar borrador
                </button>
                <button
                  type="button"
                  onClick={handleSaveProgress}
                  className="h-7 px-3 rounded bg-[#9A5B13] text-white font-medium hover:bg-[#7C470C] cursor-pointer"
                >
                  Guardar progreso
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'editor' && (
          <EditorView
            program={program}
            repertoire={repertoire}
            conflicts={conflicts}
            settings={settings}
            canUndo={past.length > 0}
            canRedo={future.length > 0}
            savedCount={savedPrograms.length}
            isDirty={isDirty}
            lastSavedAt={lastSavedAt}
            cloudStatus={cloudStatus}
            onSaveProgress={handleSaveProgress}
            onDownloadProgressFile={handleDownloadProgressFile}
            onChangeProgram={handleChangeProgram}
            onGenerateMonth={handleGenerateMonth}
            onRecalculateYear={handleRecalculateYear}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onOpenLibrary={() => setLibraryOpen(true)}
            onOpenImposition={() => setActiveTab('imposition')}
            onOpenPreviewFormat={() => setPreviewModal({ open: true, mode: 'format' })}
            onOpenPreviewPrint={() => setPreviewModal({ open: true, mode: 'print' })}
            onUpdateSettings={handleUpdateSettings}
            onAddToRepertoire={handleAddToRepertoire}
            focusedDay={focusedDay}
            onFocusDay={setFocusedDay}
          />
        )}

        {activeTab === 'preview' && (
          <PreviewView
            program={program}
            placeholder={settings.blankMissalPlaceholder}
            orientation={settings.printOrientation}
            onChangeOrientation={(printOrientation) =>
              handleUpdateSettings({ printOrientation })
            }
            onEditDay={handleEditDayFromPreview}
          />
        )}

        {activeTab === 'imposition' && (
          <ImpositionView
            program={program}
            placeholder={settings.blankMissalPlaceholder}
            orientation={settings.printOrientation}
            onChangeOrientation={(printOrientation) =>
              handleUpdateSettings({ printOrientation })
            }
          />
        )}

        {activeTab === 'repertoire' && (
          <RepertoireView
            repertoire={repertoire}
            program={program}
            onSaveRepertoire={handleSaveRepertoire}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            calendarDb={calendarDb}
            onSaveCalendarDb={handleSaveCalendarDb}
            onGenerateFromMonthKey={handleGenerateFromMonthKey}
          />
        )}
      </main>

      {/* Toast notification */}
      {toast && (
        <div className="no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-[#1E1C1A] text-white text-xs font-medium px-4 py-2 rounded-md shadow-lg">
          {toast}
        </div>
      )}

      {/* Drawers & Modals */}
      <LibraryDrawer
        open={libraryOpen}
        activeProgramId={program.id}
        savedPrograms={savedPrograms}
        calendarDb={calendarDb}
        repertoire={repertoire}
        onClose={() => setLibraryOpen(false)}
        onSelectProgram={handleSelectProgram}
        onDuplicateProgram={handleDuplicateProgram}
        onDeleteProgram={handleDeleteProgram}
        onLoadSampleNovember={handleLoadSampleNovember}
        onImportDocxProgram={handleImportDocxProgram}
        onRestoreBackup={handleRestoreBackup}
      />

      <ExportModal
        open={exportOpen}
        program={program}
        placeholder={settings.blankMissalPlaceholder}
        orientation={settings.printOrientation}
        onChangeOrientation={(printOrientation) =>
          handleUpdateSettings({ printOrientation })
        }
        onClose={() => setExportOpen(false)}
      />

      <PreviewModal
        open={previewModal.open}
        initialMode={previewModal.mode}
        program={program}
        placeholder={settings.blankMissalPlaceholder}
        orientation={settings.printOrientation}
        onChangeOrientation={(printOrientation) =>
          handleUpdateSettings({ printOrientation })
        }
        onClose={() => setPreviewModal((s) => ({ ...s, open: false }))}
        onEditDay={handleEditDayFromPreview}
        onOpenExport={() => {
          setPreviewModal((s) => ({ ...s, open: false }));
          setExportOpen(true);
        }}
      />

      {/* Unsaved changes confirmation modal when switching programs */}
      {pendingSwitch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print" role="dialog" aria-modal="true" aria-label="Cambios sin guardar">
          <div className="fixed inset-0 bg-black/40" onClick={() => setPendingSwitch(null)} aria-hidden="true" />
          <div className="relative bg-white border border-[#E2DDD3] rounded-xl shadow-2xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#9A5B13] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-[#1E1C1A]">¿Seguro que quieres salir sin guardar?</h2>
                <p className="text-xs text-[#5A534B] leading-relaxed">
                  Tienes cambios sin guardar en <strong>{program.name}</strong>. Antes de {pendingSwitch.description}, puedes guardar tu progreso para no perderlos.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingSwitch(null)}
                className="h-9 px-3 text-xs font-medium rounded-md border border-[#DED8CC] bg-[#FAF9F6] text-[#1E1C1A] hover:bg-[#EFECE5] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const action = pendingSwitch.run;
                  setPendingSwitch(null);
                  setIsDirty(false);
                  action();
                }}
                className="h-9 px-3 text-xs font-medium rounded-md border border-[#E2C2C6] bg-[#FDF2F3] text-[#7A1F2B] hover:bg-[#F7DFE2] cursor-pointer"
              >
                Descartar cambios
              </button>
              <button
                type="button"
                onClick={() => {
                  const action = pendingSwitch.run;
                  setPendingSwitch(null);
                  commitSaveProgram(activeProgram, false);
                  action();
                }}
                className="h-9 px-4 text-xs font-medium rounded-md bg-[#7A1F2B] text-white hover:bg-[#641822] flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Guardar y continuar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exact 2-up Letter Print Output */}
      <PrintPortal
        program={program}
        placeholder={settings.blankMissalPlaceholder}
        orientation={settings.printOrientation}
      />
    </div>
  );
}
