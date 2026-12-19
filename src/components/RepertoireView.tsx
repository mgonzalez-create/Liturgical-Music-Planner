import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { LiturgicalProgram, RepertoireHymn } from '../types';
import { extractHymnCodes, makeId } from '../utils/programUtils';

interface RepertoireViewProps {
  repertoire: RepertoireHymn[];
  program: LiturgicalProgram;
  onSaveRepertoire: (next: RepertoireHymn[]) => void;
}

export const RepertoireView: React.FC<RepertoireViewProps> = ({
  repertoire,
  program,
  onSaveRepertoire,
}) => {
  const [search, setSearch] = useState('');
  const [bookFilter, setBookFilter] = useState<'ALL' | 'E' | 'G' | 'A'>('ALL');
  const [newCode, setNewCode] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newTag, setNewTag] = useState('');
  const [showBulk, setShowBulk] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkNotice, setBulkNotice] = useState('');

  // Count usage of each hymn code inside the open program
  const usageMap = useMemo(() => {
    const map = new Map<string, number[]>();
    for (const d of program.days) {
      for (const ln of d.lines) {
        if (/rosary|benediction|music/i.test(ln.label)) continue;
        for (const c of extractHymnCodes(ln.text)) {
          if (!map.has(c)) map.set(c, []);
          map.get(c)!.push(d.day);
        }
      }
    }
    return map;
  }, [program]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return repertoire
      .filter((h) => {
        if (bookFilter !== 'ALL' && h.book !== bookFilter) return false;
        if (q) {
          return (
            h.code.toLowerCase().includes(q) ||
            h.title.toLowerCase().includes(q) ||
            (h.tags || []).some((t) => t.toLowerCase().includes(q))
          );
        }
        return true;
      })
      .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  }, [repertoire, search, bookFilter]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const code = newCode.trim().toUpperCase().replace(/\s+/g, ' ');
    const title = newTitle.trim();
    if (!code || !title) return;
    const book = code.charAt(0);
    const exists = repertoire.some((h) => h.code.toUpperCase() === code);
    if (exists) {
      onSaveRepertoire(
        repertoire.map((h) =>
          h.code.toUpperCase() === code
            ? { ...h, title, tags: newTag.trim() ? [newTag.trim()] : h.tags }
            : h
        )
      );
    } else {
      onSaveRepertoire([
        ...repertoire,
        {
          id: makeId('hymn'),
          code,
          title,
          book: book === 'E' || book === 'G' || book === 'A' ? book : 'E',
          tags: newTag.trim() ? [newTag.trim()] : [],
        },
      ]);
    }
    setNewCode('');
    setNewTitle('');
    setNewTag('');
  };

  const handleBulkImport = () => {
    const lines = bulkText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const next = [...repertoire];
    let added = 0;
    for (const line of lines) {
      const parts = line.split(/[|\t]/).map((s) => s.trim());
      if (parts.length < 2) continue;
      const code = parts[0].toUpperCase().replace(/\s+/g, ' ');
      const title = parts[1];
      if (!code || !title) continue;
      const book = code.charAt(0);
      if (!next.some((h) => h.code.toUpperCase() === code)) {
        next.push({
          id: makeId('hymn'),
          code,
          title,
          book: book === 'E' || book === 'G' || book === 'A' ? book : 'E',
          tags: parts[2] ? parts[2].split(',').map((t) => t.trim()) : [],
        });
        added++;
      }
    }
    onSaveRepertoire(next);
    setBulkNotice(`Se agregaron ${added} cantos nuevos.`);
    setBulkText('');
    setTimeout(() => setBulkNotice(''), 3500);
  };

  const handleDelete = (id: string) => {
    onSaveRepertoire(repertoire.filter((h) => h.id !== id));
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-5 space-y-4">
      <div className="bg-white border border-[#E2DDD3] rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-semibold text-[#1E1C1A]">
              Repertorio de cantos ({repertoire.length})
            </h1>
            <p className="text-xs text-[#655F57]">
              E = inglés/español · G = gregoriano/latín · A = Adviento. Todo se guarda en tu navegador y alimenta el buscador del editor.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowBulk((v) => !v)}
            className="h-8 px-3 text-xs font-medium bg-[#FAF9F6] border border-[#DED8CC] rounded-md hover:bg-[#EFECE5] flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Importar lista
          </button>
        </div>

        {/* Add single hymn */}
        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-[#F1EDE4]">
          <input
            type="text"
            value={newCode}
            onChange={(e) => setNewCode(e.target.value)}
            placeholder="Código (ej. E 145)"
            className="sm:col-span-2 h-9 px-2.5 text-xs font-mono border border-[#DED8CC] rounded bg-[#FAF9F6] focus:bg-white focus:border-[#7A1F2B] focus:outline-none"
          />
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Título del canto"
            className="sm:col-span-5 h-9 px-2.5 text-sm font-booklet border border-[#DED8CC] rounded bg-[#FAF9F6] focus:bg-white focus:border-[#7A1F2B] focus:outline-none"
          />
          <input
            type="text"
            value={newTag}
            onChange={(e) => setNewTag(e.target.value)}
            placeholder="Etiqueta opcional (ej. Mariano)"
            className="sm:col-span-3 h-9 px-2.5 text-xs border border-[#DED8CC] rounded bg-[#FAF9F6] focus:bg-white focus:border-[#7A1F2B] focus:outline-none"
          />
          <button
            type="submit"
            className="sm:col-span-2 h-9 px-3 text-xs font-medium bg-[#7A1F2B] text-white rounded hover:bg-[#641822] flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Guardar canto
          </button>
        </form>

        {showBulk && (
          <div className="pt-3 border-t border-[#F1EDE4] space-y-2">
            <label className="block text-xs text-[#655F57]">
              Pega una línea por canto con formato: <code className="font-mono">E 145 | Título del canto | etiqueta</code> (o separado por tabulador).
            </label>
            <textarea
              rows={4}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={'E 145 | Come Holy Ghost | Pentecostés\nG 200 | Veni Creator | Latín'}
              className="w-full p-2.5 text-xs font-mono border border-[#DED8CC] rounded bg-[#FAF9F6] focus:bg-white focus:border-[#7A1F2B] focus:outline-none"
            />
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleBulkImport}
                className="h-8 px-3 text-xs font-medium bg-[#1E1C1A] text-white rounded hover:bg-[#332F2C] cursor-pointer"
              >
                Importar líneas
              </button>
              {bulkNotice && <span className="text-xs text-[#2D5A3D]">{bulkNotice}</span>}
            </div>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-[#877F73] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar por código, título o etiqueta..."
            className="w-full h-9 pl-8 pr-8 text-xs bg-white border border-[#E2DDD3] rounded-md focus:border-[#7A1F2B] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#877F73] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EAE5DB] rounded-md text-xs">
          {(['ALL', 'E', 'G', 'A'] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBookFilter(b)}
              className={`px-3 py-1 rounded font-medium cursor-pointer ${
                bookFilter === b ? 'bg-white text-[#1E1C1A] shadow-sm' : 'text-[#5C554C]'
              }`}
            >
              {b === 'ALL' ? 'Todos' : `Cantoral ${b}`}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E2DDD3] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FAF9F6] border-b border-[#E2DDD3] text-[11px] font-semibold text-[#655F57]">
                <th className="py-2.5 px-4 w-24">Código</th>
                <th className="py-2.5 px-4">Título</th>
                <th className="py-2.5 px-4 w-44">Etiquetas</th>
                <th className="py-2.5 px-4 w-36 text-right">Uso este mes</th>
                <th className="py-2.5 px-4 w-16 text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EDE4] text-sm">
              {filtered.map((h) => {
                const daysUsed = usageMap.get(h.code) || [];
                return (
                  <tr key={h.id} className="hover:bg-[#FAF9F6]">
                    <td className="py-2 px-4 font-mono text-xs font-semibold tabular-nums text-[#1E1C1A]">
                      {h.code}
                    </td>
                    <td className="py-2 px-4 font-booklet text-[15px] text-[#1E1C1A]">
                      {h.title}
                    </td>
                    <td className="py-2 px-4 text-xs text-[#7A7267]">
                      {(h.tags || []).join(' · ')}
                    </td>
                    <td className="py-2 px-4 text-right text-xs tabular-nums text-[#5A534B]">
                      {daysUsed.length > 0 ? `Días ${daysUsed.join(', ')}` : '—'}
                    </td>
                    <td className="py-2 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(h.id)}
                        title="Eliminar canto"
                        className="p-1 text-[#8E3540] hover:bg-[#FDF0F1] rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
