import { useEffect } from 'react';
import { useSessionStore, type Session } from '@/platform/stores/sessionStore';

/** Pause before the computer moves, so people can follow what happened. */
export const BOT_DELAY_MS = 700;

/**
 * Lets the computer take its turns (Phase 12). Runs after every state change while the current
 * player is a bot, never while the game is paused or finished. If the bot has nothing to do yet
 * (an animation is still settling), the next state change tries again.
 */
export function useBotTurns(session: Session, paused: boolean): boolean {
  const botMove = useSessionStore((s) => s.botMove);
  const { module, state, players, outcome } = session;
  const currentId = module.selectCurrentPlayerId(state);
  const botTurn =
    !outcome &&
    module.selectBotAction !== undefined &&
    players.some((p) => p.id === currentId && p.bot);

  useEffect(() => {
    if (!botTurn || paused) return;
    const timer = window.setTimeout(botMove, BOT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [botTurn, paused, state, botMove]);

  return botTurn;
}
