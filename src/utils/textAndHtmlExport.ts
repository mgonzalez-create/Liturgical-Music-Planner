import { LiturgicalProgram, PrintOrientation } from '../types';
import {
  buildBookletImposition,
  formatMissalText,
  formatReadingsText,
  getBookletPageDimensionsIn,
  MONTHS_EN,
  paginateProgram,
  PaginatedBookletPage,
  shouldWrapReadings,
  splitTextWithBoldCodes,
} from './programUtils';

function escHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderBoldCodesHtml(text: string): string {
  return splitTextWithBoldCodes(text)
    .map((seg) => (seg.bold ? `<strong>${escHtml(seg.text)}</strong>` : escHtml(seg.text)))
    .join('');
}

export function generatePlainText(program: LiturgicalProgram, placeholder = '___'): string {
  const out: string[] = [];
  out.push(program.motto.toUpperCase());
  out.push(program.headerTitle.toUpperCase());
  out.push(`${MONTHS_EN[program.month].toUpperCase()} ${program.year}`);
  out.push('');
  out.push(program.popeIntentionLabel);
  if (program.popeIntention) out.push(program.popeIntention);
  out.push('');
  out.push('----------------------------------------');

  for (const d of program.days) {
    const missal = formatMissalText(d.missalPage, placeholder);
    const readings = formatReadingsText(d.readingsPage, placeholder);
    out.push(`${String(d.day).padStart(2, ' ')}  ${d.weekday}  ${d.title}${missal}    ${readings}`);
    if (d.subtitle) out.push(`          ${d.subtitle}`);
    for (const ln of d.lines) {
      if (ln.isSection) {
        out.push(`  [${ln.label || ln.text}]`);
      } else {
        const lbl = ln.label ? `${ln.label}:`.padStart(13, ' ') : ' '.repeat(13);
        out.push(`${lbl}  ${ln.text}`);
      }
    }
    out.push('');
  }

  out.push(program.closingText);
  return out.join('\n');
}

