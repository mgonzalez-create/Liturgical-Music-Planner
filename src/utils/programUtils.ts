import {
  AppSettings,
  CalendarDatabase,
  LiturgicalProgram,
  PrintOrientation,
  ProgramDay,
  ProgramLine,
  RepeatConflict,
} from '../types';

export const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const MONTHS_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

export const WEEKDAYS_EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export const COMMON_LABELS = [
  'Entrance',
  'Psalm',
  'Offertory',
  'Comm',
  'Comm. also',
  'Recess',
  'Music',
  'Exposition',
  'Midday Hymn',
  'Sol. Rosary',
  'Rosary',
  'Intention',
  'Benediction',
  'Compline',
  'Marian Hymn',
  'Litany',
  'Novena',
  'Vespers',
  'OR',
];

let uidCounter = 1;
export function makeId(prefix = 'id'): string {
  uidCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${uidCounter.toString(36)}`;
}

export function getWeekdayName(year: number, month0: number, day: number): string {
  const d = new Date(year, month0, day);
  return WEEKDAYS_EN[d.getDay()];
}

export function getDaysInMonth(year: number, month0: number): number {
  return new Date(year, month0 + 1, 0).getDate();
}

export function getMonthKey(year: number, month0: number): string {
  return `${year}-${String(month0 + 1).padStart(2, '0')}`;
}

export function isValidCalendarDay(year: number, month0: number, day: number): boolean {
  return day >= 1 && day <= getDaysInMonth(year, month0);
}

/**
 * Busca el código de cantoral (ej. E 162, G 361, A 10).
 * Devuelve todos los códigos encontrados sin incluir referencias de versos.
 */
const HYMN_CODE_REGEX = /\b([EGA])\s+(\d{1,3}[a-z]?)\b/g;

export function extractHymnCodes(text: string): string[] {
  if (!text) return [];
  const matches: string[] = [];
  const seen = new Set<string>();
  let m: RegExpExecArray | null;
  HYMN_CODE_REGEX.lastIndex = 0;
  while ((m = HYMN_CODE_REGEX.exec(text)) !== null) {
    // Skip ranges like "G 551-559"
    const after = text.slice(m.index + m[0].length);
    if (after.startsWith('-') || after.startsWith('–') || after.startsWith('ff')) continue;
    const code = `${m[1]} ${m[2]}`;
    if (!seen.has(code)) {
      seen.add(code);
      matches.push(code);
    }
  }
  return matches;
}

/**
 * Divide un texto en segmentos para poner en negrita los códigos del cantoral (E 162, G 361, A 10).
 */
export interface TextSegment {
  text: string;
  bold: boolean;
}

export function splitTextWithBoldCodes(text: string): TextSegment[] {
  if (!text) return [];
  const regex = /(\b[EGA]\s+\d{1,3}(?:[-–]\d{1,3}|ff|[a-z])?(?:\s*\((?:vv?\.|verses|only v\.)[^)]*\))?)/g;
  const parts: TextSegment[] = [];
  let lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > lastIndex) {
      parts.push({ text: text.slice(lastIndex, m.index), bold: false });
    }
    parts.push({ text: m[0], bold: true });
    lastIndex = m.index + m[0].length;
  }
  if (lastIndex < text.length) {
    parts.push({ text: text.slice(lastIndex), bold: false });
  }
  return parts;
}

/**
 * Convierte una nota del calendario en una línea de programa SOLO si contiene
 * una indicación litúrgica real (sin inventar títulos de canciones).
 */
function noteToProgramLine(note: string): ProgramLine | null {
  const n = note.trim();
  if (!n) return null;

  const lower = n.toLowerCase();

  // Direct Midday Hymn
  const middayMatch = n.match(/^Midday\s+Hymn:\s*(.+)$/i);
  if (middayMatch) {
    return { id: makeId('ln'), label: 'Midday Hymn', text: middayMatch[1].trim(), spaceBefore: true };
  }

  // Compline
  const complineMatch = n.match(/^Compline(?:\s+till\s+[^:]+)?:\s*(.+)$/i);
  if (complineMatch) {
    return { id: makeId('ln'), label: 'Compline', text: complineMatch[1].trim(), italic: true };
  }

  // Intention
  const intMatch = n.match(/^(?:LC\s+)?Intention:\s*(.+)$/i);
  if (intMatch) {
    return { id: makeId('ln'), label: 'Intention', text: intMatch[1].trim(), italic: true };
  }

  // Legionary Anthem
  if (lower.includes('legionary anthem') || lower.includes('anthem e 369')) {
    return { id: makeId('ln'), label: '', text: 'Legionary Anthem E 369' };
  }

  // Legionary Consecration
  if (lower.includes('legionary consecration')) {
    return { id: makeId('ln'), label: '', text: 'Legionary Consecration', italic: true };
  }

  // Litany
  if (lower.includes('litany of')) {
    return { id: makeId('ln'), label: 'Litany', text: n.replace(/^Litany\s+of\s+/i, 'of ') };
  }

  // Novena
  if (lower.startsWith('begin the novena') || lower.startsWith('discretionary: begin the novena') || lower.startsWith('pray the novena')) {
    return { id: makeId('ln'), label: 'Novena', text: n };
  }

  // Te Deum
  if (lower.includes('te deum')) {
    return { id: makeId('ln'), label: '', text: 'Sung Te Deum', italic: true };
  }

  // Rosary
  if (lower.includes('rosary')) {
    return { id: makeId('ln'), label: 'Rosary', text: n.replace(/^(?:Community\s+)?Rosary[,:\s]*/i, '').trim() || n };
  }

  // Solemn First Vespers / Vespers
  if (lower.includes('vespers')) {
    return { id: makeId('ln'), label: 'Vespers', text: n };
  }

  // Devotional Renewal of Vows
  if (lower.includes('renewal of vows')) {
    return { id: makeId('ln'), label: 'Note', text: n, italic: true };
  }

  // Sequence
  if (lower.includes('sequence is sung')) {
    return { id: makeId('ln'), label: '', text: 'Sequence is sung.', italic: true };
  }

  // Plenary indulgence / World day of prayer / Founding / Offertory daily Rorate Caeli
  if (
    lower.includes('plenary indulgence') ||
    lower.includes('rorate caeli') ||
    lower.includes('veni sancte spiritus verses') ||
    lower.includes('marian recessional') ||
    lower.includes('adoration of the christ child') ||
    lower.includes('christ child removed') ||
    lower.includes('marian hymn') ||
    lower.includes('world day of prayer') ||
    lower.includes('territorial director day') ||
    lower.includes('general director day') ||
    lower.includes('superiors day') ||
    lower.includes('founding of')
  ) {
    return { id: makeId('ln'), label: '', text: n, italic: true };
  }

  return null;
}

/**
 * Genera un programa mensual nuevo a partir del calendario cargado,
 * respetando exactamente las reglas de estructura del usuario.
 */
export function generateProgramFromCalendar(
  month0: number,
  year: number,
  calendarDb: CalendarDatabase,
  settings: AppSettings,
  options?: {
    popeIntention?: string;
    name?: string;
  }
): LiturgicalProgram {
  const key = getMonthKey(year, month0);
  // Fallback: si no hay ese año exacto, buscar el mismo mes en otro año del calendario
  let entries = calendarDb[key];
  let source = key;
  if (!entries || entries.length === 0) {
    const suffix = `-${String(month0 + 1).padStart(2, '0')}`;
    const fallbackKey = Object.keys(calendarDb).find((k) => k.endsWith(suffix));
    if (fallbackKey) {
      entries = calendarDb[fallbackKey];
      source = `${fallbackKey} (recalculado a ${year})`;
    }
  }

  const daysInMonth = getDaysInMonth(year, month0);
  const days: ProgramDay[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const weekday = getWeekdayName(year, month0, d);
    const entry = entries?.find((e) => e.day === d);
    const rank = entry?.rank || '';
    const isMajor = weekday === 'SUN' || rank === 'S' || rank === 'F';
    const isTuesday = weekday === 'TUE';
    const isSaturday = weekday === 'SAT';

    const title = entry?.title || (weekday === 'SUN' ? `Sunday` : `Weekday`);
    const notes = entry?.notes || [];

    const lines: ProgramLine[] = [];

    // Extra notes that belong BEFORE Entrance (like Intention)
    const preLines: ProgramLine[] = [];
    const postLines: ProgramLine[] = [];
    let hasMiddayAveMaris = false;

    for (const rawNote of notes) {
      if (/ave maris stella/i.test(rawNote)) hasMiddayAveMaris = true;
      const converted = noteToProgramLine(rawNote);
      if (!converted) continue;
      if (converted.label === 'Intention') {
        preLines.push(converted);
      } else {
        postLines.push(converted);
      }
    }

    if (isMajor) {
      lines.push({ id: makeId('ln'), label: '', text: 'Mass / Creed: ' });
      lines.push(...preLines);
      lines.push({ id: makeId('ln'), label: 'Entrance', text: '' });
      if (isTuesday) {
        lines.push({ id: makeId('ln'), label: 'Psalm', text: '' });
      }
      lines.push({ id: makeId('ln'), label: 'Offertory', text: '' });
      lines.push({ id: makeId('ln'), label: 'Comm', text: '' });
      lines.push({ id: makeId('ln'), label: '', text: '' });
      lines.push({ id: makeId('ln'), label: 'Recess', text: '' });
    } else {
      lines.push(...preLines);
      lines.push({ id: makeId('ln'), label: 'Entrance', text: '' });
      if (isTuesday) {
        lines.push({ id: makeId('ln'), label: 'Psalm', text: '' });
      }
      lines.push({ id: makeId('ln'), label: 'Comm', text: '' });
      lines.push({ id: makeId('ln'), label: '', text: '' });
    }

    // Add calendar-derived liturgical lines
    lines.push(...postLines);

    // Fix known limitation: auto-add Ave Maris Stella on Saturdays for ANY year
    if (isSaturday && settings.autoAddSaturdayAveMarisStella && !hasMiddayAveMaris) {
      lines.push({
        id: makeId('ln'),
        label: 'Midday Hymn',
        text: 'Ave Maris Stella',
        spaceBefore: true,
      });
    }

    days.push({
      id: makeId('day'),
      day: d,
      weekday,
      title,
      rank,
      smallCaps: rank === 'S',
      missalPage: '',
      readingsPage: '',
      lines,
    });
  }

  return {
    id: makeId('prog'),
    name: options?.name || `${MONTHS_EN[month0]} ${year}`,
    month: month0,
    year,
    motto: 'Thy Kingdom Come!',
    headerTitle: 'Liturgical Calendar',
    popeIntentionLabel: 'Prayer Intention of Pope Leo:',
    popeIntention: options?.popeIntention || '',
    closingText: 'Through the Kingdom of Christ to the Glory of God',
    days,
    updatedAt: new Date().toISOString(),
    source,
  };
}

/**
 * Recalcula los días de la semana al cambiar el año (o mes).
 */
export function recalculateWeekdays(
  program: LiturgicalProgram,
  newYear: number,
  newMonth = program.month
): LiturgicalProgram {
  const maxDay = getDaysInMonth(newYear, newMonth);
  const days = program.days
    .filter((d) => d.day <= maxDay)
    .map((d) => ({
      ...d,
      weekday: getWeekdayName(newYear, newMonth, d.day),
    }));

  return {
    ...program,
    year: newYear,
    month: newMonth,
    days,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Comprobador de repeticiones:
 * Un canto (código E/G/A) no puede repetirse hasta pasados `minDays` días
 * (si se usa el 6, puede volver el 12 → diferencia < 6 es conflicto).
 * Además soporta comparar contra meses adyacentes guardados en localStorage.
 */
export function checkRepeats(
  program: LiturgicalProgram,
  savedPrograms: LiturgicalProgram[],
  minDays = 6,
  checkAdjacent = true
): RepeatConflict[] {
  interface Occurrence {
    code: string;
    absDay: number; // days since epoch-ish
    day: number;
    lineId: string;
    label: string;
    ignored: boolean;
    monthLabel?: string;
    isCurrent: boolean;
  }

  const toAbsDay = (year: number, month0: number, day: number) =>
    Math.floor(Date.UTC(year, month0, day) / 86400000);

  const occurrences: Occurrence[] = [];

  // Current program
  for (const d of program.days) {
    for (const ln of d.lines) {
      // Skip Rosaries/Exposition/Benediction multi-code notes? Still check E/G/A unless ignored
      const isRosaryOrMulti = /rosary|benediction|music/i.test(ln.label);
      if (isRosaryOrMulti) continue;
      const codes = extractHymnCodes(ln.text);
      for (const code of codes) {
        occurrences.push({
          code,
          absDay: toAbsDay(program.year, program.month, d.day),
          day: d.day,
          lineId: ln.id,
          label: ln.label || 'Canto',
          ignored: Boolean(ln.ignoredRepeatCodes?.includes(code)),
          isCurrent: true,
        });
      }
    }
  }

  // Adjacent saved months (optional cross-month check!)
  if (checkAdjacent) {
    const prevDate = new Date(program.year, program.month - 1, 1);
    const nextDate = new Date(program.year, program.month + 1, 1);
    const neighbors = savedPrograms.filter(
      (p) =>
        p.id !== program.id &&
        ((p.year === prevDate.getFullYear() && p.month === prevDate.getMonth()) ||
          (p.year === nextDate.getFullYear() && p.month === nextDate.getMonth()))
    );

    for (const np of neighbors) {
      const mLabel = `${MONTHS_ES[np.month].slice(0, 3)} ${np.year}`;
      for (const d of np.days) {
        for (const ln of d.lines) {
          const isRosaryOrMulti = /rosary|benediction|music/i.test(ln.label);
          if (isRosaryOrMulti) continue;
          const codes = extractHymnCodes(ln.text);
          for (const code of codes) {
            occurrences.push({
              code,
              absDay: toAbsDay(np.year, np.month, d.day),
              day: d.day,
              lineId: ln.id,
              label: ln.label || 'Canto',
              ignored: false,
              monthLabel: mLabel,
              isCurrent: false,
            });
          }
        }
      }
    }
  }

  // Compare pairs within same code
  const conflicts: RepeatConflict[] = [];
  const byCode = new Map<string, Occurrence[]>();
  for (const occ of occurrences) {
    if (!byCode.has(occ.code)) byCode.set(occ.code, []);
    byCode.get(occ.code)!.push(occ);
  }

  for (const [code, list] of byCode.entries()) {
    if (list.length < 2) continue;
    list.sort((a, b) => a.absDay - b.absDay);
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.isCurrent) continue;
      for (let j = 0; j < list.length; j++) {
        if (i === j) continue;
        const b = list[j];
        const dist = Math.abs(a.absDay - b.absDay);
        if (dist > 0 && dist < minDays) {
          // Avoid reporting duplicates for the same lineId + code
          const exists = conflicts.some(
            (c) => c.code === code && c.lineId === a.lineId && c.otherDay === b.day && c.otherMonthLabel === b.monthLabel
          );
          if (!exists) {
            conflicts.push({
              code,
              day: a.day,
              lineId: a.lineId,
              otherDay: b.day,
              otherLabel: b.label,
              otherMonthLabel: b.monthLabel,
              distanceDays: dist,
              ignored: a.ignored,
            });
          }
          break; // report closest conflict per line/code
        }
      }
    }
  }

  return conflicts.sort((a, b) => a.day - b.day || a.code.localeCompare(b.code));
}

/**
 * Decide si "Readings p. ___" / "Proper Readings" baja a la segunda línea
 * dentro de la barra gris (exactamente como en November_2026-prop.pdf).
 */
export function getBookletPageDimensionsIn(orientation: PrintOrientation): {
  widthIn: number;
  heightIn: number;
  sheetWidthIn: number;
  sheetHeightIn: number;
} {
  if (orientation === 'landscape') {
    // Hoja Carta Horizontal: 11 × 8.5" → 2 mitades de 11 × 4.25" → páginas de 5.5 × 4.25"
    return {
      widthIn: 5.5,
      heightIn: 4.25,
      sheetWidthIn: 11,
      sheetHeightIn: 8.5,
    };
  }
  // Hoja Carta Vertical: 8.5 × 11" → 2 mitades de 8.5 × 5.5" → páginas de 4.25 × 5.5"
  return {
    widthIn: 4.25,
    heightIn: 5.5,
    sheetWidthIn: 8.5,
    sheetHeightIn: 11,
  };
}

export function shouldWrapReadings(
  day: ProgramDay,
  placeholder = '___',
  orientation: PrintOrientation = 'portrait'
): boolean {
  if (day.subtitle) return true;
  const missalStr = formatMissalText(day.missalPage, placeholder);
  const readingsStr = formatReadingsText(day.readingsPage, placeholder);
  const visualLen = day.title.length + missalStr.length + readingsStr.length;
  // Horizontal page (5.5" wide) fits ~78 chars on one gray bar line; vertical (4.25" wide) fits ~56 chars
  return visualLen > (orientation === 'landscape' ? 78 : 56);
}

/**
 * Estima la altura en puntos (pt) de cada día según la orientación elegida:
 * - portrait:  4.25×5.5" (área útil ≈ 270pt ancho × 365pt alto, 8 págs. para Nov 2026)
 * - landscape: 5.5×4.25" (área útil ≈ 360pt ancho × 274pt alto)
 */
export interface BookletPageItem {
  kind: 'header' | 'day' | 'closing';
  day?: ProgramDay;
  /** If a day splits across pages, slice of lines */
  linesSlice?: ProgramLine[];
  isContinuation?: boolean;
  /** Include bottom spacing after day */
  hasTrailingSpace?: boolean;
}

export interface PaginatedBookletPage {
  pageNumber: number;
  items: BookletPageItem[];
  isBlankPadding?: boolean;
}

interface PaginationMetrics {
  usableHeightPt: number;
  lineHeightPt: number;
  charsPerLineContent: number;
  charsPerHeaderTitle: number;
  dayBottomGapPt: number;
  intentionChars: number;
}

function getMetrics(orientation: PrintOrientation): PaginationMetrics {
  if (orientation === 'landscape') {
    return {
      usableHeightPt: 274, // ~3.81 in @ 0.22/0.22 in margins inside 4.25 in tall page
      lineHeightPt: 9.75,
      charsPerLineContent: 79, // ~4.3in text column @ 8.2pt Goudy Old Style
      charsPerHeaderTitle: 72,
      dayBottomGapPt: 6.4,
      intentionChars: 84,
    };
  }
  return {
    usableHeightPt: 365, // ~5.07 in @ 0.22/0.21 in top/bottom margins inside 5.5 in tall page
    lineHeightPt: 9.85,
    charsPerLineContent: 59, // ~3.0in @ 8.35pt Goudy Old Style
    charsPerHeaderTitle: 52,
    dayBottomGapPt: 7.2,
    intentionChars: 62,
  };
}

function estimateWrappedLines(text: string, charsPerLine: number): number {
  if (!text) return 1;
  return Math.max(1, Math.ceil(text.length / charsPerLine));
}

function estimateHeaderBlockHeight(program: LiturgicalProgram, m: PaginationMetrics): number {
  const intentionLines = estimateWrappedLines(program.popeIntention || ' ', m.intentionChars);
  return 9 + 12.5 + 11.5 + 6 + 10 + intentionLines * m.lineHeightPt + 7;
}

function estimateDayHeaderHeight(
  day: ProgramDay,
  orientation: PrintOrientation,
  m: PaginationMetrics
): number {
  const missalText = formatMissalText(day.missalPage);
  const titlePlusMissal = `${day.title}${missalText}`;
  const smallCapsBoost = day.smallCaps ? 1.08 : 1;
  const titleLines = estimateWrappedLines(
    titlePlusMissal,
    Math.floor(m.charsPerHeaderTitle / smallCapsBoost)
  );
  const wrapsReadings = shouldWrapReadings(day, '___', orientation);
  const secondLine = day.subtitle || wrapsReadings ? 1 : 0;
  const totalLines = titleLines + secondLine;
  return totalLines * (m.lineHeightPt + 0.1) + 2.8;
}

function estimateLineHeight(line: ProgramLine, m: PaginationMetrics): number {
  const textLines = estimateWrappedLines(line.text || ' ', m.charsPerLineContent);
  return textLines * m.lineHeightPt + (line.spaceBefore ? 4.8 : 0);
}

export function paginateProgram(
  program: LiturgicalProgram,
  orientation: PrintOrientation = 'portrait'
): PaginatedBookletPage[] {
  const m = getMetrics(orientation);
  const pages: PaginatedBookletPage[] = [];
  let currentItems: BookletPageItem[] = [];
  let usedHeight = 0;

  const pushPage = () => {
    pages.push({ pageNumber: pages.length + 1, items: currentItems });
    currentItems = [];
    usedHeight = 0;
  };

  // Page 1 header
  const headerH = estimateHeaderBlockHeight(program, m);
  currentItems.push({ kind: 'header' });
  usedHeight += headerH;

  for (const day of program.days) {
    const dayHeaderH = estimateDayHeaderHeight(day, orientation, m);
    const totalLinesH = day.lines.reduce((sum, ln) => sum + estimateLineHeight(ln, m), 0);
    const totalDayH = dayHeaderH + totalLinesH + m.dayBottomGapPt;

    if (usedHeight + totalDayH <= m.usableHeightPt) {
      currentItems.push({ kind: 'day', day, linesSlice: day.lines, hasTrailingSpace: true });
      usedHeight += totalDayH;
      continue;
    }

    const minNeeded = dayHeaderH + m.lineHeightPt * 3;
    if (usedHeight + minNeeded > m.usableHeightPt && currentItems.length > 0) {
      pushPage();
    }

    if (usedHeight + totalDayH <= m.usableHeightPt) {
      currentItems.push({ kind: 'day', day, linesSlice: day.lines, hasTrailingSpace: true });
      usedHeight += totalDayH;
      continue;
    }

    let remaining = [...day.lines];
    let firstPart = true;
    while (remaining.length > 0) {
      const avail = m.usableHeightPt - usedHeight - (firstPart ? dayHeaderH : 0);
      const chunk: ProgramLine[] = [];
      let chunkH = 0;
      while (remaining.length > 0) {
        const lh = estimateLineHeight(remaining[0], m);
        if (chunk.length > 0 && chunkH + lh > avail) break;
        chunk.push(remaining.shift()!);
        chunkH += lh;
      }
      const isLast = remaining.length === 0;
      currentItems.push({
        kind: 'day',
        day,
        linesSlice: chunk,
        isContinuation: !firstPart,
        hasTrailingSpace: isLast,
      });
      usedHeight += (firstPart ? dayHeaderH : 0) + chunkH + (isLast ? m.dayBottomGapPt : 0);
      firstPart = false;
      if (!isLast) pushPage();
    }
  }

  const closingH = 22;
  if (usedHeight + closingH > m.usableHeightPt) {
    pushPage();
  }
  currentItems.push({ kind: 'closing' });
  pushPage();

  return pages;
}

/**
 * Calcula los spreads de imposición tipo folleto (saddle-stitch) en orden para imprimir
 * a doble cara, volteando por el borde largo (Letter portrait, 2 copias idénticas por hoja:
 * mitad superior y mitad inferior).
 *
 * Para N = 8 páginas:
 * - Hoja 1 Frente:  [8 | 1]   (arriba y abajo)
 * - Hoja 1 Reverso: [2 | 7]   (arriba y abajo)
 * - Hoja 2 Frente:  [6 | 3]   (arriba y abajo)
 * - Hoja 2 Reverso: [4 | 5]   (arriba y abajo)
 */
export interface BookletSheet {
  sheetNumber: number; // 1-based physical paper sheet
  side: 'front' | 'back';
  leftPage: PaginatedBookletPage;
  rightPage: PaginatedBookletPage;
}

export function buildBookletImposition(pages: PaginatedBookletPage[]): {
  paddedPages: PaginatedBookletPage[];
  sheets: BookletSheet[];
  paddingCount: number;
} {
  const paddedPages = [...pages];
  const remainder = paddedPages.length % 4;
  const paddingCount = remainder === 0 ? 0 : 4 - remainder;

  for (let i = 0; i < paddingCount; i++) {
    paddedPages.push({
      pageNumber: paddedPages.length + 1,
      items: [],
      isBlankPadding: true,
    });
  }

  const total = paddedPages.length;
  const physicalSheets = total / 4;
  const sheets: BookletSheet[] = [];

  for (let s = 0; s < physicalSheets; s++) {
    // Front: left = total - 2*s, right = 1 + 2*s
    sheets.push({
      sheetNumber: s + 1,
      side: 'front',
      leftPage: paddedPages[total - 1 - 2 * s],
      rightPage: paddedPages[2 * s],
    });
    // Back: left = 2 + 2*s, right = total - 1 - 2*s
    sheets.push({
      sheetNumber: s + 1,
      side: 'back',
      leftPage: paddedPages[1 + 2 * s],
      rightPage: paddedPages[total - 2 - 2 * s],
    });
  }

  return { paddedPages, sheets, paddingCount };
}

export function formatMissalText(missalPage: string, placeholder = '___'): string {
  const val = missalPage.trim();
  if (!val) return `, p. ${placeholder}`;
  if (/not\s+in\s+missal/i.test(val)) return `, (${val})`;
  if (/^p\./i.test(val)) return `, ${val}`;
  return `, p. ${val}`;
}

export function formatReadingsText(readingsPage: string, placeholder = '___'): string {
  const val = readingsPage.trim();
  if (!val) return `Readings p. ${placeholder}`;
  if (/proper|readings/i.test(val)) return val;
  return `Readings p. ${val}`;
}
