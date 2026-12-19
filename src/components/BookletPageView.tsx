import React from 'react';
import { LiturgicalProgram, PrintOrientation } from '../types';
import {
  formatMissalText,
  formatReadingsText,
  getBookletPageDimensionsIn,
  MONTHS_EN,
  PaginatedBookletPage,
  shouldWrapReadings,
  splitTextWithBoldCodes,
} from '../utils/programUtils';

interface BookletPageViewProps {
  page: PaginatedBookletPage;
  program: LiturgicalProgram;
  placeholder?: string;
  scale?: number;
  orientation?: PrintOrientation;
  onClickDay?: (dayNumber: number) => void;
  highlightDay?: number | null;
  forPrint?: boolean;
}

export const FormattedSongText: React.FC<{ text: string; italic?: boolean }> = ({
  text,
  italic,
}) => {
  const segs = splitTextWithBoldCodes(text);
  return (
    <span className={italic ? 'italic' : undefined}>
      {segs.map((seg, i) =>
        seg.bold ? (
          <strong key={i} className="font-bold">
            {seg.text}
          </strong>
        ) : (
          <React.Fragment key={i}>{seg.text}</React.Fragment>
        )
      )}
    </span>
  );
};

export const BookletPageView: React.FC<BookletPageViewProps> = ({
  page,
  program,
  placeholder = '___',
  scale = 1,
  orientation = 'portrait',
  onClickDay,
  highlightDay,
  forPrint = false,
}) => {
  const dims = getBookletPageDimensionsIn(orientation);
  const padCss =
    orientation === 'landscape'
      ? '0.22in 0.25in 0.2in 0.25in'
      : '0.24in 0.25in 0.22in 0.25in';

  const content = page.isBlankPadding ? (
    <div className="h-full w-full flex items-center justify-center">
      {!forPrint && (
        <span className="font-sans text-[10px] text-[#B5AEA2] select-none text-center px-4">
          Página en blanco
          <br />
          (relleno de cuadernillo)
        </span>
      )}
    </div>
  ) : (
    <div className="flex flex-col text-black leading-[1.18] text-[8.35pt] tracking-[-0.005em]">
      {page.items.map((item, idx) => {
        if (item.kind === 'header') {
          return (
            <div key={`hdr-${idx}`} className="mb-[7.5pt]">
              <div className="text-center mb-[5.5pt]">
                <div className="text-[7pt] tracking-[0.01em] mb-[2pt]">{program.motto}</div>
                <div className="text-[10.5pt] font-bold small-caps leading-[1.06] tracking-[0.02em]">
                  {program.headerTitle}
                </div>
                <div className="text-[9.8pt] small-caps leading-[1.12] tracking-[0.01em]">
                  {MONTHS_EN[program.month]} {program.year}
                </div>
              </div>
              <div className="text-[8.35pt] leading-[1.2]">
                <div className="font-bold mb-[0.5pt]">{program.popeIntentionLabel}</div>
                <div className="text-left">
                  {program.popeIntention || (
                    <span className="text-[#888] italic">Sin intención del Papa</span>
                  )}
                </div>
              </div>
            </div>
          );
        }

        if (item.kind === 'day' && item.day) {
          const d = item.day;
          const isHighlighted = !forPrint && highlightDay === d.day;
          const missal = formatMissalText(d.missalPage, placeholder);
          const readings = formatReadingsText(d.readingsPage, placeholder);
          const wrapReadings = shouldWrapReadings(d, placeholder, orientation);

          return (
            <div
              key={`day-${d.id}-${idx}`}
              onClick={() => onClickDay?.(d.day)}
              className={`${item.hasTrailingSpace ? 'mb-[7pt]' : 'mb-[1pt]'} ${
                onClickDay && !forPrint ? 'cursor-pointer hover:bg-[#FAF7F0] rounded-[1px]' : ''
              } ${isHighlighted ? 'ring-1 ring-[#7A1F2B]/45 bg-[#7A1F2B]/[0.03]' : ''}`}
            >
              {!item.isContinuation && (
                <div className="booklet-day-header font-bold py-[1.2pt] pr-[4pt] flex items-start mt-[0.5pt]">
                  <span className="w-[15pt] text-right pr-[3pt] shrink-0 tabular-nums leading-[1.18]">
                    {d.day}
                  </span>
                  <span className="w-[37pt] pl-[4pt] pr-[4pt] shrink-0 leading-[1.18]">
                    {d.weekday}
                  </span>

                  <div className="flex-1 min-w-0 leading-[1.18]">
                    <div className="flex items-start justify-between gap-[6pt]">
                      <div className="min-w-0 flex-1">
                        <span
                          className={`underline decoration-[0.55pt] underline-offset-[1pt] ${
                            d.smallCaps ? 'small-caps' : ''
                          }`}
                        >
                          {d.title}
                        </span>
                        <span>{missal}</span>
                      </div>
                      {!wrapReadings && (
                        <span className="shrink-0 whitespace-nowrap text-right">
                          {readings}
                        </span>
                      )}
                    </div>

                    {wrapReadings && (
                      <div className="flex items-start justify-between gap-[6pt]">
                        {d.subtitle ? (
                          <>
                            <span
                              className={`underline decoration-[0.55pt] underline-offset-[1pt] ${
                                d.smallCaps ? 'small-caps' : ''
                              }`}
                            >
                              {d.subtitle}
                            </span>
                            <span className="shrink-0 whitespace-nowrap text-right pr-[2pt]">
                              {readings}
                            </span>
                          </>
                        ) : (
                          <span className="text-left">{readings}</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="pt-[1pt]">
                {(item.linesSlice || []).map((ln) => {
                  if (ln.isSection) {
                    return (
                      <div
                        key={ln.id}
                        className="font-bold small-caps pt-[3.5pt] pb-[0.5pt]"
                      >
                        {ln.label || ln.text}
                      </div>
                    );
                  }
                  return (
                    <div
                      key={ln.id}
                      className={`flex items-start leading-[1.18] ${ln.spaceBefore ? 'mt-[4.5pt]' : ''}`}
                    >
                      <span className="w-[52pt] text-right pr-[6pt] shrink-0 whitespace-nowrap">
                        {ln.label ? `${ln.label}:` : ''}
                      </span>
                      <span className="flex-1 min-w-0">
                        <FormattedSongText text={ln.text} italic={ln.italic} />
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        }

        if (item.kind === 'closing') {
          return (
            <div key={`cls-${idx}`} className="text-center mt-[12pt] text-[8.35pt]">
              {program.closingText}
            </div>
          );
        }

        return null;
      })}
    </div>
  );

  if (forPrint) {
    return <div className="print-booklet-page">{content}</div>;
  }

  return (
    <div
      className="booklet-page relative bg-white border border-[#DED8CC] overflow-hidden shrink-0"
      style={{
        width: `${dims.widthIn * 96 * scale}px`,
        height: `${dims.heightIn * 96 * scale}px`,
      }}
    >
      <div
        className="origin-top-left box-border"
        style={{
          width: `${dims.widthIn}in`,
          height: `${dims.heightIn}in`,
          padding: padCss,
          transform: `scale(${scale})`,
        }}
      >
        {content}
      </div>
      <div className="absolute bottom-1 right-2 font-sans text-[9px] text-[#ABA395] tabular-nums pointer-events-none select-none">
        {page.pageNumber}
      </div>
    </div>
  );
};
