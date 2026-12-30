import { migrateState, SCHEMA_VERSION } from './migrations';
import type { AppSettings, Profile } from './types';
import {
  isAppSettings,
  isHistoryData,
  isObject,
  isProfileList,
  type HistoryData,
} from './validate';

export const BACKUP_APP = 'play-and-learn';

export interface BackupData {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: number;
  profiles: Profile[];
  settings: AppSettings;
  history: HistoryData;
}

export function createBackup(
  data: Pick<BackupData, 'profiles' | 'settings' | 'history'>,
  exportedAt: number,
): BackupData {
  return { app: BACKUP_APP, version: SCHEMA_VERSION, exportedAt, ...data };
}

export type ImportResult = { ok: true; data: BackupData } | { ok: false; error: string };

/** Parses and fully validates a backup file before anything is applied. */
export function parseBackup(text: string): ImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'This file is not valid JSON.' };
  }
  if (!isObject(raw) || raw.app !== BACKUP_APP) {
    return { ok: false, error: 'This is not a Play & Learn backup file.' };
  }
  if (typeof raw.version !== 'number' || raw.version > SCHEMA_VERSION || raw.version < 1) {
    return { ok: false, error: 'This backup was made by a different version of the app.' };
  }
  if (!isProfileList(raw.profiles))
    return { ok: false, error: 'The profiles in this backup are damaged.' };
  if (!isAppSettings(raw.settings))
    return { ok: false, error: 'The settings in this backup are damaged.' };
  // Older backups are upgraded exactly like older saves, then validated.
  const history = migrateState('history', raw.history, raw.version);
  if (!isHistoryData(history))
    return { ok: false, error: 'The history in this backup is damaged.' };
  return {
    ok: true,
    data: {
      app: BACKUP_APP,
      version: SCHEMA_VERSION,
      exportedAt: typeof raw.exportedAt === 'number' ? raw.exportedAt : 0,
      profiles: raw.profiles,
      settings: raw.settings,
      history,
    },
  };
}
