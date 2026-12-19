import React, { useMemo, useState } from 'react';
import { CalendarSync, Check, Code2, FileUp, Table2 } from 'lucide-react';
import { CalendarDatabase, CalendarEntry, DayRank } from '../types';
import { parsePipeCalendar, serializePipeCalendar } from '../data/litcal2027NA';
import { parseLitcalPdfText } from '../utils/pdfTextParser';
import { MONTHS_ES } from '../utils/programUtils';

interface CalendarViewProps {
  calendarDb: CalendarDatabase;
  onSaveCalendarDb: (next: CalendarDatabase) => void;
  onGenerateFromMonthKey: (key: string) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  calendarDb,
  onSaveCalendarDb,
  onGenerateFromMonthKey,
}) => {
  const keys = useMemo(() => Object.keys(calendarDb).sort(), [calendarDb]);
  const [selectedKey, setSelectedKey] = useState<string>(keys[0] || '2026-12');
  const [mode, setMode] = useState<'table' | 'raw' | 'import'>('table');
  const [rawDraft, setRawDraft] = useState('');
  const [pdfPaste, setPdfPaste] = useState('');
  const [importTargetYear, setImportTargetYear] = useState(2028);
  const [importTargetMonth, setImportTargetMonth] = useState(0);
  const [notice, setNotice] = useState('');

  const currentEntries = calendarDb[selectedKey] || [];

  const formatKeyLabel = (k: string) => {
    const [y, m] = k.split('-').map(Number);
    return `${MONTHS_ES[(m || 1) - 1]} ${y}`;
  };

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3500);
  };

  const updateEntry = (day: number, patch: Partial<CalendarEntry>) => {
    const next = currentEntries.map((e) => (e.day === day ? { ...e, ...patch } : e));
    onSaveCalendarDb({ ...calendarDb, [selectedKey]: next });
  };

  const switchToRaw = () => {
    setRawDraft(serializePipeCalendar(currentEntries));
    setMode('raw');
  };

  const applyRawDraft = () => {
    const parsed = parsePipeCalendar(rawDraft);
    onSaveCalendarDb({ ...calendarDb, [selectedKey]: parsed });
    setMode('table');
    showNotice(`Guardados ${parsed.length} días en ${formatKeyLabel(selectedKey)}.`);
  };

  const handleImportPdfText = () => {
    const parsed = parseLitcalPdfText(pdfPaste);
    if (parsed.length === 0) {
      showNotice('No se detectaron líneas con formato "01 Tue ...". Revisa el texto pegado.');
      return;
    }
    const targetKey = `${importTargetYear}-${String(importTargetMonth + 1).padStart(2, '0')}`;
    onSaveCalendarDb({ ...calendarDb, [targetKey]: parsed });
    setSelectedKey(targetKey);
    setPdfPaste('');
    setMode('table');
    showNotice(`Importados ${parsed.length} días en ${formatKeyLabel(targetKey)}. Puedes corregirlos abajo.`);
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-5 space-y-4">
      <div className="bg-white border border-[#E2DDD3] rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-semibold text-[#1E1C1A]">
              Calendario litúrgico anual (NA)
            </h1>
            <p className="text-xs text-[#655F57]">
              Precargado Dic 2026 – Nov 2027 desde <span className="font-mono">litcal_2027_NA</span>. Edita cualquier día o importa otros años pegando el texto del PDF.
            </p>
          </div>
          {notice && (
            <div className="flex items-center gap-1.5 text-xs text-[#2D5A3D] bg-[#F1F6F2] border border-[#D4E4D8] px-3 py-1.5 rounded">
              <Check className="w-3.5 h-3.5" />
              <span>{notice}</span>
            </div>
          )}
        </div>

        {/* Month selector + mode tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F1EDE4]">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedKey}
              onChange={(e) => {
                const k = e.target.value;
                setSelectedKey(k);
                setRawDraft(serializePipeCalendar(calendarDb[k] || []));
              }}
              className="h-9 px-3 text-sm bg-[#FAF9F6] border border-[#DED8CC] rounded-md focus:border-[#7A1F2B] focus:outline-none"
            >
              {keys.map((k) => (
                <option key={k} value={k}>
                  {formatKeyLabel(k)} ({calendarDb[k].length} días)
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => onGenerateFromMonthKey(selectedKey)}
              className="h-9 px-3 text-xs font-medium bg-[#7A1F2B] text-white rounded-md hover:bg-[#641822] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <CalendarSync className="w-3.5 h-3.5" />
              Crear programa de este mes
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#EAE5DB] rounded-md text-xs">
            <button
              type="button"
              onClick={() => setMode('table')}
              className={`px-2.5 py-1 rounded font-medium flex items-center gap-1 cursor-pointer ${
                mode === 'table' ? 'bg-white text-[#1E1C1A] shadow-sm' : 'text-[#5C554C]'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              Tabla
            </button>
            <button
              type="button"
              onClick={switchToRaw}
              className={`px-2.5 py-1 rounded font-medium flex items-center gap-1 cursor-pointer ${
                mode === 'raw' ? 'bg-white text-[#1E1C1A] shadow-sm' : 'text-[#5C554C]'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              Texto (|)
            </button>
            <button
              type="button"
              onClick={() => setMode('import')}
              className={`px-2.5 py-1 rounded font-medium flex items-center gap-1 cursor-pointer ${
                mode === 'import' ? 'bg-white text-[#1E1C1A] shadow-sm' : 'text-[#5C554C]'
              }`}
            >
              <FileUp className="w-3.5 h-3.5" />
              Importar PDF
            </button>
          </div>
        </div>
      </div>

      {mode === 'table' && (
        <div className="bg-white border border-[#E2DDD3] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAF9F6] border-b border-[#E2DDD3] text-[11px] font-semibold text-[#655F57]">
                  <th className="py-2.5 px-3 w-14 text-center">Día</th>
                  <th className="py-2.5 px-3 w-28">Rango</th>
                  <th className="py-2.5 px-3">Celebración</th>
                  <th className="py-2.5 px-3">Indicaciones (separadas con ~)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EDE4] text-xs">
                {currentEntries.map((entry) => (
                  <tr key={entry.day} className="hover:bg-[#FAF9F6]">
                    <td className="py-1.5 px-3 text-center font-mono font-semibold tabular-nums">
                      {entry.day}
                    </td>
                    <td className="py-1.5 px-3">
                      <select
                        value={entry.rank}
                        onChange={(e) =>
                          updateEntry(entry.day, { rank: e.target.value as DayRank })
                        }
                        className="w-full h-7 px-1.5 bg-white border border-[#DED8CC] rounded text-xs"
                      >
                        <option value="">Normal</option>
                        <option value="F">F (Fiesta)</option>
                        <option value="S">S (Solemnidad)</option>
                      </select>
                    </td>
                    <td className="py-1.5 px-3">
                      <input
                        type="text"
                        value={entry.title}
                        onChange={(e) => updateEntry(entry.day, { title: e.target.value })}
                        className="w-full h-7 px-2 bg-white border border-[#E6E0D6] rounded font-booklet text-[14px] focus:border-[#7A1F2B] focus:outline-none"
                      />
                    </td>
                    <td className="py-1.5 px-3">
                      <input
                        type="text"
                        value={entry.notes.join(' ~ ')}
                        onChange={(e) =>
                          updateEntry(entry.day, {
                            notes: e.target.value
                              .split('~')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          })
                        }
                        placeholder="ej. Midday Hymn: Ave Maris Stella ~ Compline: ..."
                        className="w-full h-7 px-2 bg-white border border-[#E6E0D6] rounded text-xs focus:border-[#7A1F2B] focus:outline-none"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'raw' && (
        <div className="bg-white border border-[#E2DDD3] rounded-lg p-4 space-y-3">
          <p className="text-xs text-[#655F57]">
            Formato directo compatible con tu app anterior:{' '}
            <code className="font-mono bg-[#FAF9F6] px-1.5 py-0.5 rounded border border-[#E2DDD3]">
              día|rango|título|nota1~nota2
            </code>{' '}
            (rango: <code className="font-mono">S</code> solemnidad, <code className="font-mono">F</code> fiesta, vacío normal).
          </p>
          <textarea
            rows={20}
            value={rawDraft}
            onChange={(e) => setRawDraft(e.target.value)}
            className="w-full p-3 font-mono text-xs leading-relaxed border border-[#DED8CC] rounded bg-[#FAF9F6] focus:bg-white focus:border-[#7A1F2B] focus:outline-none"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={applyRawDraft}
              className="h-9 px-4 text-xs font-medium bg-[#7A1F2B] text-white rounded hover:bg-[#641822] cursor-pointer"
            >
              Guardar cambios de {formatKeyLabel(selectedKey)}
            </button>
            <button
              type="button"
              onClick={() => setMode('table')}
              className="h-9 px-3 text-xs border border-[#DED8CC] rounded hover:bg-[#FAF9F6] cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {mode === 'import' && (
        <div className="bg-white border border-[#E2DDD3] rounded-lg p-4 space-y-3">
          <p className="text-xs text-[#5A534B] leading-relaxed">
            Copia y pega el texto de un mes del PDF anual (<span className="font-mono">litcal NA</span>).
            La app detectará automáticamente los días (<code className="font-mono">01 Tue ...</code>), rangos (S/F) e indicaciones litúrgicas (Midday Hymn, Compline, Intention, Litany, Novena, Te Deum, Legionary Anthem). Después podrás corregirlo en la tabla.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs text-[#655F57]">Guardar como:</label>
            <select
              value={importTargetMonth}
              onChange={(e) => setImportTargetMonth(Number(e.target.value))}
              className="h-8 px-2 text-xs border border-[#DED8CC] rounded bg-[#FAF9F6]"
            >
              {MONTHS_ES.map((m, i) => (
                <option key={m} value={i}>
                  {m}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={2020}
              max={2040}
              value={importTargetYear}
              onChange={(e) => setImportTargetYear(Number(e.target.value) || 2028)}
              className="h-8 w-20 px-2 text-xs font-mono border border-[#DED8CC] rounded bg-[#FAF9F6] tabular-nums"
            />
          </div>

          <textarea
            rows={14}
            value={pdfPaste}
            onChange={(e) => setPdfPaste(e.target.value)}
            placeholder={'01 Wed Weekday 1 of Advent.\n02 Thu Weekday 1 of Advent.\n03 Fri Saint Francis Xavier, Priest.\nLitany of the Sacred Heart of Jesus.'}
            className="w-full p-3 font-mono text-xs leading-relaxed border border-[#DED8CC] rounded bg-[#FAF9F6] focus:bg-white focus:border-[#7A1F2B] focus:outline-none"
          />

          <button
            type="button"
            onClick={handleImportPdfText}
            disabled={!pdfPaste.trim()}
            className="h-9 px-4 text-xs font-medium bg-[#7A1F2B] text-white rounded hover:bg-[#641822] disabled:opacity-40 cursor-pointer"
          >
            Convertir y guardar mes
          </button>
        </div>
      )}
    </div>
  );
};
