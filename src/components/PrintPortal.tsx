import React, { useMemo } from 'react';
import { LiturgicalProgram, PrintOrientation } from '../types';
import { buildBookletImposition, paginateProgram } from '../utils/programUtils';
import { BookletPageView } from './BookletPageView';

interface PrintPortalProps {
  program: LiturgicalProgram;
  placeholder: string;
  orientation: PrintOrientation;
}

export const PrintPortal: React.FC<PrintPortalProps> = ({
  program,
  placeholder,
  orientation,
}) => {
  const { sheets } = useMemo(() => {
    const pages = paginateProgram(program, orientation);
    return buildBookletImposition(pages);
  }, [program, orientation]);

  const pageSizeCss =
    orientation === 'landscape'
      ? '@page { size: 11in 8.5in; margin: 0; }'
      : '@page { size: 8.5in 11in; margin: 0; }';

  const sheetClass =
    orientation === 'landscape'
      ? 'print-sheet print-sheet-landscape'
      : 'print-sheet print-sheet-portrait';

  return (
    <div className="print-only">
      <style>{`@media print { ${pageSizeCss} }`}</style>
      {sheets.map((sheet, idx) => (
        <section key={`${sheet.sheetNumber}-${sheet.side}-${idx}`} className={sheetClass}>
          <div className="print-half print-half-top">
            <div className="print-fold-line" />
            <BookletPageView
              page={sheet.leftPage}
              program={program}
              placeholder={placeholder}
              orientation={orientation}
              forPrint
            />
            <BookletPageView
              page={sheet.rightPage}
              program={program}
              placeholder={placeholder}
              orientation={orientation}
              forPrint
            />
          </div>

          <div className="print-cut-line" />

          <div className="print-half print-half-bottom">
            <div className="print-fold-line" />
            <BookletPageView
              page={sheet.leftPage}
              program={program}
              placeholder={placeholder}
              orientation={orientation}
              forPrint
            />
            <BookletPageView
              page={sheet.rightPage}
              program={program}
              placeholder={placeholder}
              orientation={orientation}
              forPrint
            />
          </div>
        </section>
      ))}
    </div>
  );
};
