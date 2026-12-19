import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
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

  const program = useMemo(
    () => savedPrograms.find((p) => p.id === activeId) || savedPrograms[0] || NOVEMBER_2026_SAMPLE,
    [savedPrograms, activeId]
  );

  // Persist to localStorage automatically
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.programs, JSON.stringify(savedPrograms));
    } catch {
      // ignore quota error silently
    }
  }, [savedPrograms]);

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

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  }, []);

  const replaceActiveProgram = useCallback(
    (next: LiturgicalProgram, pushHistory = true) => {
      setSavedPrograms((prevList) => {
        const cur = prevList.find((p) => p.id === activeId);
        if (pushHistory && cur) {
          setPast((p) => [...p.slice(-29), cur]);
          setFuture([]);
        }
        const updated: LiturgicalProgram = { ...next, updatedAt: new Date().toISOString() };
        const exists = prevList.some((p) => p.id === updated.id);
        if (!exists) return [updated, ...prevList];
        return prevList.map((p) => (p.id === updated.id ? updated : p));
      });
    },
    [activeId]
  );

  const handleChangeProgram = useCallback(
    (updater: (prev: LiturgicalProgram) => LiturgicalProgram) => {
      setSavedPrograms((prevList) => {
        const cur = prevList.find((p) => p.id === activeId) || prevList[0];
        if (!cur) return prevList;
        setPast((p) => [...p.slice(-29), cur]);
        setFuture([]);
        const updated = { ...updater(cur), updatedAt: new Date().toISOString() };
        return prevList.map((p) => (p.id === cur.id ? updated : p));
      });
    },
    [activeId]
  );

  const handleUndo = useCallback(() => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [program, ...f.slice(0, 29)]);
    setSavedPrograms((list) => list.map((p) => (p.id === program.id ? previous : p)));
  }, [past, program]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((p) => [...p.slice(-29), program]);
    setSavedPrograms((list) => list.map((p) => (p.id === program.id ? next : p)));
  }, [future, program]);

  // Keyboard shortcuts: Ctrl+Z / Ctrl+Shift+Z
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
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
  }, [handleUndo, handleRedo]);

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
    const created = generateProgramFromCalendar(month0, year, calendarDb, settings);
    setSavedPrograms((prev) => [created, ...prev]);
    setActiveId(created.id);
    setPast([]);
    setFuture([]);
    setFocusedDay(1);
    setActiveTab('editor');
    showToast(`Programa generado: ${MONTHS_EN[month0]} ${year}`);
  };

  const handleRecalculateYear = (month0: number, year: number) => {
    const recalculated = recalculateWeekdays(program, year, month0);
    replaceActiveProgram(recalculated, true);
    showToast(`Días de la semana recalculados para ${MONTHS_EN[month0]} ${year}`);
  };

  const handleSelectProgram = (p: LiturgicalProgram) => {
    setActiveId(p.id);
    setPast([]);
    setFuture([]);
    setFocusedDay(p.days[0]?.day ?? null);
    setActiveTab('editor');
  };

  const handleDuplicateProgram = (p: LiturgicalProgram) => {
    const copy: LiturgicalProgram = {
      ...JSON.parse(JSON.stringify(p)),
      id: makeId('prog'),
      name: `${p.name} (copia)`,
      updatedAt: new Date().toISOString(),
    };
    setSavedPrograms((prev) => [copy, ...prev]);
    setActiveId(copy.id);
    showToast('Programa duplicado.');
  };

  const handleDeleteProgram = (id: string) => {
    setSavedPrograms((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (id === activeId && next.length > 0) setActiveId(next[0].id);
      return next;
    });
    showToast('Programa eliminado.');
  };

  const handleLoadSampleNovember = () => {
    const existing = savedPrograms.find((p) => p.id === NOVEMBER_2026_SAMPLE.id);
    if (existing) {
      setActiveId(existing.id);
    } else {
      setSavedPrograms((prev) => [NOVEMBER_2026_SAMPLE, ...prev]);
      setActiveId(NOVEMBER_2026_SAMPLE.id);
    }
    setPast([]);
    setFuture([]);
    setLibraryOpen(false);
    setActiveTab('editor');
    showToast('Modelo real November 2026 cargado.');
  };

  const handleImportDocxProgram = (imported: LiturgicalProgram) => {
    setSavedPrograms((prev) => [imported, ...prev]);
    setActiveId(imported.id);
    setPast([]);
    setFuture([]);
    setFocusedDay(imported.days[0]?.day ?? null);
    setActiveTab('editor');
    showToast(`Importado "${imported.name}".`);
  };

  const handleRestoreBackup = (data: {
    programs?: LiturgicalProgram[];
    calendarDb?: CalendarDatabase;
    repertoire?: RepertoireHymn[];
  }) => {
    if (data.programs && data.programs.length > 0) {
      setSavedPrograms(data.programs);
      setActiveId(data.programs[0].id);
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

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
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
        {activeTab === 'editor' && (
          <EditorView
            program={program}
            repertoire={repertoire}
            conflicts={conflicts}
            settings={settings}
            canUndo={past.length > 0}
            canRedo={future.length > 0}
            savedCount={savedPrograms.length}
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

      {/* Exact 2-up Letter Print Output */}
      <PrintPortal
        program={program}
        placeholder={settings.blankMissalPlaceholder}
        orientation={settings.printOrientation}
      />
    </div>
  );
}
