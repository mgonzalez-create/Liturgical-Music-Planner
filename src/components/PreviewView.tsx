import React, { useMemo, useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { LiturgicalProgram, PrintOrientation } from '../types';
import {
  buildBookletImposition,
  getBookletPageDimensionsIn,
  MONTHS_ES,
  paginateProgram,
} from '../utils/programUtils';
import { BookletPageView } from './BookletPageView';
import { OrientationToggle } from './OrientationToggle';

interface PreviewViewProps {
  program: LiturgicalProgram;
  placeholder: string;
  orientation: PrintOrientation;
  onChangeOrientation: (orientation: PrintOrientation) => void;
  onEditDay: (dayNumber: number) => void;
}

export const PreviewView: React.FC<PreviewViewProps> = ({
  program,
  placeholder,
  orientation,
  onChangeOrientation,
  onEditDay,
}) => {
  const [scale, setScale] = useState(orientation === 'landscape' ? 0.8 : 0.95);
  const [layout, setLayout] = useState<'grid' | 'spread'>('spread');

  React.useEffect(() => {
    setScale(orientation === 'landscape' ? 0.8 : 0.95);
  }, [orientation]);

  const dims = getBookletPageDimensionsIn(orientation);
  const pageLabel = `${dims.widthIn} × ${dims.heightIn}"`;

  const { pages, paddedPages, paddingCount } = useMemo(() => {
    const p = paginateProgram(program, orientation);
    const imp = buildBookletImposition(p);
    return { pages: p, paddedPages: imp.paddedPages, paddingCount: imp.paddingCount };
  }, [program, orientation]);

  // Pair pages as a reader would see them open: [cover], [2, 3], [4, 5], ...
  const readerSpreads = useMemo(() => {
    const out: (typeof paddedPages[number] | null)[][] = [];
    if (paddedPages.length === 0) return out;
    out.push([null, paddedPages[0]]);
    for (let i = 1; i < paddedPages.length; i += 2) {
      out.push([paddedPages[i], paddedPages[i + 1] ?? null]);
    }
    return out;
  }, [paddedPages]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      <div className="bg-white border border-[#E2DDD3] rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#655F57]">
          <span className="font-semibold text-[#1E1C1A]">
            Vista previa del folleto · {MONTHS_ES[program.month]} {program.year}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{pageLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {pages.length} págs. {paddingCount > 0 ? `(+${paddingCount} en blanco = ${paddedPages.length})` : ''}
          </span>
          <span aria-hidden="true">·</span>
          <span>Clic en cualquier día para editar</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <OrientationToggle value={orientation} onChange={onChangeOrientation} compact />

          <div className="flex items-center gap-1 p-0.5 bg-[#EAE5DB] rounded-md text-xs">
            <button
              type="button"
              onClick={() => setLayout('spread')}
              className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                layout === 'spread' ? 'bg-white text-[#1E1C1A] shadow-sm' : 'text-[#5C554C]'
              }`}
            >
              Folleto abierto
            </button>
            <button
              type="button"
              onClick={() => setLayout('grid')}
              className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                layout === 'grid' ? 'bg-white text-[#1E1C1A] shadow-sm' : 'text-[#5C554C]'
              }`}
            >
              Páginas sueltas
            </button>
          </div>

          <div className="flex items-center gap-1 border border-[#DED8CC] rounded-md bg-[#FAF9F6] px-1 h-8">
            <button
              type="button"
              onClick={() => setScale((s) => Math.max(0.5, Number((s - 0.1).toFixed(2))))}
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
              onClick={() => setScale((s) => Math.min(1.3, Number((s + 0.1).toFixed(2))))}
              className="p-1 text-[#5A534B] hover:text-[#1E1C1A] cursor-pointer"
              title="Aumentar zoom"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {layout === 'spread' ? (
        <div className="flex flex-col items-center gap-8 pb-8 overflow-x-auto">
          {readerSpreads.map(([left, right], i) => (
            <div key={i} className="flex flex-col items-center gap-1.5">
              <div className="text-[11px] text-[#7A7267] tabular-nums">
                {left && right
                  ? `Páginas ${left.pageNumber} – ${right.pageNumber}`
                  : right
                  ? 'Portada (Página 1)'
                  : left
                  ? `Contraportada (Página ${left.pageNumber})`
                  : ''}
              </div>
              <div className="imposition-spread-row shadow-md bg-white">
                {left ? (
                  <BookletPageView
                    page={left}
                    program={program}
                    placeholder={placeholder}
                    scale={scale}
                    orientation={orientation}
                    onClickDay={onEditDay}
                  />
                ) : (
                  <div
                    style={{
                      width: `${dims.widthIn * 96 * scale}px`,
                      height: `${dims.heightIn * 96 * scale}px`,
                    }}
                    className="bg-[#E5E1D8] border border-dashed border-[#C7BFB0] shrink-0"
                  />
                )}
                <div className="w-px bg-black/15 self-stretch shrink-0" aria-hidden="true" />
                {right && (
                  <BookletPageView
                    page={right}
                    program={program}
                    placeholder={placeholder}
                    scale={scale}
                    orientation={orientation}
                    onClickDay={onEditDay}
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap justify-center gap-6 pb-8">
          {pages.map((p) => (
            <BookletPageView
              key={p.pageNumber}
              page={p}
              program={program}
              placeholder={placeholder}
              scale={scale}
              orientation={orientation}
              onClickDay={onEditDay}
            />
          ))}
        </div>
      )}
    </div>
  );
};