export function generateRichHtmlForCopy(program: LiturgicalProgram, placeholder = '___'): string {
  const rows: string[] = [];
  rows.push(
    `<div style="font-family:'Goudy Old Style',Georgia,serif;font-size:8.35pt;color:#000;max-width:3.75in;">`
  );
  rows.push(`<p style="text-align:center;font-size:7pt;margin:0 0 2pt;">${escHtml(program.motto)}</p>`);
  rows.push(
    `<p style="text-align:center;font-size:10.5pt;font-weight:bold;font-variant:small-caps;margin:0;">${escHtml(
      program.headerTitle
    )}</p>`
  );
  rows.push(
    `<p style="text-align:center;font-size:9.8pt;font-variant:small-caps;margin:0 0 6pt;">${escHtml(
      `${MONTHS_EN[program.month]} ${program.year}`
    )}</p>`
  );
  rows.push(`<p style="font-weight:bold;margin:0 0 1pt;">${escHtml(program.popeIntentionLabel)}</p>`);
  rows.push(`<p style="margin:0 0 7.5pt;">${escHtml(program.popeIntention)}</p>`);

  for (const d of program.days) {
    const missal = formatMissalText(d.missalPage, placeholder);
    const readings = formatReadingsText(d.readingsPage, placeholder);
    const wrapReadings = shouldWrapReadings(d, placeholder);
    const sc = d.smallCaps ? 'font-variant:small-caps;' : '';
    rows.push(
      `<table style="width:100%;border-collapse:collapse;background:#CCCCCC;font-weight:bold;margin-top:6pt;"><tr>` +
        `<td style="padding:1.2pt 3pt 1.2pt 0;width:15pt;text-align:right;vertical-align:top;">${d.day}</td>` +
        `<td style="padding:1.2pt 4pt;width:37pt;vertical-align:top;">${d.weekday}</td>` +
        `<td style="padding:1.2pt 4pt 1.2pt 0;vertical-align:top;">` +
        `<span style="text-decoration:underline;${sc}">${escHtml(d.title)}</span>${escHtml(missal)}` +
        (wrapReadings && d.subtitle ? `<br/><span style="text-decoration:underline;${sc}">${escHtml(d.subtitle)}</span>` : '') +
        (wrapReadings && !d.subtitle ? `<br/>${escHtml(readings)}` : '') +
        `</td>` +
        (!wrapReadings
          ? `<td style="padding:1.2pt 4pt 1.2pt 2pt;text-align:right;vertical-align:top;white-space:nowrap;">${escHtml(readings)}</td>`
          : d.subtitle
          ? `<td style="padding:1.2pt 4pt 1.2pt 2pt;text-align:right;vertical-align:bottom;white-space:nowrap;">${escHtml(readings)}</td>`
          : `<td style="width:0;"></td>`) +
        `</tr></table>`
    );
    rows.push(`<table style="width:100%;border-collapse:collapse;margin-bottom:5pt;">`);
    for (const ln of d.lines) {
      if (ln.isSection) {
        rows.push(
          `<tr><td colspan="2" style="font-weight:bold;font-variant:small-caps;padding-top:3.5pt;">${escHtml(
            ln.label || ln.text
          )}</td></tr>`
        );
      } else {
        rows.push(
          `<tr>` +
            `<td style="width:52pt;text-align:right;padding:0 6pt 0 0;vertical-align:top;white-space:nowrap;${ln.spaceBefore ? 'padding-top:4.5pt;' : ''}">${ln.label ? `${escHtml(ln.label)}:` : ''}</td>` +
            `<td style="vertical-align:top;${ln.italic ? 'font-style:italic;' : ''}${ln.spaceBefore ? 'padding-top:4.5pt;' : ''}">${renderBoldCodesHtml(
              ln.text
            )}</td>` +
            `</tr>`
        );
      }
    }
    rows.push(`</table>`);
  }
  rows.push(`<p style="text-align:center;margin-top:12pt;">${escHtml(program.closingText)}</p>`);
  rows.push(`</div>`);
  return rows.join('\n');
}

