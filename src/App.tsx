import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Download, Save } from 'lucide-react';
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

  // Persist official saved programs to localStorage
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
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  }, []);

  // Explicitly save active working copy into savedPrograms + localStorage synchronously
  const commitSaveProgram = useCallback(
    (progToSave: LiturgicalProgram, showConfirmation = true) => {
      const nowIso = new Date().toISOString();
      const updated: LiturgicalProgram = { ...progToSave, updatedAt: nowIso };
      setSavedPrograms((prevList) => {
        const exists = prevList.some((p) => p.id === updated.id);
        const nextList = exists
          ? prevList.map((p) => (p.id === updated.id ? updated : p))
          : [updated, ...prevList];
        try {
          localStorage.setItem(STORAGE_KEYS.programs, JSON.stringify(nextList));
          localStorage.removeItem(STORAGE_KEYS.draft);
        } catch {
          // ignore
        }
        return nextList;
      });
      setActiveProgram(updated);
      setActiveId(updated.id);
      setIsDirty(false);
      setRecoveredDraft(false);
      setLastSavedAt(nowIso);
      if (showConfirmation) {
        showToast('Progreso guardado en este navegador.');
      }
    },
    [showToast]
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
      setSavedPrograms((prev) => [created, ...prev]);
      setActiveId(created.id);
      setActiveProgram(created);
      setPast([]);
      setFuture([]);
      setIsDirty(false);
      setRecoveredDraft(false);
      setLastSavedAt(created.updatedAt);
      setFocusedDay(1);
      setActiveTab('editor');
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
    setSavedPrograms((prev) => [copy, ...prev]);
    setActiveId(copy.id);
    setActiveProgram(copy);
    setPast([]);
    setFuture([]);
    setIsDirty(false);
    setRecoveredDraft(false);
    setLastSavedAt(copy.updatedAt);
    showToast('Programa duplicado.');
  };

  const handleDeleteProgram = (id: string) => {
    setSavedPrograms((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (id === activeId && next.length > 0) {
        setActiveId(next[0].id);
        setActiveProgram(next[0]);
        setIsDirty(false);
        setRecoveredDraft(false);
        setLastSavedAt(next[0].updatedAt);
      }
      return next;
    });
    showToast('Programa eliminado.');
  };

  const handleLoadSampleNovember = () => {
    requestSwitch('cargar el modelo real November 2026', () => {
      const existing = savedPrograms.find((p) => p.id === NOVEMBER_2026_SAMPLE.id);
      const target = existing || NOVEMBER_2026_SAMPLE;
      if (!existing) {
        setSavedPrograms((prev) => [NOVEMBER_2026_SAMPLE, ...prev]);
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
      setSavedPrograms((prev) => [imported, ...prev]);
      setActiveId(imported.id);
      setActiveProgram(imported);
      setPast([]);
      setFuture([]);
      setIsDirty(false);
      setRecoveredDraft(false);
      setLastSavedAt(imported.updatedAt);
      setFocusedDay(imported.days[0]?.day ?? null);
      setActiveTab('editor');
      showToast(`Importado "${imported.name}".`);
    });
  };

  const handleRestoreBackup = (data: {
    programs?: LiturgicalProgram[];
    calendarDb?: CalendarDatabase;
    repertoire?: RepertoireHymn[];
  }) => {
    if (data.programs && data.programs.length > 0) {
      setSavedPrograms(data.programs);
      setActiveId(data.programs[0].id);
      setActiveProgram(data.programs[0]);
      setIsDirty(false);
      setRecoveredDraft(false);
      setLastSavedAt(data.programs[0].updatedAt);
    }
    if (data.calendarDb) setCalendarDb(data.calendarDb);
    if (data.repertoire) setRepertoire(data.repertoire);
    showToast('Respaldo restaurado.');
  };

  const handleAddToRepertoire = (code: string, title: string) => {
    const normCode = code.toUpperCase().replace(/\s+/g, ' ');
    const book = normCode.charAt(0);
    setRepertoire((prev) => {
      if (prev.some((h) => h.code === normCode)) return prev;
      return [
        ...prev,
        {
          id: makeId('hymn'),
          code: normCode,
          title,
          book: book === 'E' || book === 'G' || book === 'A' ? book : 'E',
        },
      ];
    });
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
            onUpdateSettings={(patch) => setSettings((s) => ({ ...s, ...patch }))}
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
              setSettings((s) => ({ ...s, printOrientation }))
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
              setSettings((s) => ({ ...s, printOrientation }))
            }
          />
        )}

        {activeTab === 'repertoire' && (
          <RepertoireView
            repertoire={repertoire}
            program={program}
            onSaveRepertoire={setRepertoire}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            calendarDb={calendarDb}
            onSaveCalendarDb={setCalendarDb}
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
          setSettings((s) => ({ ...s, printOrientation }))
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
          setSettings((s) => ({ ...s, printOrientation }))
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
