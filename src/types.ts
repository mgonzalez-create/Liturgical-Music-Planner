export type DayRank = 'S' | 'F' | '';

export interface ProgramLine {
  id: string;
  /** Right-aligned label (e.g., "Entrance", "Offertory", "Comm", "Recess", "Psalm", "Exposition", "Sol. Rosary", "Intention", "Benediction", "Midday Hymn", "Marian Hymn", "Music", "OR") or "" for continuation/free line */
  label: string;
  /** Content text (song title + code like "For All the Saints E 186", or "Mass XI. Creed spoken.", etc.) */
  text: string;
  /** Optional italic style (e.g., Intention text or Compline note) */
  italic?: boolean;
  /** If true, user explicitly chose "Insistir" to override repeat-checker warning for this line */
  ignoredRepeatCodes?: string[];
  /** Visual separator spacing before this line (e.g., before Exposition / extra liturgical section) */
  spaceBefore?: boolean;
  /** Marks a section heading added with "+ apartado" */
  isSection?: boolean;
}

export interface ProgramDay {
  id: string;
  day: number; // 1..31
  weekday: string; // "SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"
  title: string;
  subtitle?: string; // Optional second line inside the gray bar (e.g., "GENERAL DIRECTOR'S DAY" or "Patron of ECYD")
  rank: DayRank;
  smallCaps: boolean; // Toggleable with "Aa"
  missalPage: string; // "" => renders as "p. ___" or custom value like "1974" or "Not in Missal"
  readingsPage: string; // "" => renders as "Readings p. ___" or "Proper Readings" or "1609"
  lines: ProgramLine[];
}

export interface LiturgicalProgram {
  id: string;
  name: string;
  month: number; // 0 = Jan .. 11 = Dec
  year: number;
  motto: string; // "Thy Kingdom Come!"
  headerTitle: string; // "Liturgical Calendar"
  popeIntentionLabel: string; // "Prayer Intention of Pope Leo:"
  popeIntention: string;
  closingText: string; // "Through the Kingdom of Christ to the Glory of God"
  days: ProgramDay[];
  updatedAt: string; // ISO
  source?: string; // e.g., "litcal_2027_NA", "November_2026", "imported"
}

export interface CalendarEntry {
  day: number;
  rank: DayRank;
  title: string;
  notes: string[]; // parsed from ~ separated notes
}

/** Key format: "YYYY-MM" e.g. "2026-12", "2027-01" ... "2027-11" */
export type CalendarDatabase = Record<string, CalendarEntry[]>;

export interface RepertoireHymn {
  id: string;
  code: string; // e.g. "E 162", "G 361", "A 10"
  title: string;
  book: 'E' | 'G' | 'A' | string;
  language?: 'en' | 'la' | 'es';
  tags?: string[];
}

export interface RepeatConflict {
  code: string;
  day: number;
  lineId: string;
  otherDay: number;
  otherLabel: string;
  otherMonthLabel?: string; // defined if conflict comes from adjacent saved month
  distanceDays: number;
  ignored: boolean;
}

export type PrintOrientation = 'landscape' | 'portrait';

export interface AppSettings {
  minRepeatDays: number; // default 6
  checkAdjacentMonths: boolean; // compare with saved prev/next month programs
  autoAddSaturdayAveMarisStella: boolean;
  defaultFontFamily: 'goudy' | 'crimson';
  blankMissalPlaceholder: string; // "___"
  printOrientation: PrintOrientation; // 'landscape' (11×8.5") | 'portrait' (8.5×11")
  warnBeforeClose: boolean; // prompt browser beforeunload when there are unsaved changes
}

export type ActiveTab = 'editor' | 'preview' | 'imposition' | 'repertoire' | 'calendar' | 'library';
