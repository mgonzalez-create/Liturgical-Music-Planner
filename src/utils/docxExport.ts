import JSZip from 'jszip';
import { LiturgicalProgram, PrintOrientation, ProgramDay, ProgramLine } from '../types';
import {
  buildBookletImposition,
  formatMissalText,
  formatReadingsText,
  getWeekdayName,
  makeId,
  MONTHS_EN,
  paginateProgram,
  PaginatedBookletPage,
  shouldWrapReadings,
  splitTextWithBoldCodes,
} from './programUtils';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildTextRunsXml(
  text: string,
  options: {
    sizeHalfPt?: number;
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
    smallCaps?: boolean;
    autoBoldCodes?: boolean;
  } = {}
): string {
  const sz = options.sizeHalfPt ?? 17; // 8.5pt = 17 half-points
  const baseRpr = (isBold: boolean) => {
    let rpr = `<w:rFonts w:ascii="Goudy Old Style" w:hAnsi="Goudy Old Style" w:cs="Goudy Old Style"/>`;
    if (isBold) rpr += `<w:b/><w:bCs/>`;
    if (options.italic) rpr += `<w:i/><w:iCs/>`;
    if (options.smallCaps) rpr += `<w:smallCaps/>`;
    if (options.underline) rpr += `<w:u w:val="single"/>`;
    rpr += `<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>`;
    return `<w:rPr>${rpr}</w:rPr>`;
  };

  if (options.autoBoldCodes) {
    const segs = splitTextWithBoldCodes(text);
    return segs
      .map(
        (seg) =>
          `<w:r>${baseRpr(Boolean(options.bold || seg.bold))}<w:t xml:space="preserve">${escapeXml(seg.text)}</w:t></w:r>`
      )
      .join('');
  }

  return `<w:r>${baseRpr(Boolean(options.bold))}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`;
}

export type DocxExportMode = 'bookFold' | 'imposed2Up' | 'singlePage';

export interface DocxExportOptions {
  mode: DocxExportMode;
  orientation?: PrintOrientation;
  blankPlaceholder?: string;
}

/**
 * Construye los párrafos OOXML para el encabezado principal de un programa.
 */
function buildHeaderParagraphsXml(program: LiturgicalProgram): string[] {
  const out: string[] = [];
  out.push(
    `<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="40" w:line="200" w:lineRule="auto"/></w:pPr>` +
      buildTextRunsXml(program.motto || 'Thy Kingdom Come!', { sizeHalfPt: 14 }) +
      `</w:p>`
  );
  out.push(
    `<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="20" w:after="0" w:line="225" w:lineRule="auto"/></w:pPr>` +
      buildTextRunsXml(program.headerTitle || 'Liturgical Calendar', {
        sizeHalfPt: 21,
        bold: true,
        smallCaps: true,
      }) +
      `</w:p>`
  );
  out.push(
    `<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="105" w:line="220" w:lineRule="auto"/></w:pPr>` +
      buildTextRunsXml(`${MONTHS_EN[program.month]} ${program.year}`, {
        sizeHalfPt: 20,
        smallCaps: true,
      }) +
      `</w:p>`
  );
  out.push(
    `<w:p><w:pPr><w:spacing w:before="0" w:after="15" w:line="205" w:lineRule="auto"/></w:pPr>` +
      buildTextRunsXml(program.popeIntentionLabel || 'Prayer Intention of Pope Leo:', {
        sizeHalfPt: 17,
        bold: true,
      }) +
      `</w:p>`
  );
  out.push(
    `<w:p><w:pPr><w:spacing w:before="0" w:after="115" w:line="205" w:lineRule="auto"/></w:pPr>` +
      buildTextRunsXml(program.popeIntention || ' ', { sizeHalfPt: 17 }) +
      `</w:p>`
  );
  return out;
}

/**
 * Construye los párrafos OOXML para un día (cabecera gris CCCCCC + líneas alineadas).
 * Eje exacto: tab 300 (día der) / tab 380 (semana izq) / tab 1040 (título y cantos izq) / tab 900 (etiqueta der).
 */