function renderBookletPageInnerHtml(
  page: PaginatedBookletPage,
  program: LiturgicalProgram,
  placeholder: string,
  orientation: PrintOrientation
): string {
  if (page.isBlankPadding) return '';
  const parts: string[] = [];

  for (const item of page.items) {
    if (item.kind === 'header') {
      parts.push(
        `<div style="margin-bottom:7.5pt;">` +
          `<div style="text-align:center;margin-bottom:5.5pt;">` +
          `<div style="font-size:7pt;margin-bottom:2pt;">${escHtml(program.motto)}</div>` +
          `<div style="font-size:10.5pt;font-weight:bold;font-variant:small-caps;line-height:1.06;letter-spacing:0.02em;">${escHtml(
            program.headerTitle
          )}</div>` +
          `<div style="font-size:9.8pt;font-variant:small-caps;line-height:1.12;letter-spacing:0.01em;">${escHtml(
            `${MONTHS_EN[program.month]} ${program.year}`
          )}</div>` +
          `</div>` +
          `<div style="font-size:8.35pt;line-height:1.2;">` +
          `<div style="font-weight:bold;margin-bottom:0.5pt;">${escHtml(program.popeIntentionLabel)}</div>` +
          `<div>${escHtml(program.popeIntention)}</div>` +
          `</div>` +
          `</div>`
      );
    } else if (item.kind === 'day' && item.day) {
      const d = item.day;
      if (!item.isContinuation) {
        const missal = formatMissalText(d.missalPage, placeholder);
        const readings = formatReadingsText(d.readingsPage, placeholder);
        const wrapReadings = shouldWrapReadings(d, placeholder, orientation);
        const sc = d.smallCaps ? 'font-variant:small-caps;' : '';
        parts.push(
          `<div style="background:#CCCCCC;font-weight:bold;padding:1.2pt 4pt 1.2pt 0;display:flex;align-items:flex-start;margin-top:0.5pt;-webkit-print-color-adjust:exact;print-color-adjust:exact;">` +
            `<span style="width:15pt;text-align:right;padding-right:3pt;flex-shrink:0;">${d.day}</span>` +
            `<span style="width:37pt;padding:0 4pt;flex-shrink:0;">${d.weekday}</span>` +
            `<div style="flex:1;min-width:0;line-height:1.18;">` +
              `<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:6pt;">` +
                `<div style="flex:1;min-width:0;"><span style="text-decoration:underline;${sc}">${escHtml(d.title)}</span>${escHtml(missal)}</div>` +
                (!wrapReadings ? `<span style="flex-shrink:0;white-space:nowrap;text-align:right;">${escHtml(readings)}</span>` : '') +
              `</div>` +
              (wrapReadings
                ? `<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:6pt;">` +
                  (d.subtitle
                    ? `<span style="text-decoration:underline;${sc}">${escHtml(d.subtitle)}</span><span style="flex-shrink:0;white-space:nowrap;text-align:right;">${escHtml(readings)}</span>`
                    : `<span>${escHtml(readings)}</span>`) +
                  `</div>`
                : '') +
            `</div>` +
          `</div>`
        );
      }
      const lines = item.linesSlice || [];
      parts.push(`<div style="padding-top:1pt;margin-bottom:${item.hasTrailingSpace ? '7.5pt' : '1pt'};">`);
      for (const ln of lines) {
        if (ln.isSection) {
          parts.push(
            `<div style="font-weight:bold;font-variant:small-caps;padding-top:3.5pt;">${escHtml(
              ln.label || ln.text
            )}</div>`
          );
        } else {
          parts.push(
            `<div style="display:flex;align-items:flex-start;line-height:1.18;${ln.spaceBefore ? 'margin-top:4.5pt;' : ''}">` +
              `<span style="width:52pt;text-align:right;padding-right:6pt;flex-shrink:0;white-space:nowrap;">${ln.label ? `${escHtml(ln.label)}:` : ''}</span>` +
              `<span style="flex:1;min-width:0;${ln.italic ? 'font-style:italic;' : ''}">${renderBoldCodesHtml(ln.text)}</span>` +
              `</div>`
          );
        }
      }
      parts.push(`</div>`);
    } else if (item.kind === 'closing') {
      parts.push(
        `<div style="text-align:center;margin-top:12pt;font-size:8.35pt;">${escHtml(program.closingText)}</div>`
      );
    }
  }

  return parts.join('');
}

/**
 * Genera un archivo HTML independiente listo para imprimir 2 programas por grupo de hojas Carta:
 * cada hoja lleva 2 columnas HORIZONTALES arriba (Programa 1: izq | der) y 2 columnas
 * HORIZONTALES abajo (Programa 2: izq | der), a doble cara, volteando por el borde largo.
 */
