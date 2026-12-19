import React, { useMemo, useState } from 'react';
import { Download, FileType, Printer, Scissors, ZoomIn, ZoomOut } from 'lucide-react';
import { LiturgicalProgram, PrintOrientation } from '../types';
import { generateDocxBlob } from '../utils/docxExport';
import {
  buildBookletImposition,
  getBookletPageDimensionsIn,
  MONTHS_EN,
  paginateProgram,
} from '../utils/programUtils';
import { generateStandalonePrintableHtml, triggerDownload } from '../utils/textAndHtmlExport';
import { BookletPageView } from './BookletPageView';
import { OrientationToggle } from './OrientationToggle';

interface ImpositionViewProps {
  program: LiturgicalProgram;
  placeholder: string;
  orientation: PrintOrientation;
  onChangeOrientation: (orientation: PrintOrientation) => void;
}

export const ImpositionView: React.FC<ImpositionViewProps> = ({
  program,
  placeholder,
  orientation,
  onChangeOrientation,
}) => {
  // Default comfortable laptop preview zoom: ~401px wide for landscape (11×8.5") or ~359px wide for portrait (8.5×11")
  const [halfScale, setHalfScale] = useState(orientation === 'landscape' ? 0.38 : 0.44);
  const [busyDocx, setBusyDocx] = useState(false);

  React.useEffect(() => {
    setHalfScale(orientation === 'landscape' ? 0.38 : 0.44);
  }, [orientation]);

  const dims = getBookletPageDimensionsIn(orientation);
  const isLandscape = orientation === 'landscape';
  const sheetLabel = `${dims.sheetWidthIn} × ${dims.sheetHeightIn}"`;
  const sheetCmLabel = isLandscape ? '27.9 × 21.6 cm' : '21.6 × 27.9 cm';
  const halfLabel = `${dims.sheetWidthIn} × ${dims.heightIn}"`;
  const pageLabel = `${dims.widthIn} × ${dims.heightIn}"`;

  const { pages, sheets, paddingCount, paddedPages } = useMemo(() => {
    const p = paginateProgram(program, orientation);
    const imp = buildBookletImposition(p);
    return { pages: p, ...imp };
  }, [program, orientation]);

  const physicalSheetCount = sheets.length / 2;

  const handleDownloadPrintableHtml = () => {
    const html = generateStandalonePrintableHtml(program, placeholder, orientation);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const orientTag = isLandscape ? 'Horizontal' : 'Vertical';
    const filename = `Carta_2xHoja_${orientTag}_${MONTHS_EN[program.month]}_${program.year}.html`;
    triggerDownload(blob, filename);
  };

  const handleDownloadDocx2Up = async () => {
    setBusyDocx(true);
    try {
      const blob = await generateDocxBlob(program, {
        mode: 'imposed2Up',
        orientation,
        blankPlaceholder: placeholder,
      });
      const orientTag = isLandscape ? 'Horizontal' : 'Vertical';
      triggerDownload(
        blob,
        `Liturgical_Calendar_${MONTHS_EN[program.month]}_${program.year}_Carta_2xHoja_${orientTag}.docx`
      );
    } finally {
      setBusyDocx(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Header & Instructions */}
      <div className="bg-white border border-[#E2DDD3] rounded-lg p-4 flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#1E1C1A]">
              <Scissors className="w-4 h-4 text-[#7A1F2B]" />
              <span>
                Hoja Carta normal {isLandscape ? 'horizontal' : 'vertical'} ({sheetLabel} / {sheetCmLabel}) · 2 programas por grupo de hojas
              </span>
            </div>
            <p className="text-xs text-[#5A534B] leading-relaxed max-w-4xl">
              Cada rectángulo blanco representa{' '}
              <strong>exactamente 1 hoja Carta normal {isLandscape ? 'horizontal' : 'vertical'}</strong> dividida en dos mitades de{' '}
              <strong>{halfLabel}</strong> (2 columnas horizontales lado a lado de <strong>{pageLabel}</strong> cada una):{' '}
              <strong>mitad superior = Programa 1</strong> y <strong>mitad inferior = Programa 2</strong>.
              Imprime a <strong>doble cara</strong> volteando por el <strong>borde largo</strong>, escala <strong>100%</strong>, y corta a los <strong>{dims.heightIn}"</strong> (línea punteada).
              Total: <strong className="tabular-nums">{pages.length}</strong> págs.
              {paddingCount > 0 ? ` (+${paddingCount} en blanco = ${paddedPages.length})` : ''} →{' '}
              <strong className="tabular-nums">{physicalSheetCount}</strong>{' '}
              {physicalSheetCount === 1 ? 'hoja Carta física' : 'hojas Carta físicas'} para obtener <strong>2 folletos</strong>.
            </p>
          </div>

          <OrientationToggle value={orientation} onChange={onChangeOrientation} />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#F1EDE4]">
          <div className="flex items-center gap-1 border border-[#DED8CC] rounded-md bg-[#FAF9F6] px-1 h-9 mr-auto">
            <button
              type="button"
              onClick={() => setHalfScale((s) => Math.max(0.28, Number((s - 0.06).toFixed(2))))}
              className="p-1 text-[#5A534B] hover:text-[#1E1C1A] cursor-pointer"
              title="Reducir vista"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono tabular-nums w-10 text-center">
              {Math.round(halfScale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setHalfScale((s) => Math.min(0.85, Number((s + 0.06).toFixed(2))))}
              className="p-1 text-[#5A534B] hover:text-[#1E1C1A] cursor-pointer"
              title="Ampliar vista"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadDocx2Up}
            disabled={busyDocx}
            className="h-9 px-3 text-xs font-medium bg-[#FAF9F6] border border-[#DED8CC] text-[#1E1C1A] rounded-md hover:bg-[#EFECE5] flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <FileType className="w-3.5 h-3.5" />
            {busyDocx ? 'Generando...' : `Word Carta 2× (.docx)`}
          </button>

          <button
            type="button"
            onClick={handleDownloadPrintableHtml}
            className="h-9 px-3 text-xs font-medium bg-[#FAF9F6] border border-[#DED8CC] text-[#1E1C1A] rounded-md hover:bg-[#EFECE5] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            HTML Carta 2×
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="h-9 px-4 text-xs font-medium bg-[#7A1F2B] text-white rounded-md hover:bg-[#641822] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Imprimir Carta
          </button>
        </div>
      </div>

      {/* Physical US Letter Sheet Previews (EXACT aspect ratio, labels OUTSIDE paper) */}
      <div className={`grid grid-cols-1 ${isLandscape ? '2xl:grid-cols-2' : 'xl:grid-cols-2'} gap-6 pb-8`}>
        {sheets.map((sheet, idx) => (
          <div key={idx} className="bg-white border border-[#E2DDD3] rounded-lg p-4 space-y-2.5 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#1E1C1A] tabular-nums">
                Hoja Carta {sheet.sheetNumber} —{' '}
                {sheet.side === 'front' ? 'Frente' : 'Reverso'}
              </span>
              <span className="text-[#7A7267] text-[11px] tabular-nums">
                {sheetLabel} · [pág. {sheet.leftPage.pageNumber} | pág. {sheet.rightPage.pageNumber}] × 2
              </span>
            </div>

            <div className="flex justify-start sm:justify-center bg-[#EAE6DD] rounded-md p-4 overflow-x-auto">
              <div className="flex items-stretch gap-2 shrink-0">
                {/* Outside left vertical labels indicating exact halves without distorting paper */}
                <div className="hidden sm:flex flex-col justify-between text-[10px] font-sans text-[#655F57] py-4 w-20 text-right shrink-0 select-none">
                  <div>
                    <div className="font-semibold text-[#7A1F2B]">Programa 1</div>
                    <div className="text-[#877F73]">{halfLabel}</div>
                  </div>
                  <div className="text-[10px] text-[#7A1F2B] font-mono">{dims.heightIn}" ✂</div>
                  <div>
                    <div className="font-semibold text-[#1E1C1A]">Programa 2</div>
                    <div className="text-[#877F73]">{halfLabel}</div>
                  </div>
                </div>

                {/* Exact US Letter white paper sheet */}
                <div className="relative bg-white shadow-md border border-[#C9C2B4] flex flex-col shrink-0">
                  {/* Top half: side-by-side 2 horizontal columns */}
                  <div className="imposition-spread-row relative">
                    <BookletPageView
                      page={sheet.leftPage}
                      program={program}
                      placeholder={placeholder}
                      scale={halfScale}
                      orientation={orientation}
                    />
                    <div className="absolute top-0 bottom-0 left-1/2 -translate-x-px border-l border-dotted border-[#A8A092] pointer-events-none z-10" />
                    <BookletPageView
                      page={sheet.rightPage}
                      program={program}
                      placeholder={placeholder}
                      scale={halfScale}
                      orientation={orientation}
                    />
                  </div>

                  {/* Exact horizontal cut line dead-center at 50% */}
                  <div
                    className="absolute left-0 right-0 top-1/2 -translate-y-px border-t border-dashed border-[#7A1F2B] pointer-events-none z-20"
                    aria-hidden="true"
                  />

                  {/* Bottom half: side-by-side 2 horizontal columns */}
                  <div className="imposition-spread-row relative">
                    <BookletPageView
                      page={sheet.leftPage}
                      program={program}
                      placeholder={placeholder}
                      scale={halfScale}
                      orientation={orientation}
                    />
                    <div className="absolute top-0 bottom-0 left-1/2 -translate-x-px border-l border-dotted border-[#A8A092] pointer-events-none z-10" />
                    <BookletPageView
                      page={sheet.rightPage}
                      program={program}
                      placeholder={placeholder}
                      scale={halfScale}
                      orientation={orientation}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="text-center text-[10px] text-[#7A7267] font-mono tabular-nums">
              ← {dims.sheetWidthIn}" ({isLandscape ? '27.9 cm' : '21.6 cm'}) · doblez al centro {dims.widthIn}" →
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
