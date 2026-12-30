import { createClient, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import {
  AppSettings,
  CalendarDatabase,
  LiturgicalProgram,
  RepertoireHymn,
} from '../types';

export const SUPABASE_TABLE = 'music_planner';
export const SUPABASE_ROW_ID = 1;

const DEFAULT_SUPABASE_PROJECT_ID = 'anfftafvxofreazxihjz';
const DEFAULT_SUPABASE_URL = `https://${DEFAULT_SUPABASE_PROJECT_ID}.supabase.co`;
const DEFAULT_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_RyLX2EYgzT5x5t-h0px6rQ_l2VBrFGi';

function resolveSupabaseUrl(): string {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
  if (!envUrl) return DEFAULT_SUPABASE_URL;
  try {
    const parsed = new URL(envUrl);
    const host = parsed.hostname.toLowerCase();
    if (host === 'supabase.co' || host === 'www.supabase.co') {
      return DEFAULT_SUPABASE_URL;
    }
    return envUrl;
  } catch {
    return DEFAULT_SUPABASE_URL;
  }
}

export const SUPABASE_URL: string = resolveSupabaseUrl();

const SUPABASE_PUBLISHABLE_KEY: string =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim() ||
  DEFAULT_SUPABASE_PUBLISHABLE_KEY;

export interface CloudWorkspaceState {
  savedPrograms: LiturgicalProgram[];
  repertoire: RepertoireHymn[];
  calendarDb: CalendarDatabase;
  settings: Partial<AppSettings>;
  updatedAt: string;
  clientId?: string;
}

export type CloudConfigError = 'missing_project_ref' | 'invalid_url' | 'missing_key' | null;

function validateSupabaseUrl(rawUrl: string): CloudConfigError {
  if (!rawUrl) return 'invalid_url';
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return 'invalid_url';
    }
    const host = parsed.hostname.toLowerCase();
    // Root supabase.co is the marketing site; project API URLs require <project-ref>.supabase.co
    if (host === 'supabase.co' || host === 'www.supabase.co') {
      return 'missing_project_ref';
    }
    return null;
  } catch {
    return 'invalid_url';
  }
}

export const supabaseConfigError: CloudConfigError = !SUPABASE_PUBLISHABLE_KEY
  ? 'missing_key'
  : validateSupabaseUrl(SUPABASE_URL);

export const supabase: SupabaseClient | null =
  supabaseConfigError === null
    ? createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        realtime: {
          params: {
            eventsPerSecond: 5,
          },
        },
      })
    : null;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Validates the JSONB `estado` object returned from Supabase so unexpected
 * or empty payloads never corrupt application state.
 */
export function parseCloudEstado(raw: unknown): CloudWorkspaceState | null {
  if (!isPlainObject(raw)) return null;
  if (Object.keys(raw).length === 0) return null;

  const savedPrograms = Array.isArray(raw.savedPrograms)
    ? (raw.savedPrograms.filter(
        (p) => isPlainObject(p) && typeof p.id === 'string' && Array.isArray(p.days)
      ) as unknown as LiturgicalProgram[])
    : [];

  const repertoire = Array.isArray(raw.repertoire)
    ? (raw.repertoire.filter(
        (h) => isPlainObject(h) && typeof h.id === 'string' && typeof h.code === 'string'
      ) as unknown as RepertoireHymn[])
    : [];

  const calendarDb = isPlainObject(raw.calendarDb)
    ? (raw.calendarDb as CalendarDatabase)
    : {};

  const settings = isPlainObject(raw.settings)
    ? (raw.settings as Partial<AppSettings>)
    : {};

  // Treat an object without any meaningful arrays/keys as empty so we can seed it safely
  const hasAnyData =
    savedPrograms.length > 0 ||
    repertoire.length > 0 ||
    Object.keys(calendarDb).length > 0 ||
    Object.keys(settings).length > 0;

  if (!hasAnyData) return null;

  return {
    savedPrograms,
    repertoire,
    calendarDb,
    settings,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    clientId: typeof raw.clientId === 'string' ? raw.clientId : undefined,
  };
}

export interface LoadCloudResult {
  estado: CloudWorkspaceState | null;
  rowExists: boolean;
  error: string | null;
}

export async function loadCloudState(): Promise<LoadCloudResult> {
  if (!supabase) {
    return {
      estado: null,
      rowExists: false,
      error:
        supabaseConfigError === 'missing_project_ref'
          ? 'La URL configurada es "https://supabase.co". Falta el subdominio del proyecto (ej. https://tu-proyecto.supabase.co).'
          : 'Configuración de Supabase incompleta.',
    };
  }

  const { data, error } = await supabase
    .from(SUPABASE_TABLE)
    .select('estado')
    .eq('id', SUPABASE_ROW_ID)
    .maybeSingle();

  if (error) {
    return {
      estado: null,
      rowExists: false,
      error: error.message,
    };
  }

  if (!data) {
    return { estado: null, rowExists: false, error: null };
  }

  return {
    estado: parseCloudEstado(data.estado),
    rowExists: true,
    error: null,
  };
}

export interface SaveCloudResult {
  ok: boolean;
  error: string | null;
}

export async function upsertCloudState(estado: CloudWorkspaceState): Promise<SaveCloudResult> {
  if (!supabase) {
    return {
      ok: false,
      error:
        supabaseConfigError === 'missing_project_ref'
          ? 'Falta el subdominio del proyecto en la URL de Supabase (https://<tu-proyecto>.supabase.co).'
          : 'Supabase no está configurado.',
    };
  }

  const { error } = await supabase
    .from(SUPABASE_TABLE)
    .upsert({ id: SUPABASE_ROW_ID, estado }, { onConflict: 'id' });

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true, error: null };
}

export type RealtimeConnectionStatus =
  | 'connecting'
  | 'connected'
  | 'error'
  | 'unconfigured';

export function subscribeCloudState(
  onRemoteState: (estado: CloudWorkspaceState) => void,
  onStatusChange: (status: RealtimeConnectionStatus, detail?: string) => void
): () => void {
  if (!supabase) {
    onStatusChange('unconfigured', supabaseConfigError || undefined);
    return () => {};
  }

  onStatusChange('connecting');

  const channel: RealtimeChannel = supabase
    .channel('music_planner_row_1')
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: SUPABASE_TABLE,
        filter: `id=eq.${SUPABASE_ROW_ID}`,
      },
      (payload) => {
        if (!payload.new || !isPlainObject(payload.new)) return;
        const parsed = parseCloudEstado(payload.new.estado);
        if (parsed) {
          onRemoteState(parsed);
        }
      }
    )
    .subscribe((status, err) => {
      if (status === 'SUBSCRIBED') {
        onStatusChange('connected');
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        onStatusChange('error', err?.message || status);
      } else if (status === 'CLOSED') {
        onStatusChange('connecting');
      }
    });

  return () => {
    void supabase.removeChannel(channel);
  };
}
