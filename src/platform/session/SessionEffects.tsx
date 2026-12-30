import { Celebration } from '@/components/motion/Celebration';
import type { Session } from '@/platform/stores/sessionStore';

/** Presentation-only extras around the session: the winner celebration. */
export function SessionEffects({ session }: { session: Session }) {
  const { outcome, players } = session;
  const celebrate = !!outcome && (outcome.winnerIds.length > 0 || players.length === 1);
  return celebrate ? <Celebration /> : null;
}