function buildDayParagraphsXml(
  day: ProgramDay,
  linesSlice: ProgramLine[],
  placeholder: string,
  options: { isContinuation?: boolean; hasTrailingSpace?: boolean; orientation?: PrintOrientation } = {}
): string[] {
  const out: string[] = [];
  const orientation = options.orientation ?? 'portrait';
  const tabHeaderRight = orientation === 'landscape' ? 7100 : 5260;
  const labelRightTab = 900;   // 0.625 in
  const contentLeftTab = 1040; // 0.722 in (≈52pt)

  if (!options.isContinuation) {
    const missalStr = formatMissalText(day.missalPage, placeholder);
    const readingsStr = formatReadingsText(day.readingsPage, placeholder);
    const putReadingsOnNextLine = shouldWrapReadings(day, placeholder, orientation);

    const pPrDay =
      `<w:pPr>` +
      `<w:keepNext/>` +
      `<w:shd w:val="clear" w:color="auto" w:fill="CCCCCC"/>` +
      `<w:tabs>` +
      `<w:tab w:val="right" w:pos="300"/>` +
      `<w:tab w:val="left" w:pos="380"/>` +
      `<w:tab w:val="left" w:pos="${contentLeftTab}"/>` +
      `<w:tab w:val="right" w:pos="${tabHeaderRight}"/>` +
      `</w:tabs>` +
      `<w:ind w:left="${contentLeftTab}" w:hanging="${contentLeftTab}"/>` +
      `<w:spacing w:before="20" w:after="${putReadingsOnNextLine ? 0 : 20}" w:line="208" w:lineRule="auto"/>` +
      `</w:pPr>`;

    let headerRuns =
      `<w:r><w:tab/></w:r>` +
      buildTextRunsXml(String(day.day), { bold: true }) +
      `<w:r><w:tab/></w:r>` +
      buildTextRunsXml(day.weekday, { bold: true }) +
      `<w:r><w:tab/></w:r>` +
      buildTextRunsXml(day.title, {
        bold: true,
        underline: true,
        smallCaps: day.smallCaps,
      }) +
      buildTextRunsXml(missalStr, { bold: true });

    if (!putReadingsOnNextLine) {
      headerRuns += `<w:r><w:tab/></w:r>` + buildTextRunsXml(readingsStr, { bold: true });
    }

    out.push(`<w:p>${pPrDay}${headerRuns}</w:p>`);

    if (putReadingsOnNextLine) {
      const pPrSub =
        `<w:pPr>` +
        `<w:keepNext/>` +
        `<w:shd w:val="clear" w:color="auto" w:fill="CCCCCC"/>` +
        `<w:tabs>` +
        `<w:tab w:val="left" w:pos="${contentLeftTab}"/>` +
        `<w:tab w:val="right" w:pos="${tabHeaderRight}"/>` +
        `</w:tabs>` +
        `<w:spacing w:before="0" w:after="20" w:line="208" w:lineRule="auto"/>` +
        `</w:pPr>`;

      const subRuns =
        `<w:r><w:tab/></w:r>` +
        (day.subtitle
          ? buildTextRunsXml(day.subtitle, { bold: true, underline: true, smallCaps: day.smallCaps }) +
            `<w:r><w:tab/></w:r>` +
            buildTextRunsXml(readingsStr, { bold: true })
          : buildTextRunsXml(readingsStr, { bold: true }));

      out.push(`<w:p>${pPrSub}${subRuns}</w:p>`);
    }
  }

  for (const ln of linesSlice) {
    const beforeTwips = ln.spaceBefore ? 80 : 0;
    const pPrLine =
      `<w:pPr>` +
      `<w:tabs>` +
      `<w:tab w:val="right" w:pos="${labelRightTab}"/>` +
      `<w:tab w:val="left" w:pos="${contentLeftTab}"/>` +
      `</w:tabs>` +
      `<w:ind w:left="${contentLeftTab}" w:hanging="${contentLeftTab}"/>` +
      `<w:spacing w:before="${beforeTwips}" w:after="0" w:line="204" w:lineRule="auto"/>` +
      `</w:pPr>`;

    let lineRuns = '';
    if (ln.isSection) {
      lineRuns = buildTextRunsXml(ln.label || ln.text, { bold: true, smallCaps: true });
    } else {
      const lblText = ln.label ? `${ln.label}:` : '';
      lineRuns =
        `<w:r><w:tab/></w:r>` +
        buildTextRunsXml(lblText) +
        `<w:r><w:tab/></w:r>` +
        buildTextRunsXml(ln.text || '', {
          italic: Boolean(ln.italic),
          autoBoldCodes: true,
        });
    }
    out.push(`<w:p>${pPrLine}${lineRuns}</w:p>`);
  }

  if (options.hasTrailingSpace !== false) {
    out.push(
      `<w:p><w:pPr><w:spacing w:before="0" w:after="45" w:line="120" w:lineRule="auto"/></w:pPr></w:p>`
    );
  }

  return out;
}

