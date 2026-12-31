import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { GAMES } from '@/games/registry';
import type { GameSettings, Player } from '@/core/types';
import { SessionEffects } from '@/platform/session/SessionEffects';
import { SessionShell } from '@/platform/session/SessionShell';
import { LittleStart } from '@/platform/setup/LittleStart';
import { PlayerSetup } from '@/platform/setup/PlayerSetup';
import { useSessionStore } from '@/platform/stores/sessionStore';
import { useSettingsStore } from '@/platform/stores/settingsStore';

export function PlayPage() {
  const { gameId } = useParams();
  const navigate = useNavigate();
  const game = GAMES.find((g) => g.id === gameId);
  const session = useSessionStore((s) => s.session);
  const start = useSessionStore((s) => s.start);
  const exit = useSessionStore((s) => s.exit);
  const snakesExactRoll = useSettingsStore((s) => s.settings.snakesExactRoll);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!game || game.status !== 'playable' || !game.load) {
    return (
      <EmptyState
        icon={<SearchX size={36} aria-hidden />}
        title="This game isn't available"
        message="It may be coming soon. Pick another game to play."
        action={<Button onClick={() => navigate('/')}>Back to games</Button>}
      />
    );
  }

  if (session && session.game.id === game.id) {
    return (
      <>
        <SessionShell
          session={session}
          onExit={() => {
            exit();
            navigate('/');
          }}
        />
        <SessionEffects session={session} />
      </>
    );
  }

  async function begin(players: Player[], settings: GameSettings) {
    setStarting(true);
    setError(null);
    try {
      const module = await game!.load!();
      // App-level options a game may read travel inside GameSettings (games cannot import stores).
      start(game!, module, players, { ...settings, snakesExactRoll });
    } catch {
      setError('The game could not be loaded. Check your connection and try again.');
    } finally {
      setStarting(false);
    }
  }

  const Setup = game.category === 'little' ? LittleStart : PlayerSetup;
  return (
    <Setup
      game={game}
      starting={starting}
      error={error}
      onStart={begin}
      onCancel={() => navigate(-1)}
    />
  );
}
