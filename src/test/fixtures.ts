import type { GameDefinition } from '@/core/types';
import { DEFAULT_SETTINGS, useSettingsStore } from '@/platform/stores/settingsStore';
import { useHistoryStore } from '@/platform/stores/historyStore';
import { useNoticeStore } from '@/platform/stores/notices';
import { useProfilesStore } from '@/platform/stores/profilesStore';
import { useUsageStore } from '@/platform/stores/usageStore';
import { useSessionStore } from '@/platform/stores/sessionStore';

export const testGame: GameDefinition = {
  id: 'dummy-game',
  name: 'Dummy Game',
  category: 'party',
  status: 'playable',
  icon: 'Target',
  description: 'test',
  minPlayers: 2,
  maxPlayers: 4,
  estMinutes: 1,
  difficulty: 1,
  playMode: 'turn',
  usesEducationEngine: false,
};

export function resetStores() {
  localStorage.clear();
  useProfilesStore.setState({ profiles: [] });
  useSettingsStore.setState({ settings: DEFAULT_SETTINGS });
  useHistoryStore.setState({ records: [], aggregates: {} });
  useSessionStore.setState({ session: null, rejection: null });
  useUsageStore.setState({ days: {} });
  useNoticeStore.setState({ notices: [] });
}
