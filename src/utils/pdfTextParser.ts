import { CalendarEntry, DayRank } from '../types';

/**
 * Convierte texto crudo copiado de un PDF anual "litcal NA" en entradas de calendario.
 * Detecta líneas que comienzan con "01 Tue ...", "8 Tue ...", "25 Fri ..." y recoge
 * automáticamente notas clave (Midday Hymn, Compline, Intention, Legionary Anthem, Litany, Novena, etc.).
 */
export function parseLitcalPdfText(rawText: string): CalendarEntry[] {
  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const entries: CalendarEntry[] = [];
  let current: CalendarEntry | null = null;
  let titleBuffer: string[] = [];

  const flushCurrent = () => {
    if (!current) return;
    if (titleBuffer.length > 0 && !current.title) {
      current.title = titleBuffer.join(' ').replace(/\s+/g, ' ').trim();
    }
    titleBuffer = [];
    // Detect rank heuristics if not already set
    if (!current.rank) {
      const joinedNotes = current.notes.join(' ').toUpperCase();
      if (/^SUNDAY\b/i.test(current.title) || /SOLEMNITY/i.test(current.title) || /CHRISTMAS|EASTER SUNDAY|PENTECOST|ASH WEDNESDAY/i.test(current.title)) {
        current.rank = 'S';
      } else if (joinedNotes.includes('FEASTDAY') || /\bAPOSTLE\b|\bTRANSFIGURATION\b|\bEXALTATION\b|\bPRESENTATION\b/i.test(current.title)) {
        current.rank = 'F';
      }
    }
    entries.push(current);
    current = null;
  };

  for (const line of lines) {
    // Skip month headers or footnote lines
    if (/^\d{4}\s*(JANUARY|FEBRUARY|MARCH|APRIL|MAY|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER)/i.test(line)) {
      continue;
    }
    if (/^†/.test(line)) {
      continue; // Necrology lines
    }
    if (/^_{4,}$|^\.{4,}$/.test(line)) {
      continue;
    }

    const dayMatch = line.match(/^0?([1-9]|[12]\d|3[01])\s+(Sun|Mon|Tue|Wed|Thu|Fri|Sat)\s+(.+)$/i);
    if (dayMatch) {
      flushCurrent();
      const day = parseInt(dayMatch[1], 10);
      const rest = dayMatch[3].trim();
      current = { day, rank: '', title: rest, notes: [] };

      // Check if mostly ALL CAPS => likely Solemnity or Feast
      const letters = rest.replace(/[^A-Za-z]/g, '');
      const upper = rest.replace(/[^A-Z]/g, '');
      if (letters.length > 6 && upper.length / letters.length > 0.85) {
        current.rank = 'S';
      }
      continue;
    }

    if (!current) continue;

    // Recognize liturgical notes to preserve
    const isNote =
      /^(midday(\s+hymn)?|compline|intention|lc intention|na intention|litany|begin the novena|pray the novena|discretionary:\s*begin|sung te deum|legionary consecration|legionary anthem|cm:|us:|na:|feastday|note:|plenary indulgence|community rosary|rosary:|mass for various needs|votive|vespers|world day of prayer|devotional renewal|adoration of the christ child|founding of|canonical|approval of|a patron|a protector|general director|territorial director|superiors day)/i.test(
        line
      );

    if (isNote) {
      current.notes.push(line.replace(/\.$/, '').trim());
    } else if (
      current.notes.length === 0 &&
      line.length < 70 &&
      !/^\d+\./.test(line)
    ) {
      // Continuation of the day title (e.g. "OF THE BLESSED VIRGIN MARY.")
      const cleanLine = line.replace(/\s+B\.$/, ' (B)').replace(/\s+A\.$/, ' (A)').replace(/\s+C\.$/, ' (C)');
      // Only append if it looks like part of the feast title, not body text
      if (
        /^[A-Z0-9\s,'’\-()/.]+$/.test(line) ||
        /(Virgin|Martyr|Bishop|Priest|Doctor|Apostle|Religious|Pope|Abbot|Deacon|Parents|Sunday|Time|Advent|Lent|Easter)/i.test(line)
      ) {
        current.title = `${current.title} ${cleanLine}`.replace(/\s+/g, ' ').trim();
      }
    }
  }

  flushCurrent();

  // Sort and deduplicate by day
  const byDay = new Map<number, CalendarEntry>();
  for (const e of entries) {
    if (!byDay.has(e.day)) {
      byDay.set(e.day, { ...e, rank: e.rank as DayRank });
    }
  }
  return Array.from(byDay.values()).sort((a, b) => a.day - b.day);
}