function buildClosingParagraphXml(program: LiturgicalProgram): string {
  return (
    `<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="140" w:after="0" w:line="220" w:lineRule="auto"/></w:pPr>` +
    buildTextRunsXml(program.closingText || 'Through the Kingdom of Christ to the Glory of God', {
      sizeHalfPt: 17,
    }) +
    `</w:p>`
  );
}

function buildCellInnerXml(
  page: PaginatedBookletPage,
  program: LiturgicalProgram,
  placeholder: string,
  orientation: PrintOrientation
): string {
  if (page.isBlankPadding) {
    return `<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p>`;
  }
  const paras: string[] = [];
  for (const item of page.items) {
    if (item.kind === 'header') {
      paras.push(...buildHeaderParagraphsXml(program));
    } else if (item.kind === 'day' && item.day) {
      paras.push(
        ...buildDayParagraphsXml(item.day, item.linesSlice || [], placeholder, {
          isContinuation: item.isContinuation,
          hasTrailingSpace: item.hasTrailingSpace,
          orientation,
        })
      );
    } else if (item.kind === 'closing') {
      paras.push(buildClosingParagraphXml(program));
    }
  }
  return paras.length > 0 ? paras.join('') : `<w:p/>`;
}

/**
 * Construye el cuerpo OOXML pre-impuesto en Carta vertical (12240 × 15840 twips):
 * - Cada hoja física es una tabla de 2 columnas HORIZONTALES (6120 | 6120 twips = 4.25" | 4.25")
 * - Fila 1 (alto exacto 7920 twips = 5.5"): Programa 1 (mitad horizontal superior)
 * - Borde horizontal punteado central (corte)
 * - Fila 2 (alto exacto 7920 twips = 5.5"): Programa 2 (mitad horizontal inferior)
 */
