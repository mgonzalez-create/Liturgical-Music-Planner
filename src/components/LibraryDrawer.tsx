import React, { useRef, useState } from 'react';
import { BookMarked, Copy, Download, FileUp, Trash2, Upload, X } from 'lucide-react';
import { CalendarDatabase, LiturgicalProgram, RepertoireHymn } from '../types';
import { parseDocxFile } from '../utils/docxExport';
import { MONTHS_ES } from '../utils/programUtils';
import { triggerDownload } from '../utils/textAndHtmlExport';

interface LibraryDrawerProps {
  open: boolean;
  activeProgramId: string;
  savedPrograms: LiturgicalProgram[];
  calendarDb: CalendarDatabase;
  repertoire: RepertoireHymn[];
  onClose: () => void;
  onSelectProgram: (program: LiturgicalProgram) => void;
  onDuplicateProgram: (program: LiturgicalProgram) => void;
  onDeleteProgram: (id: string) => void;
  onLoadSampleNovember: () => void;
  onImportDocxProgram: (program: LiturgicalProgram) => void;
  onRestoreBackup: (data: {
    programs?: LiturgicalProgram[];
    calendarDb?: CalendarDatabase;
    repertoire?: RepertoireHymn[];
  }) => void;
}

export const LibraryDrawer: React.FC<LibraryDrawerProps> = ({
  open,
  activeProgramId,
  savedPrograms,
  calendarDb,
  repertoire,
  onClose,
  onSelectProgram,
  onDuplicateProgram,
  onDeleteProgram,
  onLoadSampleNovember,
  onImportDocxProgram,
  onRestoreBackup,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setStatusMsg(null);

    try {
      if (file.name.toLowerCase().endsWith('.docx')) {
        const parsed = await parseDocxFile(file);
        onImportDocxProgram(parsed);
        setStatusMsg({ text: `Importado "${parsed.name}" (${parsed.days.length} días).` });
      } else if (file.name.toLowerCase().endsWith('.json')) {
        const raw = await file.text();
        const json = JSON.parse(raw);
        if (json.kind === 'liturgical-backup' || Array.isArray(json.programs)) {
          onRestoreBackup({
            programs: json.programs,
            calendarDb: json.calendarDb,
            repertoire: json.repertoire,
          });
          setStatusMsg({ text: 'Respaldo restaurado correctamente.' });
        } else if (json.days && Array.isArray(json.days)) {
          onImportDocxProgram(json as LiturgicalProgram);
          setStatusMsg({ text: `Programa "${json.name || file.name}" cargado.` });
        } else {
          throw new Error('Formato JSON no reconocido.');
        }
      } else {
        throw new Error('Selecciona un archivo .docx o .json.');
      }
    } catch (err) {
      setStatusMsg({
        text: err instanceof Error ? err.message : 'No se pudo leer el archivo.',
        isError: true,
      });
    }
  };

  const handleBackupAll = () => {
    const payload = {
      kind: 'liturgical-backup',
      exportedAt: new Date().toISOString(),
      programs: savedPrograms,
      calendarDb,
      repertoire,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    triggerDownload(blob, `Respaldo_Liturgical_Calendar_${new Date().toISOString().slice(0, 10)}.json`);
  };

  const sorted = [...savedPrograms].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <div className="fixed inset-0 z-50 flex justify-end no-print">
      <div className="fixed inset-0 bg-black/30" onClick={onClose} aria-hidden="true" />
      <aside className="relative w-full max-w-md bg-white h-full shadow-2xl border-l border-[#E2DDD3] flex flex-col">
        <div className="px-5 py-4 border-b border-[#EAE5DB] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#1E1C1A]">Mis programas</h2>
            <p className="text-xs text-[#655F57]">Usa “Guardar” (Ctrl+S) para mantener cambios en este navegador</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#655F57] hover:bg-[#F3F0E9] cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Actions */}
        <div className="p-4 border-b border-[#EAE5DB] bg-[#FAF9F6] space-y-2.5">
          <input
            ref={fileRef}
            type="file"
            accept=".docx,.json"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="h-9 px-3 text-xs font-medium bg-[#7A1F2B] text-white rounded-md hover:bg-[#641822] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Subir .docx / .json
            </button>
            <button
              type="button"
              onClick={handleBackupAll}
              className="h-9 px-3 text-xs font-medium bg-white border border-[#DED8CC] text-[#1E1C1A] rounded-md hover:bg-[#F3F0E9] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Respaldo .json
            </button>
          </div>
          <button
            type="button"
            onClick={onLoadSampleNovember}
            className="w-full h-8 px-3 text-xs font-medium text-[#5A534B] border border-[#E2DDD3] bg-white rounded-md hover:bg-[#F3F0E9] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <BookMarked className="w-3.5 h-3.5" />
            Cargar modelo real November 2026
          </button>

          {statusMsg && (
            <p
              className={`text-xs px-2.5 py-1.5 rounded border ${
                statusMsg.isError
                  ? 'bg-[#FDF0F1] border-[#E8C0C5] text-[#7A1F2B]'
                  : 'bg-[#F1F6F2] border-[#D4E4D8] text-[#2D5A3D]'
              }`}
            >
              {statusMsg.text}
            </p>
          )}
        </div>

        {/* Saved list */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#F1EDE4]">
          {sorted.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#7A7267]">
              No hay programas guardados todavía.
            </div>
          ) : (
            sorted.map((p) => {
              const isActive = p.id === activeProgramId;
              return (
                <div
                  key={p.id}
                  className={`px-5 py-3.5 flex items-start justify-between gap-3 ${
                    isActive ? 'bg-[#FAF5F6]' : 'hover:bg-[#FAF9F6]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectProgram(p);
                      onClose();
                    }}
                    className="flex-1 text-left min-w-0 cursor-pointer"
                  >
                    <div className="text-sm font-semibold text-[#1E1C1A] truncate flex items-center gap-2">
                      <span>{p.name}</span>
                      {isActive && (
                        <span className="text-[11px] font-normal text-[#7A1F2B]">(abierto)</span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#7A7267] mt-0.5 tabular-nums">
                      {MONTHS_ES[p.month]} {p.year} · {p.days.length} días ·{' '}
                      {new Date(p.updatedAt).toLocaleDateString('es-ES')}
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onDuplicateProgram(p)}
                      title="Duplicar programa"
                      className="p-1.5 text-[#655F57] hover:bg-[#EFECE5] rounded cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    {savedPrograms.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteProgram(p.id)}
                        title="Eliminar programa"
                        className="p-1.5 text-[#8E3540] hover:bg-[#FDF0F1] rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="px-5 py-3 border-t border-[#EAE5DB] text-[11px] text-[#7A7267] flex items-center gap-1.5">
          <FileUp className="w-3.5 h-3.5 shrink-0" />
          <span>Al cambiar el año de un programa subido, usa “Solo recalcular días”.</span>
        </div>
      </aside>
    </div>
  );
};
