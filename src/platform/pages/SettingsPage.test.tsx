import { render, renderHook, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { createBackup } from '@/core/backup';
import { useReduceMotion } from '@/platform/motion/useMotion';
import { useHistoryStore } from '@/platform/stores/historyStore';
import { useProfilesStore } from '@/platform/stores/profilesStore';
import { DEFAULT_SETTINGS, useSettingsStore } from '@/platform/stores/settingsStore';
import { resetStores } from '@/test/fixtures';
import { SettingsPage } from './SettingsPage';

beforeEach(() => {
  resetStores();
  useProfilesStore
    .getState()
    .addProfile({ name: 'Ann', avatar: '🦊', colour: '#ef4444', ageGroup: 'adult' });
  useHistoryStore.getState().record({
    id: 'r1',
    gameId: 'g',
    finishedAt: 1,
    participants: [
      { profileId: useProfilesStore.getState().profiles[0]!.id, name: 'Ann', score: 5, won: true },
    ],
  });
});

const upload = (text: string) =>
  userEvent.upload(
    screen.getByLabelText('Backup file'),
    new File([text], 'backup.json', { type: 'application/json' }),
  );

describe('SettingsPage', () => {
  it('reset needs confirmation; cancel keeps data, confirm erases it', async () => {
    render(<SettingsPage />);
    await userEvent.click(screen.getByRole('button', { name: /Reset all data/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(useProfilesStore.getState().profiles).toHaveLength(1);

    await userEvent.click(screen.getByRole('button', { name: /Reset all data/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Erase everything' }));
    expect(useProfilesStore.getState().profiles).toEqual([]);
    expect(useHistoryStore.getState().records).toEqual([]);
    expect(useSettingsStore.getState().settings).toEqual(DEFAULT_SETTINGS);
  });

  it('rejects a bad backup file and changes nothing', async () => {
    render(<SettingsPage />);
    await upload('{"hello": "world"}');
    expect(await screen.findByRole('alert')).toHaveTextContent(/Nothing was changed/);
    expect(useProfilesStore.getState().profiles).toHaveLength(1);
  });

  it('imports a valid backup after confirmation', async () => {
    const backup = createBackup(
      {
        profiles: [
          { id: 'z', name: 'Zed', avatar: '🐼', colour: '#3b82f6', ageGroup: '7-9', createdAt: 1 },
        ],
        settings: { ...DEFAULT_SETTINGS, soundOn: true },
        history: { records: [], aggregates: {} },
      },
      1,
    );
    render(<SettingsPage />);
    await upload(JSON.stringify(backup));
    const dialog = await screen.findByRole('dialog', { name: 'Replace your data?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Replace data' }));
    expect(useProfilesStore.getState().profiles.map((p) => p.name)).toEqual(['Zed']);
    expect(useSettingsStore.getState().settings.soundOn).toBe(true);
    expect(useHistoryStore.getState().records).toEqual([]);
  });

  it('deleting a profile asks first and clears its stats', async () => {
    render(<SettingsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Ann' }));
    expect(useProfilesStore.getState().profiles).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(useProfilesStore.getState().profiles).toEqual([]);
    expect(useHistoryStore.getState().aggregates).toEqual({});
  });

  it('edits a profile', async () => {
    render(<SettingsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Ann' }));
    const name = screen.getByLabelText('Name');
    await userEvent.clear(name);
    await userEvent.type(name, 'Anna');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(useProfilesStore.getState().profiles[0]!.name).toBe('Anna');
  });

  it('toggles persist and the reduced-motion setting overrides the OS', async () => {
    render(<SettingsPage />);
    await userEvent.click(screen.getByRole('switch', { name: /^Sound/ }));
    expect(useSettingsStore.getState().settings.soundOn).toBe(true);
    await userEvent.selectOptions(screen.getByLabelText('Reduced motion'), 'on');
    expect(renderHook(() => useReduceMotion()).result.current).toBe(true);
    useSettingsStore.getState().update({ reducedMotion: 'off' });
    expect(renderHook(() => useReduceMotion()).result.current).toBe(false);
  });
});