function buildImposed2UpBodyXml(
  program: LiturgicalProgram,
  placeholder: string,
  orientation: PrintOrientation
): string {
  const pages = paginateProgram(program, orientation);
  const { sheets } = buildBookletImposition(pages);
  // Carta horizontal (11×8.5" = 15840×12240 twips) o vertical (8.5×11" = 12240×15840 twips)
  // Margen seguro de 0.125" (180 twips) en los 4 bordes + holgura de ~280 twips para párrafo obligatorio posterior a la tabla.
  const isLandscape = orientation === 'landscape';
  const colW = isLandscape ? 7740 : 5940; // (15840-360)/2 = 7740 | (12240-360)/2 = 5940
  const rowH = isLandscape ? 5800 : 7600; // 2*5800+360=11960 < 12240 | 2*7600+360=15560 < 15840
  const tableW = colW * 2;
  const cellPad = `<w:tcMar><w:top w:w="160" w:type="dxa"/><w:left w:w="180" w:type="dxa"/><w:bottom w:w="120" w:type="dxa"/><w:right w:w="180" w:type="dxa"/></w:tcMar>`;

  const tablesXml: string[] = [];

  for (let i = 0; i < sheets.length; i++) {
    const sheet = sheets[i];
    const leftXml = buildCellInnerXml(sheet.leftPage, program, placeholder, orientation);
    const rightXml = buildCellInnerXml(sheet.rightPage, program, placeholder, orientation);

    const buildRow = (isTopRow: boolean) => {
      const topBorder = `<w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>`;
      const bottomBorder = isTopRow
        ? `<w:bottom w:val="dashed" w:sz="6" w:space="0" w:color="777777"/>`
        : `<w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>`;
      const leftCellBorders =
        `<w:tcBorders>${topBorder}<w:left w:val="none"/>${bottomBorder}<w:right w:val="dotted" w:sz="4" w:space="0" w:color="BBBBBB"/></w:tcBorders>`;
      const rightCellBorders =
        `<w:tcBorders>${topBorder}<w:left w:val="dotted" w:sz="4" w:space="0" w:color="BBBBBB"/>${bottomBorder}<w:right w:val="none"/></w:tcBorders>`;

      return (
        `<w:tr>` +
        `<w:trPr><w:trHeight w:val="${rowH}" w:hRule="exact"/><w:cantSplit/></w:trPr>` +
        `<w:tc><w:tcPr><w:tcW w:w="${colW}" w:type="dxa"/>${leftCellBorders}${cellPad}<w:vAlign w:val="top"/></w:tcPr>${leftXml}</w:tc>` +
        `<w:tc><w:tcPr><w:tcW w:w="${colW}" w:type="dxa"/>${rightCellBorders}${cellPad}<w:vAlign w:val="top"/></w:tcPr>${rightXml}</w:tc>` +
        `</w:tr>`
      );
    };

    const tableXml =
      `<w:tbl>` +
      `<w:tblPr>` +
      `<w:tblW w:w="${tableW}" w:type="dxa"/>` +
      `<w:tblLayout w:type="fixed"/>` +
      `<w:tblBorders>` +
      `<w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/>` +
      `<w:insideH w:val="dashed" w:sz="6" w:space="0" w:color="777777"/>` +
      `<w:insideV w:val="dotted" w:sz="4" w:space="0" w:color="BBBBBB"/>` +
      `</w:tblBorders>` +
      `<w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar>` +
      `</w:tblPr>` +
      `<w:tblGrid><w:gridCol w:w="${colW}"/><w:gridCol w:w="${colW}"/></w:tblGrid>` +
      buildRow(true) +
      buildRow(false) +
      `</w:tbl>`;

    tablesXml.push(tableXml);

    if (i < sheets.length - 1) {
      tablesXml.push(`<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr><w:r><w:br w:type="page"/></w:r></w:p>`);
    } else {
      tablesXml.push(`<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>`);
    }
  }

  return tablesXml.join('');
}

