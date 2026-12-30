import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  CalendarSync,
  Check,
  Download,
  Eraser,
  Eye,
  FolderOpen,
  Heading,
  Italic,
  Minus,
  Plus,
  Printer,
  Redo2,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import {
  AppSettings,
  DayRank,
  LiturgicalProgram,
  ProgramDay,
  ProgramLine,
  RepeatConflict,
  RepertoireHymn,
} from '../types';
import {
  buildBookletImposition,
  COMMON_LABELS,
  extractHymnCodes,
  makeId,
  MONTHS_EN,
  MONTHS_ES,
  paginateProgram,
} from '../utils/programUtils';
import { BookletPageView } from './BookletPageView';
import { OrientationToggle } from './OrientationToggle';

type DayFilter = 'all' | 'missing_pages' | 'conflicts' | 'major';

interface EditorViewProps {
  program: LiturgicalProgram;
  repertoire: RepertoireHymn[];
  conflicts: RepeatConflict[];
  settings: AppSettings;
  canUndo: boolean;
  canRedo: boolean;
  savedCount: number;
  isDirty: boolean;
  lastSavedAt: string;
  cloudStatus: 'loading' | 'saving' | 'synced' | 'error' | 'unconfigured';
  onSaveProgress: () => void;
  onDownloadProgressFile: () => void;
  onChangeProgram: (updater: (prev: LiturgicalProgram) => LiturgicalProgram) => void;
  onGenerateMonth: (month0: number, year: number) => void;
  onRecalculateYear: (month0: number, year: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenLibrary: () => void;
  onOpenImposition: () => void;
  onOpenPreviewFormat: () => void;
  onOpenPreviewPrint: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onAddToRepertoire: (code: string, title: string) => void;
  focusedDay: number | null;
  onFocusDay: (day: number | null) => void;
}

export const EditorView: React.FC<EditorViewProps> = ({
  program,
  repertoire,
  conflicts,
  settings,
  canUndo,
  canRedo,
  savedCount,
  isDirty,
  lastSavedAt,
  cloudStatus,
  onSaveProgress,
  onDownloadProgressFile,
  onChangeProgram,
  onGenerateMonth,
  onRecalculateYear,
  onUndo,
  onRedo,
  onOpenLibrary,
  onOpenImposition,
  onOpenPreviewFormat,
  onOpenPreviewPrint,
  onUpdateSettings,
  onAddToRepertoire,
  focusedDay,
  onFocusDay,
}) => {
  const [filter, setFilter] = useState<DayFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [headerOpen, setHeaderOpen] = useState(true);
  const [activeAutocomplete, setActiveAutocomplete] = useState<{
    dayId: string;
    lineId: string;
    query: string;
  } | null>(null);
  const [pendingMonth, setPendingMonth] = useState(program.month);
  const [pendingYear, setPendingYear] = useState(program.year);
  const [confirmClearSongs, setConfirmClearSongs] = useState(false);

  const dayRefs = useRef<Record<number, HTMLElement | null>>({});

  // Sync pickers when loaded program changes externally
  React.useEffect(() => {
    setPendingMonth(program.month);
    setPendingYear(program.year);
  }, [program.id, program.month, program.year]);

  // Pagination & imposition stats
  const bookletStats = useMemo(() => {
    const pages = paginateProgram(program, settings.printOrientation);
    const { paddedPages, sheets, paddingCount } = buildBookletImposition(pages);
    return {
      pages,
      rawCount: pages.length,
      paddedCount: paddedPages.length,
      paddingCount,
      physicalSheets: sheets.length / 2,
    };
  }, [program, settings.printOrientation]);

  // Conflicts indexed by lineId
  const conflictsByLine = useMemo(() => {
    const map = new Map<string, RepeatConflict[]>();
    for (const c of conflicts) {
      if (!map.has(c.lineId)) map.set(c.lineId, []);
      map.get(c.lineId)!.push(c);
    }
    return map;
  }, [conflicts]);

  const activeConflicts = useMemo(
    () => conflicts.filter((c) => !c.ignored),
    [conflicts]
  );

  const conflictDaysSet = useMemo(
    () => new Set(activeConflicts.map((c) => c.day)),
    [activeConflicts]
  );

  const missingPagesCount = useMemo(
    () => program.days.filter((d) => !d.missalPage.trim() || !d.readingsPage.trim()).length,
    [program.days]
  );

  const filteredDays = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return program.days.filter((d) => {
      if (filter === 'missing_pages' && d.missalPage.trim() && d.readingsPage.trim()) {
        return false;
      }
      if (filter === 'conflicts' && !conflictDaysSet.has(d.day)) {
        return false;
      }
      if (filter === 'major' && d.weekday !== 'SUN' && d.rank !== 'S' && d.rank !== 'F') {
        return false;
      }
      if (q) {
        const hay = [
          String(d.day),
          d.weekday,
          d.title,
          d.subtitle || '',
          d.missalPage,
          d.readingsPage,
          ...d.lines.map((l) => `${l.label} ${l.text}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [program.days, filter, searchQuery, conflictDaysSet]);

  // Which hymns are used within minRepeatDays of a given day (for autocomplete warning)
  const getNearbyUse = (code: string, dayNum: number): number | null => {
    for (const d of program.days) {
      const dist = Math.abs(d.day - dayNum);
      if (dist === 0 || dist >= settings.minRepeatDays) continue;
      for (const ln of d.lines) {
        if (/rosary|benediction|music/i.test(ln.label)) continue;
        if (extractHymnCodes(ln.text).includes(code)) {
          return d.day;
        }
      }
    }
    return null;
  };

  // Autocomplete results
  const autocompleteResults = useMemo(() => {
    if (!activeAutocomplete) return [];
    const q = activeAutocomplete.query.trim().toLowerCase();
    const list = q
      ? repertoire.filter(
          (h) =>
            h.code.toLowerCase().includes(q) ||
            h.title.toLowerCase().includes(q) ||
            (h.tags || []).some((t) => t.toLowerCase().includes(q))
        )
      : repertoire;
    return list.slice(0, 12);
  }, [activeAutocomplete, repertoire]);

  const jumpToDay = (dayNumber: number) => {
    setFilter('all');
    setSearchQuery('');
    onFocusDay(dayNumber);
    setTimeout(() => {
      const el = dayRefs.current[dayNumber];
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 40);
  };

  // Mutators
  const updateDay = (dayId: string, patch: Partial<ProgramDay>) => {
    onChangeProgram((prev) => ({
      ...prev,
      days: prev.days.map((d) => (d.id === dayId ? { ...d, ...patch } : d)),
    }));
  };

  const deleteDay = (dayId: string) => {
    onChangeProgram((prev) => ({
      ...prev,
      days: prev.days.filter((d) => d.id !== dayId),
    }));
  };

  const addNewDay = () => {
    onChangeProgram((prev) => {
      const nextNum = prev.days.length > 0 ? Math.min(31, Math.max(...prev.days.map((d) => d.day)) + 1) : 1;
      const newDay: ProgramDay = {
        id: makeId('day'),
        day: nextNum,
        weekday: new Date(prev.year, prev.month, nextNum).toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
        title: 'Nueva celebración',
        rank: '',
        smallCaps: false,
        missalPage: '',
        readingsPage: '',
        lines: [
          { id: makeId('ln'), label: 'Entrance', text: '' },
          { id: makeId('ln'), label: 'Comm', text: '' },
          { id: makeId('ln'), label: '', text: '' },
        ],
      };
      return { ...prev, days: [...prev.days, newDay] };
    });
  };

  const updateLine = (dayId: string, lineId: string, patch: Partial<ProgramLine>) => {
    onChangeProgram((prev) => ({
      ...prev,
      days: prev.days.map((d) =>
        d.id !== dayId
          ? d
          : {
              ...d,
              lines: d.lines.map((l) => (l.id === lineId ? { ...l, ...patch } : l)),
            }
      ),
    }));
  };

  const addLine = (dayId: string, afterLineId?: string, opts?: Partial<ProgramLine>) => {
    onChangeProgram((prev) => ({
      ...prev,
      days: prev.days.map((d) => {
        if (d.id !== dayId) return d;
        const newLine: ProgramLine = {
          id: makeId('ln'),
          label: opts?.isSection ? 'Apartado' : opts?.label ?? '',
          text: opts?.text ?? '',
          isSection: opts?.isSection,
          spaceBefore: opts?.spaceBefore,
          italic: opts?.italic,
        };
        if (!afterLineId) return { ...d, lines: [...d.lines, newLine] };
        const idx = d.lines.findIndex((l) => l.id === afterLineId);
        if (idx === -1) return { ...d, lines: [...d.lines, newLine] };
        const next = [...d.lines];
        next.splice(idx + 1, 0, newLine);
        return { ...d, lines: next };
      }),
    }));
  };

  const removeLine = (dayId: string, lineId: string) => {
    onChangeProgram((prev) => ({
      ...prev,
      days: prev.days.map((d) =>
        d.id !== dayId ? d : { ...d, lines: d.lines.filter((l) => l.id !== lineId) }
      ),
    }));
  };

  const moveLine = (dayId: string, lineId: string, direction: -1 | 1) => {
    onChangeProgram((prev) => ({
      ...prev,
      days: prev.days.map((d) => {
        if (d.id !== dayId) return d;
        const idx = d.lines.findIndex((l) => l.id === lineId);
        const target = idx + direction;
        if (idx === -1 || target < 0 || target >= d.lines.length) return d;
        const next = [...d.lines];
        const [item] = next.splice(idx, 1);
        next.splice(target, 0, item);
        return { ...d, lines: next };
      }),
    }));
  };

  const toggleInsist = (dayId: string, lineId: string, code: string) => {
    onChangeProgram((prev) => ({
      ...prev,
      days: prev.days.map((d) => {
        if (d.id !== dayId) return d;
        return {
          ...d,
          lines: d.lines.map((l) => {
            if (l.id !== lineId) return l;
            const current = l.ignoredRepeatCodes || [];
            const next = current.includes(code)
              ? current.filter((c) => c !== code)
              : [...current, code];
            return { ...l, ignoredRepeatCodes: next };
          }),
        };
      }),
    }));
  };

  const clearSongsOnly = () => {
    onChangeProgram((prev) => ({
      ...prev,
      days: prev.days.map((d) => ({
        ...d,
        missalPage: '',
        readingsPage: '',
        lines: d.lines.map((l) => {
          // Preserve calendar-mandated indications like Ave Maris Stella or Legionary Anthem
          if (/midday hymn|compline|intention|novena|litany/i.test(l.label)) return l;
          if (/ave maris stella|legionary anthem/i.test(l.text)) return l;
          return { ...l, text: '', ignoredRepeatCodes: [] };
        }),
      })),
    }));
    setConfirmClearSongs(false);
  };

  const pickHymn = (dayId: string, lineId: string, hymn: RepertoireHymn) => {
    updateLine(dayId, lineId, { text: `${hymn.title} ${hymn.code}` });
    setActiveAutocomplete(null);
  };

  const dateChanged = pendingMonth !== program.month || pendingYear !== program.year;

  // Mini preview page containing focused day (or page 1)
  const previewPage = useMemo(() => {
    if (focusedDay !== null) {
      const found = bookletStats.pages.find((p) =>
        p.items.some((it) => it.kind === 'day' && it.day?.day === focusedDay)
      );
      if (found) return found;
    }
    return bookletStats.pages[0];
  }, [bookletStats.pages, focusedDay]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 flex gap-6 items-start">
      {/* Main Editor Column */}
      <div className="flex-1 min-w-0 space-y-4">
        {/* Workspace Toolbar */}
        <div className="bg-white border border-[#E2DDD3] rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Mes"
              value={pendingMonth}
              onChange={(e) => setPendingMonth(Number(e.target.value))}
              className="h-9 px-2.5 text-sm bg-[#FAF9F6] border border-[#DED8CC] rounded-md text-[#1E1C1A] focus:border-[#7A1F2B] focus:outline-none"
            >
              {MONTHS_ES.map((m, i) => (
                <option key={m} value={i}>
                  {m}
                </option>
              ))}
            </select>

            <input
              aria-label="Año"
              type="number"
              min={2020}
              max={2040}
              value={pendingYear}
              onChange={(e) => setPendingYear(Number(e.target.value) || program.year)}
              className="h-9 w-20 px-2.5 text-sm tabular-nums bg-[#FAF9F6] border border-[#DED8CC] rounded-md text-[#1E1C1A] focus:border-[#7A1F2B] focus:outline-none"
            />

            <button
              type="button"
              onClick={() => onGenerateMonth(pendingMonth, pendingYear)}
              className="h-9 px-3 text-xs font-medium bg-[#7A1F2B] text-white rounded-md hover:bg-[#641822] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
              title="Generar programa vacío a partir del calendario litúrgico cargado"
            >
              <CalendarSync className="w-3.5 h-3.5" />
              Generar mes
            </button>

            {dateChanged && (
              <button
                type="button"
                onClick={() => onRecalculateYear(pendingMonth, pendingYear)}
                className="h-9 px-3 text-xs font-medium bg-[#FAF9F6] border border-[#7A1F2B]/40 text-[#7A1F2B] rounded-md hover:bg-[#7A1F2B]/5 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
                title="Conserva los títulos y cantos actuales y solo recalcula los días de la semana"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Solo recalcular días
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title="Deshacer (Ctrl+Z)"
              className="h-9 w-9 flex items-center justify-center rounded-md border border-[#E2DDD3] bg-[#FAF9F6] text-[#1E1C1A] hover:bg-[#EFECE5] disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              title="Rehacer (Ctrl+Shift+Z)"
              className="h-9 w-9 flex items-center justify-center rounded-md border border-[#E2DDD3] bg-[#FAF9F6] text-[#1E1C1A] hover:bg-[#EFECE5] disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
            >
              <Redo2 className="w-4 h-4" />
            </button>

            <span className="h-5 w-px bg-[#E2DDD3] mx-1 hidden sm:block" />

            {confirmClearSongs ? (
              <div className="flex items-center gap-1 bg-[#FDF3E7] border border-[#E8C59B] rounded-md px-2 h-9 text-xs text-[#7C470C]">
                <span>¿Vaciar cantos y páginas?</span>
                <button
                  type="button"
                  onClick={clearSongsOnly}
                  className="px-2 py-0.5 bg-[#9A5B13] text-white rounded hover:bg-[#7C470C] cursor-pointer"
                >
                  Sí
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearSongs(false)}
                  className="px-1.5 py-0.5 text-[#7C470C] hover:underline cursor-pointer"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearSongs(true)}
                className="h-9 px-2.5 text-xs font-medium text-[#5A534B] border border-[#E2DDD3] bg-[#FAF9F6] rounded-md hover:bg-[#EFECE5] whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
                title="Conserva la estructura del mes y vacía cantos y páginas del Misal"
              >
                <Eraser className="w-3.5 h-3.5" />
                Vaciar cantos
              </button>
            )}

            <button
              type="button"
              onClick={onOpenPreviewFormat}
              className="h-9 px-2.5 text-xs font-medium text-[#1E1C1A] border border-[#DED8CC] bg-[#FAF9F6] rounded-md hover:bg-[#EFECE5] whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
              title="Previsualizar el formato exacto del folleto (2 columnas horizontales)"
            >
              <Eye className="w-3.5 h-3.5 text-[#7A1F2B]" />
              Ver formato
            </button>

            <button
              type="button"
              onClick={onOpenPreviewPrint}
              className="h-9 px-2.5 text-xs font-medium text-[#1E1C1A] border border-[#DED8CC] bg-[#FAF9F6] rounded-md hover:bg-[#EFECE5] whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
              title="Previsualizar impresión 2 programas por hoja Carta"
            >
              <Printer className="w-3.5 h-3.5 text-[#7A1F2B]" />
              Vista impresión
            </button>

            <button
              type="button"
              onClick={onOpenLibrary}
              className="h-9 px-3 text-xs font-medium text-[#1E1C1A] border border-[#DED8CC] bg-white rounded-md hover:bg-[#F5F2EB] whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Mis programas ({savedCount})
            </button>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-[#877F73] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar día, santo, canto o código..."
              className="w-full h-9 pl-8 pr-8 text-xs bg-white border border-[#E2DDD3] rounded-md focus:border-[#7A1F2B] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#877F73] hover:text-[#1E1C1A] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#EAE5DB] rounded-md overflow-x-auto">
            {(
              [
                { id: 'all', label: `Todos (${program.days.length})` },
                { id: 'major', label: 'Dom. y Fiestas' },
                { id: 'missing_pages', label: `Sin páginas (${missingPagesCount})` },
                { id: 'conflicts', label: `Repeticiones (${conflictDaysSet.size})` },
              ] as { id: DayFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white text-[#1E1C1A] shadow-sm'
                    : 'text-[#5C554C] hover:text-[#1E1C1A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Booklet Header & Pope's Intention Card */}
        <section className="bg-white border border-[#E2DDD3] rounded-lg overflow-hidden">
          <button
            type="button"
            onClick={() => setHeaderOpen((v) => !v)}
            className="w-full px-4 py-2.5 flex items-center justify-between text-left bg-[#FAF9F6] border-b border-[#EAE5DB] hover:bg-[#F3F0E9] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 text-xs text-[#5A534B]">
              <span className="font-semibold text-[#1E1C1A]">Encabezado del folleto</span>
              <span aria-hidden="true">·</span>
              <span className="font-booklet italic text-sm text-[#1E1C1A]">
                {MONTHS_EN[program.month]} {program.year}
              </span>
              {!program.popeIntention.trim() && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#9A5B13]">Falta intención del Papa</span>
                </>
              )}
            </div>
            <span className="text-xs text-[#7A1F2B] font-medium whitespace-nowrap">
              {headerOpen ? 'Ocultar' : 'Editar'}
            </span>
          </button>

          {headerOpen && (
            <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[#655F57] mb-1">Nombre del archivo guardado</label>
                <input
                  type="text"
                  value={program.name}
                  onChange={(e) =>
                    onChangeProgram((p) => ({ ...p, name: e.target.value }))
                  }
                  className="w-full h-8 px-2.5 border border-[#DED8CC] rounded bg-white focus:border-[#7A1F2B] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[#655F57] mb-1">Lema superior (7 pt)</label>
                  <input
                    type="text"
                    value={program.motto}
                    onChange={(e) =>
                      onChangeProgram((p) => ({ ...p, motto: e.target.value }))
                    }
                    className="w-full h-8 px-2.5 border border-[#DED8CC] rounded bg-white font-booklet text-sm focus:border-[#7A1F2B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[#655F57] mb-1">Título (10.5 pt)</label>
                  <input
                    type="text"
                    value={program.headerTitle}
                    onChange={(e) =>
                      onChangeProgram((p) => ({ ...p, headerTitle: e.target.value }))
                    }
                    className="w-full h-8 px-2.5 border border-[#DED8CC] rounded bg-white font-booklet text-sm focus:border-[#7A1F2B] focus:outline-none"
                  />
                </div>
              </div>

              <div className="md:col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[#655F57] font-medium">
                    Intención del Papa (pegar aquí)
                  </label>
                  <input
                    type="text"
                    value={program.popeIntentionLabel}
                    onChange={(e) =>
                      onChangeProgram((p) => ({ ...p, popeIntentionLabel: e.target.value }))
                    }
                    className="text-right text-xs text-[#655F57] border-b border-transparent focus:border-[#DED8CC] focus:outline-none bg-transparent w-56"
                    aria-label="Etiqueta de la intención del Papa"
                  />
                </div>
                <textarea
                  rows={2}
                  value={program.popeIntention}
                  onChange={(e) =>
                    onChangeProgram((p) => ({ ...p, popeIntention: e.target.value }))
                  }
                  placeholder="Let us pray for..."
                  className="w-full px-2.5 py-2 border border-[#DED8CC] rounded bg-white font-booklet text-[15px] leading-snug focus:border-[#7A1F2B] focus:outline-none resize-y"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[#655F57] mb-1">Texto de cierre del folleto</label>
                <input
                  type="text"
                  value={program.closingText}
                  onChange={(e) =>
                    onChangeProgram((p) => ({ ...p, closingText: e.target.value }))
                  }
                  className="w-full h-8 px-2.5 border border-[#DED8CC] rounded bg-white font-booklet text-sm focus:border-[#7A1F2B] focus:outline-none"
                />
              </div>
            </div>
          )}
        </section>

        {/* Days List */}
        <div className="space-y-3">
          {filteredDays.length === 0 ? (
            <div className="bg-white border border-[#E2DDD3] rounded-lg p-10 text-center">
              <p className="text-sm text-[#655F57] mb-3">
                No hay días que coincidan con el filtro seleccionado.
              </p>
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setSearchQuery('');
                }}
                className="px-3 py-1.5 text-xs font-medium bg-[#FAF9F6] border border-[#DED8CC] rounded-md hover:bg-[#EFECE5] cursor-pointer"
              >
                Mostrar todos los días
              </button>
            </div>
          ) : (
            filteredDays.map((day) => {
              const isFocused = focusedDay === day.day;
              const isMajor = day.weekday === 'SUN' || day.rank === 'S' || day.rank === 'F';

              return (
                <article
                  key={day.id}
                  ref={(el) => {
                    dayRefs.current[day.day] = el;
                  }}
                  onFocus={() => onFocusDay(day.day)}
                  onClick={() => onFocusDay(day.day)}
                  className={`bg-white border rounded-lg transition-colors ${
                    isFocused ? 'border-[#7A1F2B]/55' : 'border-[#E2DDD3]'
                  }`}
                >
                  {/* Authentic Gray Header Bar (#CCCCCC) */}
                  <div className="booklet-day-header rounded-t-[7px] px-3 py-2 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-black">
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="number"
                        min={1}
                        max={31}
                        value={day.day}
                        onChange={(e) =>
                          updateDay(day.id, { day: Math.max(1, Math.min(31, Number(e.target.value) || 1)) })
                        }
                        aria-label="Número de día"
                        className="w-9 h-7 text-center font-booklet font-bold text-sm tabular-nums bg-white/65 border border-black/15 rounded focus:bg-white focus:outline-none"
                      />
                      <span className="font-booklet font-bold text-sm w-9 text-center">
                        {day.weekday}
                      </span>
                    </div>

                    <div className="flex-1 min-w-[180px] flex flex-col gap-1">
                      <input
                        type="text"
                        value={day.title}
                        onChange={(e) => updateDay(day.id, { title: e.target.value })}
                        placeholder="Título de la celebración"
                        className={`w-full h-7 px-2 font-booklet font-bold text-[15px] underline decoration-black/60 underline-offset-2 bg-white/55 border border-black/10 rounded focus:bg-white focus:outline-none ${
                          day.smallCaps ? 'small-caps' : ''
                        }`}
                      />
                      {day.subtitle !== undefined && (
                        <input
                          type="text"
                          value={day.subtitle}
                          onChange={(e) => updateDay(day.id, { subtitle: e.target.value })}
                          placeholder="Subtítulo opcional (ej. Patron of ECYD)"
                          className={`w-full h-6 px-2 font-booklet font-bold text-[13px] underline decoration-black/40 bg-white/45 border border-black/10 rounded focus:bg-white focus:outline-none ${
                            day.smallCaps ? 'small-caps' : ''
                          }`}
                        />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0 font-sans">
                      {/* Missal p. */}
                      <label className="flex items-center gap-1 text-[11px] font-medium bg-white/65 border border-black/15 rounded px-1.5 h-7">
                        <span>p.</span>
                        <input
                          type="text"
                          value={day.missalPage}
                          onChange={(e) => updateDay(day.id, { missalPage: e.target.value })}
                          placeholder="___"
                          className="w-12 bg-transparent font-mono text-[11px] tabular-nums focus:outline-none"
                        />
                      </label>

                      {/* Readings p. */}
                      <label className="flex items-center gap-1 text-[11px] font-medium bg-white/65 border border-black/15 rounded px-1.5 h-7">
                        <span>Lect.</span>
                        <input
                          type="text"
                          value={day.readingsPage}
                          onChange={(e) => updateDay(day.id, { readingsPage: e.target.value })}
                          placeholder="___"
                          title="Número de página o 'Proper Readings'"
                          className="w-20 bg-transparent font-mono text-[11px] focus:outline-none"
                        />
                      </label>

                      {/* Rank selector */}
                      <select
                        value={day.rank}
                        onChange={(e) => {
                          const r = e.target.value as DayRank;
                          updateDay(day.id, { rank: r, smallCaps: r === 'S' ? true : day.smallCaps });
                        }}
                        aria-label="Rango litúrgico"
                        className="h-7 px-1.5 text-[11px] font-medium bg-white/65 border border-black/15 rounded focus:bg-white focus:outline-none"
                      >
                        <option value="">Normal</option>
                        <option value="F">Fiesta</option>
                        <option value="S">Solemnidad</option>
                      </select>

                      {/* Aa (Small Caps) toggle */}
                      <button
                        type="button"
                        onClick={() => updateDay(day.id, { smallCaps: !day.smallCaps })}
                        title="Alternar versalitas (Aa)"
                        className={`h-7 px-2 text-xs font-booklet font-bold rounded border transition-colors cursor-pointer ${
                          day.smallCaps
                            ? 'bg-[#1E1C1A] text-white border-[#1E1C1A]'
                            : 'bg-white/65 text-[#1E1C1A] border-black/15 hover:bg-white'
                        }`}
                      >
                        Aa
                      </button>

                      {/* Delete day */}
                      <button
                        type="button"
                        onClick={() => deleteDay(day.id)}
                        title="Eliminar día (× día)"
                        className="h-7 px-1.5 text-[11px] font-medium bg-white/65 text-[#7A1F2B] border border-black/15 rounded hover:bg-[#7A1F2B] hover:text-white transition-colors cursor-pointer flex items-center gap-0.5"
                      >
                        <X className="w-3 h-3" />
                        día
                      </button>
                    </div>
                  </div>

                  {/* Subtle contextual hint row (unboxed text metadata) */}
                  {(day.weekday === 'TUE' || day.weekday === 'SAT' || isMajor || day.subtitle === undefined) && (
                    <div className="px-3 py-1.5 border-b border-[#F1EDE4] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7A7267]">
                      <div className="flex flex-wrap items-center gap-2">
                        {day.rank === 'S' && <span>Solemnidad</span>}
                        {day.rank === 'F' && <span>Fiesta</span>}
                        {day.weekday === 'TUE' && (
                          <span>Martes · recuerda incluir Psalm (antífona en español)</span>
                        )}
                        {day.weekday === 'SAT' && (
                          <span>Sábado · Midday Hymn: Ave Maris Stella</span>
                        )}
                        {!isMajor && day.weekday !== 'TUE' && day.weekday !== 'SAT' && (
                          <span>Feria / Memoria · estructura base: Entrance y 2 Comm</span>
                        )}
                      </div>
                      {day.subtitle === undefined && (
                        <button
                          type="button"
                          onClick={() => updateDay(day.id, { subtitle: '' })}
                          className="text-[#7A1F2B] hover:underline cursor-pointer"
                        >
                          + subtítulo
                        </button>
                      )}
                    </div>
                  )}

                  {/* Lines */}
                  <div className="px-3 py-2 space-y-1.5">
                    {day.lines.map((line, lIdx) => {
                      const lineConflicts = conflictsByLine.get(line.id) || [];
                      const hasActiveConflict = lineConflicts.some((c) => !c.ignored);
                      const isAcOpen =
                        activeAutocomplete?.dayId === day.id &&
                        activeAutocomplete?.lineId === line.id;

                      return (
                        <div key={line.id} className={line.spaceBefore ? 'pt-2 border-t border-dashed border-[#ECE7DD]' : ''}>
                          <div className="flex items-start gap-2">
                            {line.isSection ? (
                              <div className="flex-1 flex items-center gap-2 bg-[#F7F4EE] px-2.5 py-1 rounded border border-[#E5DFD3]">
                                <Heading className="w-3.5 h-3.5 text-[#7A1F2B] shrink-0" />
                                <input
                                  type="text"
                                  value={line.label}
                                  onChange={(e) =>
                                    updateLine(day.id, line.id, { label: e.target.value, text: e.target.value })
                                  }
                                  placeholder="Título del apartado (ej. Exposition, Vespers...)"
                                  className="flex-1 bg-transparent font-booklet font-bold small-caps text-sm focus:outline-none"
                                />
                              </div>
                            ) : (
                              <>
                                {/* Right-aligned label selector/input */}
                                <div className="w-28 shrink-0">
                                  <input
                                    list={`labels-${day.id}`}
                                    type="text"
                                    value={line.label}
                                    onChange={(e) => updateLine(day.id, line.id, { label: e.target.value })}
                                    placeholder="(cont.)"
                                    aria-label="Etiqueta"
                                    className="w-full h-8 px-2 text-right font-booklet text-[14px] bg-[#FAF9F6] border border-[#E6E0D6] rounded focus:bg-white focus:border-[#7A1F2B] focus:outline-none"
                                  />
                                </div>

                                {/* Song / text input + Repertoire Autocomplete */}
                                <div className="relative flex-1 min-w-0">
                                  <input
                                    type="text"
                                    value={line.text}
                                    onFocus={() =>
                                      setActiveAutocomplete({
                                        dayId: day.id,
                                        lineId: line.id,
                                        query: line.text,
                                      })
                                    }
                                    onChange={(e) => {
                                      updateLine(day.id, line.id, { text: e.target.value });
                                      setActiveAutocomplete({
                                        dayId: day.id,
                                        lineId: line.id,
                                        query: e.target.value,
                                      });
                                    }}
                                    onBlur={() => {
                                      // Delay close so dropdown clicks register
                                      setTimeout(() => {
                                        setActiveAutocomplete((cur) =>
                                          cur && cur.lineId === line.id ? null : cur
                                        );
                                      }, 180);
                                    }}
                                    placeholder="Escribe o busca canto (ej. E 162, G 361, A 10)..."
                                    className={`w-full h-8 px-2.5 font-booklet text-[14.5px] bg-white border rounded focus:outline-none ${
                                      line.italic ? 'italic' : ''
                                    } ${
                                      hasActiveConflict
                                        ? 'border-[#C77E26] bg-[#FFF9F0] focus:border-[#9A5B13]'
                                        : 'border-[#E6E0D6] focus:border-[#7A1F2B]'
                                    }`}
                                  />

                                  {isAcOpen && autocompleteResults.length > 0 && (
                                    <div className="absolute left-0 right-0 top-9 z-30 bg-white border border-[#D8D1C4] rounded-md shadow-lg max-h-56 overflow-y-auto">
                                      <div className="px-2.5 py-1.5 text-[10px] font-sans text-[#7A7267] border-b border-[#EFECE5] flex items-center justify-between">
                                        <span>Sugerencias del repertorio</span>
                                        <span>Clic para insertar</span>
                                      </div>
                                      {autocompleteResults.map((h) => {
                                        const nearDay = getNearbyUse(h.code, day.day);
                                        return (
                                          <button
                                            key={h.id}
                                            type="button"
                                            onMouseDown={(e) => {
                                              e.preventDefault();
                                              pickHymn(day.id, line.id, h);
                                            }}
                                            className="w-full px-2.5 py-1.5 text-left hover:bg-[#F5F2EB] flex items-center justify-between gap-2 text-xs border-b border-[#F5F2EB] last:border-b-0 cursor-pointer"
                                          >
                                            <span className="truncate font-booklet text-[14px]">
                                              {h.title}{' '}
                                              <strong className="font-bold">{h.code}</strong>
                                            </span>
                                            {nearDay !== null && (
                                              <span className="font-sans text-[10px] text-[#9A5B13] whitespace-nowrap shrink-0">
                                                Usado día {nearDay}
                                              </span>
                                            )}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              </>
                            )}

                            {/* Line action buttons */}
                            <div className="flex items-center gap-0.5 shrink-0 h-8">
                              {!line.isSection && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => updateLine(day.id, line.id, { italic: !line.italic })}
                                    title="Cursiva"
                                    className={`w-7 h-7 flex items-center justify-center rounded text-xs cursor-pointer ${
                                      line.italic
                                        ? 'bg-[#1E1C1A] text-white'
                                        : 'text-[#7A7267] hover:bg-[#F2EFE8]'
                                    }`}
                                  >
                                    <Italic className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => updateLine(day.id, line.id, { spaceBefore: !line.spaceBefore })}
                                    title="Espacio superior (separar bloque)"
                                    className={`w-7 h-7 flex items-center justify-center rounded text-[11px] font-mono cursor-pointer ${
                                      line.spaceBefore
                                        ? 'bg-[#EAE5DB] text-[#1E1C1A]'
                                        : 'text-[#7A7267] hover:bg-[#F2EFE8]'
                                    }`}
                                  >
                                    ¶
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => moveLine(day.id, line.id, -1)}
                                disabled={lIdx === 0}
                                title="Subir línea"
                                className="w-6 h-7 flex items-center justify-center rounded text-[#7A7267] hover:bg-[#F2EFE8] disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveLine(day.id, line.id, 1)}
                                disabled={lIdx === day.lines.length - 1}
                                title="Bajar línea"
                                className="w-6 h-7 flex items-center justify-center rounded text-[#7A7267] hover:bg-[#F2EFE8] disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeLine(day.id, line.id)}
                                title="Quitar línea (− línea)"
                                className="w-7 h-7 flex items-center justify-center rounded text-[#8E3540] hover:bg-[#FDF0F1] cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Repeat conflict warnings under this line */}
                          {lineConflicts.length > 0 && (
                            <div className="ml-[120px] mt-1 space-y-1">
                              {lineConflicts.map((c) => (
                                <div
                                  key={`${c.code}-${c.otherDay}-${c.otherMonthLabel || 'cur'}`}
                                  className={`flex flex-wrap items-center justify-between gap-2 px-2.5 py-1 rounded text-[11px] border ${
                                    c.ignored
                                      ? 'bg-[#F6F4EF] border-[#E2DDD3] text-[#6E675C]'
                                      : 'bg-[#FDF3E7] border-[#E8C59B] text-[#7C470C]'
                                  }`}
                                >
                                  <span className="flex items-center gap-1.5">
                                    {c.ignored ? (
                                      <Check className="w-3 h-3 text-[#6E675C]" />
                                    ) : (
                                      <AlertTriangle className="w-3 h-3 text-[#9A5B13]" />
                                    )}
                                    <span>
                                      <strong>{c.code}</strong> también se usa{' '}
                                      {c.otherMonthLabel ? `en ${c.otherMonthLabel} ` : ''}el{' '}
                                      <button
                                        type="button"
                                        onClick={() => !c.otherMonthLabel && jumpToDay(c.otherDay)}
                                        className={!c.otherMonthLabel ? 'underline font-medium cursor-pointer' : 'font-medium'}
                                      >
                                        día {c.otherDay}
                                      </button>{' '}
                                      (diferencia: {c.distanceDays} {c.distanceDays === 1 ? 'día' : 'días'}, mín.{' '}
                                      {settings.minRepeatDays})
                                      {c.ignored && ' — insistido'}
                                    </span>
                                  </span>

                                  <button
                                    type="button"
                                    onClick={() => toggleInsist(day.id, line.id, c.code)}
                                    className={`px-2 py-0.5 rounded font-medium text-[11px] cursor-pointer whitespace-nowrap ${
                                      c.ignored
                                        ? 'border border-[#D1C9BA] bg-white text-[#5A534B] hover:bg-[#FAF9F6]'
                                        : 'bg-[#9A5B13] text-white hover:bg-[#7C470C]'
                                    }`}
                                  >
                                    {c.ignored ? 'Volver a avisar' : 'Insistir'}
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Quick-save unknown hymn code to repertoire */}
                          {!line.isSection &&
                            (() => {
                              const codes = extractHymnCodes(line.text);
                              if (codes.length !== 1) return null;
                              const code = codes[0];
                              if (repertoire.some((h) => h.code === code)) return null;
                              const title = line.text.replace(code, '').trim();
                              if (!title) return null;
                              return (
                                <div className="ml-[120px] mt-1 text-[11px] text-[#6E675C]">
                                  <span>{code} no está en tu repertorio. </span>
                                  <button
                                    type="button"
                                    onClick={() => onAddToRepertoire(code, title)}
                                    className="text-[#7A1F2B] font-medium hover:underline cursor-pointer"
                                  >
                                    Guardar en repertorio
                                  </button>
                                </div>
                              );
                            })()}
                        </div>
                      );
                    })}

                    <datalist id={`labels-${day.id}`}>
                      {COMMON_LABELS.map((lbl) => (
                        <option key={lbl} value={lbl} />
                      ))}
                    </datalist>

                    {/* Day Footer Buttons */}
                    <div className="pt-1.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => addLine(day.id)}
                        className="h-7 px-2.5 text-[11px] font-medium text-[#4A443C] bg-[#FAF9F6] border border-[#E2DDD3] rounded hover:bg-[#EFECE5] flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        línea
                      </button>
                      <button
                        type="button"
                        onClick={() => addLine(day.id, undefined, { isSection: true, spaceBefore: true })}
                        className="h-7 px-2.5 text-[11px] font-medium text-[#4A443C] bg-[#FAF9F6] border border-[#E2DDD3] rounded hover:bg-[#EFECE5] flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        apartado
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          addLine(day.id, undefined, {
                            label: 'Exposition',
                            text: '',
                            spaceBefore: true,
                          })
                        }
                        className="h-7 px-2 text-[11px] text-[#6E675C] hover:text-[#1E1C1A] hover:underline cursor-pointer"
                      >
                        + Exposición
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          addLine(day.id, undefined, {
                            label: 'Midday Hymn',
                            text: 'Ave Maris Stella',
                            spaceBefore: true,
                          })
                        }
                        className="h-7 px-2 text-[11px] text-[#6E675C] hover:text-[#1E1C1A] hover:underline cursor-pointer"
                      >
                        + Ave Maris Stella
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Add Extra Day button */}
        <div className="flex justify-center pt-2 pb-6">
          <button
            type="button"
            onClick={addNewDay}
            className="h-9 px-4 text-xs font-medium text-[#1E1C1A] bg-white border border-dashed border-[#C7BFB0] rounded-md hover:border-[#7A1F2B] hover:text-[#7A1F2B] transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Añadir día manualmente
          </button>
        </div>
      </div>

      {/* Right Inspector Rail (Desktop) */}
      <aside className="hidden xl:flex flex-col gap-4 w-[312px] shrink-0 sticky top-[72px]">
        {/* Booklet Summary */}
        <div className="bg-white border border-[#E2DDD3] rounded-lg p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#1E1C1A]">Estado del folleto</h2>
            <button
              type="button"
              onClick={onOpenImposition}
              className="text-xs font-medium text-[#7A1F2B] hover:underline cursor-pointer flex items-center gap-1"
            >
              <BookOpen className="w-3 h-3" />
              Ver pliegos
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-[#FAF9F6] border border-[#ECE7DD] rounded p-2">
              <div className="text-[#7A7267] text-[11px]">Páginas</div>
              <div className="text-base font-semibold tabular-nums text-[#1E1C1A]">
                {bookletStats.rawCount}{' '}
                <span className="text-[11px] font-normal text-[#7A7267]">
                  / {bookletStats.paddedCount}
                </span>
              </div>
            </div>
            <div className="bg-[#FAF9F6] border border-[#ECE7DD] rounded p-2">
              <div className="text-[#7A7267] text-[11px]">Hojas Carta (2×)</div>
              <div className="text-base font-semibold tabular-nums text-[#1E1C1A]">
                {bookletStats.physicalSheets}
              </div>
            </div>
          </div>

          {bookletStats.paddingCount > 0 && (
            <p className="text-[11px] text-[#6E675C] leading-snug">
              Se agregan {bookletStats.paddingCount} pág. en blanco al final para cuadrar múltiplo de 4 al doblar.
            </p>
          )}

          <OrientationToggle
            value={settings.printOrientation}
            onChange={(printOrientation) => onUpdateSettings({ printOrientation })}
            compact
            fullWidth
          />

          {/* Quick Preview Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenPreviewFormat}
              className="h-8 px-2 text-xs font-medium bg-[#FAF9F6] border border-[#DED8CC] text-[#1E1C1A] rounded-md hover:bg-[#EFECE5] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#7A1F2B]" />
              Formato
            </button>
            <button
              type="button"
              onClick={onOpenPreviewPrint}
              className="h-8 px-2 text-xs font-medium bg-[#7A1F2B] text-white rounded-md hover:bg-[#641822] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Impresión
            </button>
          </div>

          {/* Mini live preview page */}
          {previewPage && (
            <div className="flex flex-col items-center pt-1">
              <BookletPageView
                page={previewPage}
                program={program}
                placeholder={settings.blankMissalPlaceholder}
                scale={settings.printOrientation === 'landscape' ? 0.53 : 0.68}
                orientation={settings.printOrientation}
                highlightDay={focusedDay}
                onClickDay={jumpToDay}
              />
              <span className="mt-1.5 text-[10px] text-[#877F73] tabular-nums">
                Vista rápida · Página {previewPage.pageNumber} de {bookletStats.rawCount}
              </span>
            </div>
          )}
        </div>

        {/* Repeat Checker Summary */}
        <div className="bg-white border border-[#E2DDD3] rounded-lg p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#1E1C1A]">
              Repeticiones ({activeConflicts.length})
            </h2>
            <label className="flex items-center gap-1 text-[11px] text-[#655F57]">
              <span>Mín.</span>
              <input
                type="number"
                min={2}
                max={28}
                value={settings.minRepeatDays}
                onChange={(e) =>
                  onUpdateSettings({
                    minRepeatDays: Math.max(2, Math.min(28, Number(e.target.value) || 6)),
                  })
                }
                className="w-10 h-6 px-1 text-center font-mono text-[11px] border border-[#DED8CC] rounded bg-[#FAF9F6] tabular-nums"
              />
              <span>d.</span>
            </label>
          </div>

          <label className="flex items-center gap-2 text-[11px] text-[#5A534B] cursor-pointer">
            <input
              type="checkbox"
              checked={settings.checkAdjacentMonths}
              onChange={(e) => onUpdateSettings({ checkAdjacentMonths: e.target.checked })}
              className="accent-[#7A1F2B]"
            />
            <span>Comparar también con meses vecinos guardados</span>
          </label>

          {activeConflicts.length === 0 ? (
            <div className="flex items-center gap-2 text-xs text-[#2D5A3D] bg-[#F1F6F2] border border-[#D4E4D8] rounded p-2.5">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Sin repeticiones en menos de {settings.minRepeatDays} días.</span>
            </div>
          ) : (
            <ul className="max-h-60 overflow-y-auto divide-y divide-[#F1EDE4]">
              {activeConflicts.map((c, i) => (
                <li key={`${c.code}-${c.day}-${c.otherDay}-${i}`} className="py-1.5 flex items-center justify-between gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => jumpToDay(c.day)}
                    className="text-left hover:underline text-[#1E1C1A] cursor-pointer min-w-0 truncate"
                  >
                    <strong className="font-mono">{c.code}</strong> · días {c.day} y{' '}
                    {c.otherMonthLabel ? `${c.otherMonthLabel} ` : ''}
                    {c.otherDay}
                  </button>
                  <span className="text-[#9A5B13] tabular-nums shrink-0">{c.distanceDays}d</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Save Progress & Tab Close Warning Card */}
        <div className="bg-white border border-[#E2DDD3] rounded-lg p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <h2 className="font-semibold text-[#1E1C1A]">Progreso del documento</h2>
            <span
              className={`text-[11px] font-medium tabular-nums ${
                isDirty
                  ? 'text-[#9A5B13]'
                  : cloudStatus === 'error'
                  ? 'text-[#7A1F2B]'
                  : cloudStatus === 'saving' || cloudStatus === 'loading'
                  ? 'text-[#2B5D84]'
                  : 'text-[#2D5A3D]'
              }`}
            >
              {isDirty
                ? 'Sin guardar'
                : cloudStatus === 'loading'
                ? 'Cargando nube...'
                : cloudStatus === 'saving'
                ? 'Guardando...'
                : cloudStatus === 'error'
                ? 'Error de nube'
                : cloudStatus === 'unconfigured'
                ? 'Solo local'
                : `Nube ${new Date(lastSavedAt).toLocaleTimeString('es-ES', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}`}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onSaveProgress}
              className={`h-8 px-2 text-xs font-medium rounded-md flex items-center justify-center gap-1.5 cursor-pointer transition-colors border ${
                isDirty
                  ? 'bg-[#7A1F2B] border-[#7A1F2B] text-white hover:bg-[#641822]'
                  : 'bg-[#FAF9F6] border-[#DED8CC] text-[#1E1C1A] hover:bg-[#EFECE5]'
              }`}
              title="Guardar cambios en este navegador (Ctrl+S)"
            >
              <Save className="w-3.5 h-3.5 shrink-0" />
              Guardar
            </button>
            <button
              type="button"
              onClick={onDownloadProgressFile}
              className="h-8 px-2 text-xs font-medium rounded-md bg-[#FAF9F6] border border-[#DED8CC] text-[#1E1C1A] hover:bg-[#EFECE5] flex items-center justify-center gap-1.5 cursor-pointer"
              title="Descargar archivo .json para respaldar o compartir cambios"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              Copia .json
            </button>
          </div>

          <label className="flex items-center gap-2 text-[11px] text-[#5A534B] cursor-pointer">
            <input
              type="checkbox"
              checked={settings.warnBeforeClose}
              onChange={(e) => onUpdateSettings({ warnBeforeClose: e.target.checked })}
              className="accent-[#7A1F2B]"
            />
            <span>Avisar antes de cerrar pestaña sin guardar</span>
          </label>

          {program.days.length > 0 && (
            <div className="pt-1 border-t border-[#F1EDE4] flex justify-end">
              <button
                type="button"
                onClick={() => jumpToDay(program.days[0].day)}
                className="text-[11px] text-[#7A7267] hover:text-[#1E1C1A] hover:underline cursor-pointer"
              >
                Ir al día 1
              </button>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
