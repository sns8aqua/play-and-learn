import { Drama } from 'lucide-react';
import { ActingRound } from '@/components/party/ActingRound';
import type { GameViewProps } from '@/core/types';
import type { CharadesAction, CharadesState } from './engine';

export function CharadesView({
  state,
  players,
  dispatch,
  paused = false,
}: GameViewProps<CharadesState, CharadesAction>) {
  return (
    <ActingRound
      state={state}
      players={players}
      dispatch={dispatch}
      paused={paused}
      instructions="Act it out without speaking, sounds or pointing at things."
      stage={
        <p className="flex items-center justify-center gap-2 text-center text-xl font-bold">
          <Drama aria-hidden /> Act it out! No talking.
        </p>
      }
    />
  );
}