export async function generateDocxBlob(
  program: LiturgicalProgram,
  options: DocxExportOptions = { mode: 'bookFold' }
): Promise<Blob> {
  const placeholder = options.blankPlaceholder ?? '___';
  const orientation: PrintOrientation = options.orientation ?? 'landscape';

  let bodyInnerXml = '';
  let sectPrXml = '';
  let settingsExtra = '';

  if (options.mode === 'imposed2Up') {
    bodyInnerXml = buildImposed2UpBodyXml(program, placeholder, orientation);
    const pgSz =
      orientation === 'landscape'
        ? `<w:pgSz w:w="15840" w:h="12240" w:orient="landscape"/>`
        : `<w:pgSz w:w="12240" w:h="15840" w:orient="portrait"/>`;
    sectPrXml =
      `<w:sectPr>${pgSz}` +
      `<w:pgMar w:top="180" w:right="180" w:bottom="180" w:left="180" w:header="0" w:footer="0" w:gutter="0"/>` +
      `</w:sectPr>`;
  } else {
    const paragraphs: string[] = [];
    paragraphs.push(...buildHeaderParagraphsXml(program));
    for (const day of program.days) {
      paragraphs.push(
        ...buildDayParagraphsXml(day, day.lines, placeholder, { orientation })
      );
    }
    paragraphs.push(buildClosingParagraphXml(program));
    bodyInnerXml = paragraphs.join('');

    const isBookFold = options.mode === 'bookFold';
    const pgSzXml = isBookFold
      ? `<w:pgSz w:w="12240" w:h="7920" w:orient="landscape"/>`
      : orientation === 'landscape'
      ? `<w:pgSz w:w="7920" w:h="6120" w:orient="landscape"/>`
      : `<w:pgSz w:w="6120" w:h="7920" w:orient="portrait"/>`;

    sectPrXml =
      `<w:sectPr>` +
      pgSzXml +
      `<w:pgMar w:top="346" w:right="360" w:bottom="316" w:left="360" w:header="180" w:footer="180" w:gutter="0"/>` +
      `</w:sectPr>`;

    if (isBookFold) {
      settingsExtra = `<w:bookFoldPrinting/><w:mirrorMargins/><w:bookFoldPrintingSheets w:val="0"/>`;
    }
  }

  const settingsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
    settingsExtra +
    `<w:defaultTabStop w:val="360"/>` +
    `<w:autoHyphenation w:val="0"/>` +
    `</w:settings>`;

  const documentXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
    `<w:body>${bodyInnerXml}${sectPrXml}</w:body>` +
    `</w:document>`;

  const stylesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
    `<w:docDefaults><w:rPrDefault><w:rPr>` +
    `<w:rFonts w:ascii="Goudy Old Style" w:hAnsi="Goudy Old Style" w:cs="Goudy Old Style"/>` +
    `<w:sz w:val="17"/><w:szCs w:val="17"/>` +
    `</w:rPr></w:rPrDefault></w:docDefaults>` +
    `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>` +
    `</w:styles>`;

  const contentTypesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
    `<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>` +
    `<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>` +
    `</Types>`;

  const relsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>` +
    `</Relationships>`;

  const docRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>` +
    `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    `</Relationships>`;

  const zip = new JSZip();
  zip.file('[Content_Types].xml', contentTypesXml);
  zip.file('_rels/.rels', relsXml);
  zip.file('word/document.xml', documentXml);
  zip.file('word/settings.xml', settingsXml);
  zip.file('word/styles.xml', stylesXml);
  zip.file('word/_rels/document.xml.rels', docRelsXml);

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

/**
 * Lee un archivo .docx con el formato del modelo (November_2026) y lo convierte
 * en un LiturgicalProgram editable.
 */
export async function parseDocxFile(file: File): Promise<LiturgicalProgram> {
  const buf = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buf);
  const docEntry = zip.file('word/document.xml');
  if (!docEntry) {
    throw new Error('El archivo .docx no contiene word/document.xml.');
  }

  const xmlText = await docEntry.async('string');
  const parser = new DOMParser();
  const xml = parser.parseFromString(xmlText, 'application/xml');
  const ns = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const pNodes = Array.from(xml.getElementsByTagNameNS(ns, 'p'));

  let motto = 'Thy Kingdom Come!';
  let headerTitle = 'Liturgical Calendar';
  let month = new Date().getMonth();
  let year = new Date().getFullYear();
  let popeIntentionLabel = 'Prayer Intention of Pope Leo:';
  let popeIntention = '';
  let closingText = 'Through the Kingdom of Christ to the Glory of God';

  const days: ProgramDay[] = [];
  let currentDay: ProgramDay | null = null;
  let expectingIntention = false;

  const getParagraphText = (p: Element): string => {
    let out = '';
    const walk = (node: Node) => {
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const el = node as Element;
      if (el.localName === 'tab') {
        out += '\t';
        return;
      }
      if (el.localName === 't') {
        out += el.textContent || '';
        return;
      }
      for (const child of Array.from(el.childNodes)) walk(child);
    };
    walk(p);
    return out;
  };

  const isGrayHeader = (p: Element): boolean => {
    const shd = p.getElementsByTagNameNS(ns, 'shd')[0];
    if (!shd) return false;
    const fill = (shd.getAttribute('w:fill') || shd.getAttribute('fill') || '').toUpperCase();
    return fill === 'CCCCCC' || fill === 'D9D9D9' || fill === 'BFBFBF' || fill === 'C0C0C0';
  };

  const hasSmallCaps = (p: Element): boolean => {
    return p.getElementsByTagNameNS(ns, 'smallCaps').length > 0;
  };

  const hasItalic = (p: Element): boolean => {
    return p.getElementsByTagNameNS(ns, 'i').length > 0;
  };

  for (const p of pNodes) {
    const raw = getParagraphText(p);
    const trimmed = raw.replace(/\t+/g, ' ').trim();
    if (!trimmed) continue;

    if (/through the kingdom of christ/i.test(trimmed)) {
      closingText = trimmed;
      continue;
    }

    if (!currentDay && days.length === 0) {
      if (/thy kingdom come/i.test(trimmed)) {
        motto = trimmed;
        continue;
      }
      if (/liturgical calendar/i.test(trimmed)) {
        headerTitle = trimmed;
        continue;
      }
      const myMatch = trimmed.match(
        /^(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})$/i
      );
      if (myMatch) {
        const idx = MONTHS_EN.findIndex((m) => m.toLowerCase() === myMatch[1].toLowerCase());
        if (idx >= 0) month = idx;
        year = parseInt(myMatch[2], 10);
        continue;
      }
      if (/prayer intention/i.test(trimmed)) {
        popeIntentionLabel = trimmed;
        expectingIntention = true;
        continue;
      }
      if (expectingIntention && !isGrayHeader(p)) {
        popeIntention = popeIntention ? `${popeIntention} ${trimmed}` : trimmed;
        continue;
      }
    }

    const dayStartMatch = trimmed.match(/^(\d{1,2})\s+(SUN|MON|TUE|WED|THU|FRI|SAT)\s+(.+)$/i);
    if (dayStartMatch && (isGrayHeader(p) || parseInt(dayStartMatch[1], 10) <= 31)) {
      expectingIntention = false;
      const dayNum = parseInt(dayStartMatch[1], 10);
      const weekday = dayStartMatch[2].toUpperCase();
      let rest = dayStartMatch[3].trim();

      let readingsPage = '';
      const readingsMatch = rest.match(/\s*(Proper Readings|Readings\s*,?\s*p\.?\s*[A-Za-z0-9_.\- ]*)$/i);
      if (readingsMatch) {
        readingsPage = readingsMatch[1].replace(/^Readings\s*,?\s*p\.?\s*/i, '').trim();
        rest = rest.slice(0, rest.length - readingsMatch[0].length).trim();
      }

      let missalPage = '';
      const missalMatch = rest.match(/,?\s*(?:\((Not in Missal)\)|p\.?\s*([A-Za-z0-9_]+))$/i);
      if (missalMatch) {
        missalPage = (missalMatch[1] || missalMatch[2] || '').replace(/_+/g, '').trim();
        rest = rest.slice(0, rest.length - missalMatch[0].length).trim();
      }

      const sc = hasSmallCaps(p);
      currentDay = {
        id: makeId('day'),
        day: dayNum,
        weekday: getWeekdayName(year, month, dayNum) || weekday,
        title: rest,
        rank: sc ? 'S' : '',
        smallCaps: sc,
        missalPage,
        readingsPage,
        lines: [],
      };
      days.push(currentDay);
      continue;
    }

    if (currentDay && isGrayHeader(p)) {
      const readMatch = trimmed.match(/(Proper Readings|Readings\s*,?\s*p\.?\s*[^\t]+)$/i);
      if (readMatch) {
        currentDay.readingsPage = readMatch[1].replace(/^Readings\s*,?\s*p\.?\s*/i, '').trim();
        const before = trimmed.slice(0, trimmed.length - readMatch[0].length).trim();
        if (before) currentDay.subtitle = before;
      } else {
        currentDay.subtitle = trimmed;
      }
      continue;
    }

    if (currentDay) {
      const parts = raw.split('\t').map((s) => s.trim()).filter((s, idx, arr) => {
        return s.length > 0 || (idx === 0 && arr.length > 1);
      });

      let label = '';
      let text = '';

      if (parts.length >= 2) {
        const maybeLabel = parts[0];
        if (maybeLabel.endsWith(':')) {
          label = maybeLabel.slice(0, -1).trim();
          text = parts.slice(1).join(' ').trim();
        } else {
          text = parts.join(' ').trim();
        }
      } else {
        const colonMatch = trimmed.match(/^([A-Za-z.\s]{2,18}):\s*(.*)$/);
        if (colonMatch) {
          label = colonMatch[1].trim();
          text = colonMatch[2].trim();
        } else {
          text = trimmed;
        }
      }

      const ln: ProgramLine = {
        id: makeId('ln'),
        label,
        text,
        italic: hasItalic(p),
      };
      currentDay.lines.push(ln);
    }
  }

  if (days.length === 0) {
    throw new Error('No se encontraron días válidos en el archivo .docx.');
  }

  return {
    id: makeId('prog'),
    name: file.name.replace(/\.docx$/i, ''),
    month,
    year,
    motto,
    headerTitle,
    popeIntentionLabel,
    popeIntention,
    closingText,
    days,
    updatedAt: new Date().toISOString(),
    source: `docx:${file.name}`,
  };
}
