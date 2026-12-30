import { useEffect } from 'react';
import { Celebration } from '@/components/motion/Celebration';
import { useSound } from '@/platform/sound/useSound';
import type { Session } from '@/platform/stores/sessionStore';

/** Presentation-only extras around the session: the winner celebration and its fanfare. */
export function SessionEffects({ session }: { session: Session }) {
  const { outcome, players } = session;
  const { play } = useSound();
  const celebrate = !!outcome && (outcome.winnerIds.length > 0 || players.length === 1);
  useEffect(() => {
    if (celebrate) play('win');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fanfare once when the result appears
  }, [celebrate]);
  return celebrate ? <Celebration /> : null;
}
