import React, { useState } from 'react';
import { Check, Copy, FileCode2, FileText, FileType, Printer, X } from 'lucide-react';
import { LiturgicalProgram, PrintOrientation } from '../types';
import { DocxExportMode, generateDocxBlob } from '../utils/docxExport';
import { getBookletPageDimensionsIn, MONTHS_EN } from '../utils/programUtils';
import {
  generatePlainText,
  generateRichHtmlForCopy,
  generateStandalonePrintableHtml,
  triggerDownload,
} from '../utils/textAndHtmlExport';
import { OrientationToggle } from './OrientationToggle';

interface ExportModalProps {
  open: boolean;
  program: LiturgicalProgram;
  placeholder: string;
  orientation: PrintOrientation;
  onChangeOrientation: (orientation: PrintOrientation) => void;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  program,
  placeholder,
  orientation,
  onChangeOrientation,
  onClose,
}) => {
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  if (!open) return null;

  const dims = getBookletPageDimensionsIn(orientation);
  const isLandscape = orientation === 'landscape';
  const orientTag = isLandscape ? 'Horizontal' : 'Vertical';
  const sheetLabel = `${dims.sheetWidthIn} × ${dims.sheetHeightIn}"`;
  const pageLabel = `${dims.widthIn} × ${dims.heightIn}"`;
  const baseName = `${MONTHS_EN[program.month]}_${program.year}`.replace(/\s+/g, '_');

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3200);
  };

  const handleDocx = async (mode: DocxExportMode) => {
    setBusy(mode);
    try {
      const blob = await generateDocxBlob(program, {
        mode,
        orientation,
        blankPlaceholder: placeholder,
      });
      const suffix =
        mode === 'imposed2Up'
          ? `2xHoja_${orientTag}`
          : mode === 'bookFold'
          ? 'BookFold'
          : `Pages_${dims.widthIn}x${dims.heightIn}`;
      triggerDownload(blob, `Liturgical_Calendar_${baseName}_${suffix}.docx`);
      notify(
        mode === 'imposed2Up'
          ? `Word (.docx) Carta ${orientTag.toLowerCase()} 2× (${sheetLabel}) descargado.`
          : mode === 'bookFold'
          ? 'Word (.docx) en modo libro (bookFoldPrinting) descargado.'
          : `Word (.docx) en páginas ${pageLabel} descargado.`
      );
    } finally {
      setBusy(null);
    }
  };

  const handleTxt = () => {
    const txt = generatePlainText(program, placeholder);
    triggerDownload(
      new Blob([txt], { type: 'text/plain;charset=utf-8' }),
      `Liturgical_Calendar_${baseName}.txt`
    );
    notify('Archivo .TXT descargado.');
  };

  const handleHtmlPrint = () => {
    const html = generateStandalonePrintableHtml(program, placeholder, orientation);
    triggerDownload(
      new Blob([html], { type: 'text/html;charset=utf-8' }),
      `Impresion_2xHoja_${orientTag}_${baseName}.html`
    );
    notify(`Archivo HTML Carta ${orientTag.toLowerCase()} 2 por hoja descargado.`);
  };

  const handleJson = () => {
    triggerDownload(
      new Blob([JSON.stringify(program, null, 2)], { type: 'application/json' }),
      `Liturgical_Calendar_${baseName}.json`
    );
    notify('Programa .JSON descargado.');
  };

  const handleCopyRich = async () => {
    const html = generateRichHtmlForCopy(program, placeholder);
    const plain = generatePlainText(program, placeholder);
    try {
      if (navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/html': new Blob([html], { type: 'text/html' }),
            'text/plain': new Blob([plain], { type: 'text/plain' }),
          }),
        ]);
      } else {
        await navigator.clipboard.writeText(plain);
      }
      notify('Texto formateado copiado. Listo para pegar en Word o Docs.');
    } catch {
      await navigator.clipboard.writeText(plain);
      notify('Texto plano copiado al portapapeles.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print">
      <div className="fixed inset-0 bg-black/35" onClick={onClose} aria-hidden="true" />
      <div className="relative bg-white border border-[#E2DDD3] rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EAE5DB] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#1E1C1A]">Exportar programa</h2>
            <p className="text-xs text-[#655F57]">
              {MONTHS_EN[program.month]} {program.year} · Todo se genera gratis en tu navegador
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-[#655F57] hover:bg-[#F3F0E9] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          {/* Orientation selector */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#1E1C1A]">Orientación de la hoja Carta</span>
              <span className="text-[#7A7267] tabular-nums">
                Folletos de {pageLabel}
              </span>
            </div>
            <OrientationToggle
              value={orientation}
              onChange={onChangeOrientation}
              fullWidth
            />
          </div>

          <button
            type="button"
            onClick={() => handleDocx('imposed2Up')}
            disabled={busy !== null}
            className="w-full p-3.5 rounded-lg border border-[#7A1F2B]/40 bg-[#FAF5F6] hover:bg-[#F4EAEC] text-left flex items-start gap-3 transition-colors cursor-pointer"
          >
            <FileType className="w-5 h-5 text-[#7A1F2B] shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-[#1E1C1A]">
                {busy === 'imposed2Up'
                  ? 'Generando Word...'
                  : `Word (.docx) — Carta ${orientTag.toLowerCase()} (${sheetLabel}, 2×)`}
              </div>
              <div className="text-xs text-[#5A534B] mt-0.5">
                <strong>Recomendada.</strong> Ajustada exactamente a papel Carta estándar (márgenes seguros sin páginas extra en blanco): 2 columnas horizontales arriba (Programa 1) y abajo (Programa 2) con línea punteada a los {dims.heightIn}".
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleDocx('bookFold')}
            disabled={busy !== null}
            className="w-full p-3 rounded-lg border border-[#E2DDD3] bg-white hover:bg-[#FAF9F6] text-left flex items-start gap-3 transition-colors cursor-pointer"
          >
            <FileType className="w-4 h-4 text-[#5A534B] shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-semibold text-[#1E1C1A]">
                {busy === 'bookFold' ? 'Generando Word...' : 'Word (.docx) — Modo libro (Media hoja 8.5 × 5.5")'}
              </div>
              <div className="text-[11px] text-[#655F57] mt-0.5">
                Usa <code className="font-mono">bookFoldPrinting</code> de Word (12240×7920 twips). Requiere configurar papel de media hoja si se imprime solo.
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleDocx('singlePage')}
            disabled={busy !== null}
            className="w-full p-3 rounded-lg border border-[#E2DDD3] bg-white hover:bg-[#FAF9F6] text-left flex items-start gap-3 transition-colors cursor-pointer"
          >
            <FileType className="w-4 h-4 text-[#5A534B] shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-semibold text-[#1E1C1A]">
                {busy === 'singlePage' ? 'Generando Word...' : `Word (.docx) — Páginas sueltas ${pageLabel}`}
              </div>
              <div className="text-[11px] text-[#655F57] mt-0.5">
                Ideal para revisar página por página o exportar PDF para imprenta.
              </div>
            </div>
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleHtmlPrint}
              className="p-3 rounded-lg border border-[#E2DDD3] bg-white hover:bg-[#FAF9F6] text-left flex items-center gap-2.5 cursor-pointer"
            >
              <FileCode2 className="w-4 h-4 text-[#5A534B] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#1E1C1A]">HTML 2 por hoja</div>
                <div className="text-[11px] text-[#7A7267]">Carta {orientTag.toLowerCase()}</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                setTimeout(() => window.print(), 120);
              }}
              className="p-3 rounded-lg border border-[#E2DDD3] bg-white hover:bg-[#FAF9F6] text-left flex items-center gap-2.5 cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#5A534B] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#1E1C1A]">Imprimir ahora</div>
                <div className="text-[11px] text-[#7A7267]">{sheetLabel}, doble cara</div>
              </div>
            </button>

            <button
              type="button"
              onClick={handleCopyRich}
              className="p-3 rounded-lg border border-[#E2DDD3] bg-white hover:bg-[#FAF9F6] text-left flex items-center gap-2.5 cursor-pointer"
            >
              <Copy className="w-4 h-4 text-[#5A534B] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#1E1C1A]">Copiar formateado</div>
                <div className="text-[11px] text-[#7A7267]">Pegar en Word / Docs</div>
              </div>
            </button>

            <button
              type="button"
              onClick={handleTxt}
              className="p-3 rounded-lg border border-[#E2DDD3] bg-white hover:bg-[#FAF9F6] text-left flex items-center gap-2.5 cursor-pointer"
            >
              <FileText className="w-4 h-4 text-[#5A534B] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#1E1C1A]">Archivo .TXT</div>
                <div className="text-[11px] text-[#7A7267]">Texto plano alineado</div>
              </div>
            </button>
          </div>

          <button
            type="button"
            onClick={handleJson}
            className="w-full py-2 text-xs text-[#655F57] hover:text-[#1E1C1A] hover:underline cursor-pointer"
          >
            Descargar solo este programa en .JSON
          </button>

          {feedback && (
            <div className="flex items-center gap-2 text-xs text-[#2D5A3D] bg-[#F1F6F2] border border-[#D4E4D8] rounded-md px-3 py-2">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