export function generateStandalonePrintableHtml(
  program: LiturgicalProgram,
  placeholder = '___',
  orientation: PrintOrientation = 'landscape'
): string {
  const dims = getBookletPageDimensionsIn(orientation);
  const pages = paginateProgram(program, orientation);
  const { sheets } = buildBookletImposition(pages);
  const isLand = orientation === 'landscape';
  const orientLabel = isLand ? 'Horizontal (11 × 8.5")' : 'Vertical (8.5 × 11")';
  const halfH = dims.heightIn;
  const sheetH = dims.sheetHeightIn - 0.02;
  const title = `${MONTHS_EN[program.month]} ${program.year} — Carta ${orientLabel}`;

  const sheetsHtml = sheets
    .map((sheet) => {
      const leftHtml = renderBookletPageInnerHtml(sheet.leftPage, program, placeholder, orientation);
      const rightHtml = renderBookletPageInnerHtml(sheet.rightPage, program, placeholder, orientation);
      const buildHalf = (cls: string) =>
        `<div class="half ${cls}">` +
        `<div class="fold-line"></div>` +
        `<div class="page">${leftHtml}</div>` +
        `<div class="page">${rightHtml}</div>` +
        `</div>`;

      return (
        `<div class="sheet-wrap">` +
        `<div class="sheet-label no-print">Hoja Carta ${sheet.sheetNumber} — ${sheet.side === 'front' ? 'Frente' : 'Reverso'} (${orientLabel}) · Arriba: Programa 1 · Abajo: Programa 2 · [p. ${sheet.leftPage.pageNumber} | p. ${sheet.rightPage.pageNumber}]</div>` +
        `<section class="sheet">` +
        buildHalf('half-top') +
        `<div class="cut-line"></div>` +
        buildHalf('half-bottom') +
        `</section>` +
        `</div>`
      );
    })
    .join('\n');

  const padCss = isLand ? '0.22in 0.25in 0.2in 0.25in' : '0.25in 0.25in 0.22in 0.25in';

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>${escHtml(title)}</title>
<style>
  @page { size: ${dims.sheetWidthIn}in ${dims.sheetHeightIn}in; margin: 0; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: #eae7e0;
    font-family: "Goudy Old Style", Georgia, "Times New Roman", serif;
    color: #000;
  }
  .toolbar {
    position: sticky; top: 0; z-index: 20;
    background: #1e1c1a; color: #fff; padding: 10px 18px;
    font-family: system-ui, sans-serif; font-size: 13px;
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
  }
  .toolbar button {
    background: #7a1f2b; color: #fff; border: 0; padding: 7px 14px;
    border-radius: 6px; font-weight: 600; cursor: pointer;
  }
  .sheet-wrap {
    width: ${dims.sheetWidthIn}in;
    margin: 18px auto;
  }
  .sheet-label {
    font-family: system-ui, sans-serif; font-size: 11px;
    color: #4a443c; margin-bottom: 6px; text-align: center;
  }
  .sheet {
    width: ${dims.sheetWidthIn}in; height: ${sheetH}in; background: #fff;
    position: relative; overflow: hidden;
    box-shadow: 0 6px 24px rgba(0,0,0,0.14);
    page-break-after: always; break-after: page;
  }
  .half {
    width: ${dims.sheetWidthIn}in; height: ${halfH - 0.01}in;
    display: flex; flex-direction: row; flex-wrap: nowrap;
    position: absolute; left: 0;
  }
  .half-top { top: 0; }
  .half-bottom { top: ${halfH}in; }
  .page {
    width: ${dims.widthIn}in; height: ${halfH - 0.01}in;
    padding: ${padCss};
    overflow: hidden; font-size: 8.2pt; line-height: 1.18;
    letter-spacing: -0.005em; flex-shrink: 0;
  }
  .cut-line {
    position: absolute; left: 0; right: 0; top: ${halfH}in;
    border-top: 0.75pt dashed #888; z-index: 10; pointer-events: none;
  }
  .fold-line {
    position: absolute; top: 0; bottom: 0; left: ${dims.widthIn}in;
    border-left: 0.5pt dotted #ccc; pointer-events: none; z-index: 5;
  }
  @media print {
    body { background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .no-print { display: none !important; }
    .sheet-wrap { margin: 0; }
    .sheet { margin: 0; box-shadow: none; }
    .sheet-wrap:last-child .sheet { page-break-after: auto; break-after: auto; }
  }
</style>
</head>
<body>
  <div class="toolbar no-print">
    <div><strong>${escHtml(title)}</strong> · Hoja Carta normal, doble cara, voltear por el <strong>borde largo</strong>, escala <strong>100%</strong> · Cortar por la línea punteada central (${halfH}").</div>
    <button onclick="window.print()">Imprimir</button>
  </div>
  ${sheetsHtml}
</body>
</html>`;
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
