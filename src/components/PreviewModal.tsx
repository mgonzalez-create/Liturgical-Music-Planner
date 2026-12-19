import React, { useMemo, useState } from 'react';
import { BookOpen, Download, Printer, X, ZoomIn, ZoomOut } from 'lucide-react';
import { LiturgicalProgram, PrintOrientation } from '../types';
import {
  buildBookletImposition,
  getBookletPageDimensionsIn,
  MONTHS_EN,
  MONTHS_ES,
  paginateProgram,
} from '../utils/programUtils';
import { generateStandalonePrintableHtml, triggerDownload } from '../utils/textAndHtmlExport';
import { BookletPageView } from './BookletPageView';
import { OrientationToggle } from './OrientationToggle';

export type PreviewModalMode = 'format' | 'print';

interface PreviewModalProps {
  open: boolean;
  initialMode: PreviewModalMode;
  program: LiturgicalProgram;
  placeholder: string;
  orientation: PrintOrientation;
  onChangeOrientation: (orientation: PrintOrientation) => void;
  onClose: () => void;
  onEditDay: (dayNumber: number) => void;
  onOpenExport: () => void;
}

export const PreviewModal: React.FC<PreviewModalProps> = ({
  open,
  initialMode,
  program,
  placeholder,
  orientation,
  onChangeOrientation,
  onClose,
  onEditDay,
  onOpenExport,
}) => {
  const [mode, setMode] = useState<PreviewModalMode>(initialMode);
  const [formatScale, setFormatScale] = useState(orientation === 'landscape' ? 0.78 : 0.88);
  const [printScale, setPrintScale] = useState(orientation === 'landscape' ? 0.44 : 0.5);

  React.useEffect(() => {
    if (open) setMode(initialMode);
  }, [open, initialMode]);

  React.useEffect(() => {
    setFormatScale(orientation === 'landscape' ? 0.78 : 0.88);
    setPrintScale(orientation === 'landscape' ? 0.44 : 0.5);
  }, [orientation]);

  const dims = getBookletPageDimensionsIn(orientation);
  const isLandscape = orientation === 'landscape';
  const sheetLabel = `${dims.sheetWidthIn} × ${dims.sheetHeightIn}"`;
  const sheetCmLabel = isLandscape ? '27.9 × 21.6 cm' : '21.6 × 27.9 cm';
  const halfLabel = `${dims.sheetWidthIn} × ${dims.heightIn}"`;
  const pageLabel = `${dims.widthIn} × ${dims.heightIn}"`;

  const { pages, paddedPages, sheets, paddingCount } = useMemo(() => {
    const p = paginateProgram(program, orientation);
    const imp = buildBookletImposition(p);
    return { pages: p, ...imp };
  }, [program, orientation]);

  // Reader spreads for format preview: [cover], [2|3], [4|5], ...
  const readerSpreads = useMemo(() => {
    const out: (typeof paddedPages[number] | null)[][] = [];
    if (paddedPages.length === 0) return out;
    out.push([null, paddedPages[0]]);
    for (let i = 1; i < paddedPages.length; i += 2) {
      out.push([paddedPages[i], paddedPages[i + 1] ?? null]);
    }
    return out;
  }, [paddedPages]);

  if (!open) return null;

  const scale = mode === 'format' ? formatScale : printScale;
  const setScale = mode === 'format' ? setFormatScale : setPrintScale;
  const physicalSheets = sheets.length / 2;

  const handleDownloadHtml = () => {
    const html = generateStandalonePrintableHtml(program, placeholder, orientation);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const orientTag = isLandscape ? 'Horizontal' : 'Vertical';
    triggerDownload(blob, `Carta_2xHoja_${orientTag}_${MONTHS_EN[program.month]}_${program.year}.html`);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#E8E4DB] no-print" role="dialog" aria-modal="true" aria-label="Previsualización">
      {/* Top Preview Bar */}
      <div className="bg-white border-b border-[#DED8CC] px-4 sm:px-6 h-14 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-booklet font-bold text-lg text-[#1E1C1A] whitespace-nowrap truncate">
            {MONTHS_ES[program.month]} {program.year}
          </span>
          <span className="hidden lg:inline text-xs text-[#7A7267] tabular-nums whitespace-nowrap">
            {pages.length} págs. {paddingCount > 0 ? `(+${paddingCount} en blanco)` : ''} · {physicalSheets} {physicalSheets === 1 ? 'hoja Carta' : 'hojas Carta'} ({dims.sheetWidthIn}×{dims.sheetHeightIn}")
          </span>
        </div>

        {/* Mode Switcher + Orientation Switcher */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 p-0.5 bg-[#EAE5DB] rounded-md shrink-0">
            <button
              type="button"
              onClick={() => setMode('format')}
              className={`px-2.5 py-1 text-xs font-medium rounded flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                mode === 'format'
                  ? 'bg-white text-[#1E1C1A] shadow-sm'
                  : 'text-[#5C554C] hover:text-[#1E1C1A]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Ver formato
            </button>
            <button
              type="button"
              onClick={() => setMode('print')}
              className={`px-2.5 py-1 text-xs font-medium rounded flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                mode === 'print'
                  ? 'bg-white text-[#1E1C1A] shadow-sm'
                  : 'text-[#5C554C] hover:text-[#1E1C1A]'
              }`}
            >
              <Printer className="w-3.5 h-3.5" />
              Vista impresión
            </button>
          </div>

          <div className="hidden md:block">
            <OrientationToggle value={orientation} onChange={onChangeOrientation} compact />
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center gap-1 border border-[#DED8CC] rounded-md bg-[#FAF9F6] px-1 h-8">
            <button
              type="button"
              onClick={() => setScale((s) => Math.max(0.28, Number((s - 0.06).toFixed(2))))}
              className="p-1 text-[#5A534B] hover:text-[#1E1C1A] cursor-pointer"
              title="Reducir zoom"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono tabular-nums w-10 text-center">
              {Math.round(scale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setScale((s) => Math.min(1.2, Number((s + 0.06).toFixed(2))))}
              className="p-1 text-[#5A534B] hover:text-[#1E1C1A] cursor-pointer"
              title="Aumentar zoom"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {mode === 'print' ? (
            <>
              <button
                type="button"
                onClick={handleDownloadHtml}
                className="hidden xl:flex h-8 px-3 text-xs font-medium bg-[#FAF9F6] border border-[#DED8CC] rounded-md hover:bg-[#EFECE5] items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                HTML Carta 2×
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="h-8 px-3 text-xs font-medium bg-[#7A1F2B] text-white rounded-md hover:bg-[#641822] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimir Carta
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenExport}
              className="h-8 px-3 text-xs font-medium bg-[#7A1F2B] text-white rounded-md hover:bg-[#641822] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 flex items-center justify-center rounded-md border border-[#DED8CC] bg-[#FAF9F6] text-[#1E1C1A] hover:bg-[#EFECE5] cursor-pointer"
            aria-label="Cerrar previsualización"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mobile Orientation Switcher */}
      <div className="md:hidden bg-[#F4F1EA] border-b border-[#DED8CC] px-4 py-2 flex justify-center shrink-0">
        <OrientationToggle value={orientation} onChange={onChangeOrientation} />
      </div>

      {/* Scrollable Preview Canvas */}
      <div className="flex-1 overflow-auto p-6 sm:p-8">
        {mode === 'format' ? (
          <div className="flex flex-col items-center gap-8 pb-8">
            <p className="text-xs text-[#5A534B] text-center max-w-xl">
              Formato real del folleto de bolsillo (<strong>{pageLabel}</strong> cada página, media hoja Carta {isLandscape ? 'horizontal' : 'vertical'} doblada en <strong>2 columnas horizontales</strong>). Haz clic en cualquier día para editarlo.
            </p>
            {readerSpreads.map(([left, right], i) => (
              <div key={i} className="flex flex-col items-center gap-1.5">
                <div className="text-[11px] text-[#6E675C] tabular-nums">
                  {left && right
                    ? `Folleto abierto · Páginas ${left.pageNumber} | ${right.pageNumber}`
                    : right
                    ? 'Portada (Página 1)'
                    : left
                    ? `Contraportada (Página ${left.pageNumber})`
                    : ''}
                </div>
                <div className="imposition-spread-row shadow-lg bg-white">
                  {left ? (
                    <BookletPageView
                      page={left}
                      program={program}
                      placeholder={placeholder}
                      scale={formatScale}
                      orientation={orientation}
                      onClickDay={(d) => {
                        onClose();
                        onEditDay(d);
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: `${dims.widthIn * 96 * formatScale}px`,
                        height: `${dims.heightIn * 96 * formatScale}px`,
                      }}
                      className="bg-[#DFDBD1] border border-dashed border-[#C2B9A8] flex items-center justify-center shrink-0"
                    >
                      <span className="text-[10px] text-[#7A7267] font-sans">Exterior</span>
                    </div>
                  )}
                  <div className="w-px bg-black/15 shrink-0" />
                  {right && (
                    <BookletPageView
                      page={right}
                      program={program}
                      placeholder={placeholder}
                      scale={formatScale}
                      orientation={orientation}
                      onClickDay={(d) => {
                        onClose();
                        onEditDay(d);
                      }}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-8 pb-8">
            <p className="text-xs text-[#5A534B] text-center max-w-2xl">
              <strong>Hoja Carta normal {isLandscape ? 'horizontal' : 'vertical'} ({sheetLabel} / {sheetCmLabel})</strong> a escala real proporcional.
              Al imprimir a <strong>doble cara</strong> (voltear por el <strong>borde largo</strong>, escala <strong>100%</strong>) y cortar en la línea punteada central (<strong>{dims.heightIn}"</strong>), obtienes <strong>2 folletos idénticos</strong>.
            </p>
            {sheets.map((sheet, idx) => (
              <div key={idx} className="flex flex-col items-center gap-2">
                <div className="text-xs font-medium text-[#1E1C1A] tabular-nums">
                  Hoja Carta {sheet.sheetNumber} — {sheet.side === 'front' ? 'Frente' : 'Reverso'} ·{' '}
                  <span className="font-mono text-[11px] text-[#6E675C]">
                    {sheetLabel} · [p. {sheet.leftPage.pageNumber} | p. {sheet.rightPage.pageNumber}] × 2
                  </span>
                </div>

                <div className="flex items-stretch gap-3 shrink-0">
                  {/* Outside labels preserving exact US Letter paper geometry */}
                  <div className="hidden sm:flex flex-col justify-between text-[10px] font-sans text-[#655F57] py-4 w-24 text-right shrink-0 select-none">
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

                  {/* Exact US Letter sheet */}
                  <div className="relative bg-white shadow-xl border border-[#C9C2B4] flex flex-col shrink-0">
                    {/* Top half */}
                    <div className="imposition-spread-row relative">
                      <BookletPageView
                        page={sheet.leftPage}
                        program={program}
                        placeholder={placeholder}
                        scale={printScale}
                        orientation={orientation}
                      />
                      <div className="absolute top-0 bottom-0 left-1/2 -translate-x-px border-l border-dotted border-[#A8A092] pointer-events-none z-10" />
                      <BookletPageView
                        page={sheet.rightPage}
                        program={program}
                        placeholder={placeholder}
                        scale={printScale}
                        orientation={orientation}
                      />
                    </div>

                    {/* Exact horizontal cut line dead-center at 50% */}
                    <div
                      className="absolute left-0 right-0 top-1/2 -translate-y-px border-t border-dashed border-[#7A1F2B] pointer-events-none z-20"
                      aria-hidden="true"
                    />

                    {/* Bottom half */}
                    <div className="imposition-spread-row relative">
                      <BookletPageView
                        page={sheet.leftPage}
                        program={program}
                        placeholder={placeholder}
                        scale={printScale}
                        orientation={orientation}
                      />
                      <div className="absolute top-0 bottom-0 left-1/2 -translate-x-px border-l border-dotted border-[#A8A092] pointer-events-none z-10" />
                      <BookletPageView
                        page={sheet.rightPage}
                        program={program}
                        placeholder={placeholder}
                        scale={printScale}
                        orientation={orientation}
                      />
                    </div>
                  </div>
                </div>
                <div className="text-[10px] text-[#7A7267] font-mono tabular-nums">
                  ← {dims.sheetWidthIn}" ({isLandscape ? '27.9 cm' : '21.6 cm'}) · doblez al centro {dims.widthIn}" →
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
