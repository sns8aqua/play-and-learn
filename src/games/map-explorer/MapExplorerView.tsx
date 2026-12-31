import { Lightbulb, MapPinned } from 'lucide-react';
import { Button } from '@/components/Button';
import { FeedbackPanel } from '@/components/quiz/FeedbackPanel';
import { HINT_PENALTY } from '@/core/scoring';
import type { GameViewProps } from '@/core/types';
import { MAP_BY_ID } from './data/countries';
import { MAX_HINTS, isRight, type MapAction, type MapState } from './engine';
import { CountryPicker } from './CountryPicker';
import { MapBoard } from './MapBoard';

export function MapExplorerView({
  state,
  players,
  currentPlayerId,
  dispatch,
}: GameViewProps<MapState, MapAction>) {
  const player = players.find((p) => p.id === currentPlayerId);
  const cur = state.current;
  const target = cur ? MAP_BY_ID[cur.code] : undefined;
  if (!player || !cur || !target) return null;
  const answered = cur.answer !== null;
  const pick = cur.answer ? (MAP_BY_ID[cur.answer] ?? null) : null;
  const hint = cur.hintsUsed > 0 ? target.continent : null;
  const last = state.asked + 1 >= state.totalQuestions;
  const answer = (code: string) => dispatch(player.id, { type: 'answer', code });
  const ok = isRight(cur);
  return (
    <div className="flex flex-col gap-3">
      <p className="font-bold text-slate-600">
        Question {state.asked + 1} of {state.totalQuestions} · {player.name}&apos;s turn
      </p>
      <h2 className="flex items-center gap-2 text-xl font-bold sm:text-2xl">
        <MapPinned aria-hidden className="shrink-0" />
        <span>
          {player.name}, find <strong className="text-brand-700">{target.name}</strong> on the map
        </span>
      </h2>
      {hint && (
        <p
          aria-label="Hint"
          className="flex items-center gap-2 rounded-2xl bg-sky-50 p-3 ring-2 ring-sky-300"
        >
          <Lightbulb aria-hidden size={18} /> It is in {hint}. {hint} is shaded blue on the map.
        </p>
      )}
      <MapBoard
        key={`map-${state.asked}`}
        hint={hint}
        target={answered ? target : null}
        pick={pick}
        open={!answered}
        onPick={answer}
      />
      {!answered && (
        <>
          {cur.hintsUsed < MAX_HINTS && (
            <Button
              variant="secondary"
              className="self-start"
              onClick={() => dispatch(player.id, { type: 'hint' })}
            >
              <Lightbulb aria-hidden /> Hint: show the continent (−{HINT_PENALTY} points)
            </Button>
          )}
          <CountryPicker key={`list-${state.asked}`} onPick={answer} />
        </>
      )}
      {answered && (
        <FeedbackPanel
          key={`feedback-${state.asked}`}
          correct={ok}
          correctLabel={target.name}
          explanation={
            ok
              ? `${target.name} is in ${target.continent}.`
              : `You picked ${pick?.name ?? 'another country'}. ${target.name} is in ${target.continent}; it is marked with a tick on the map.`
          }
          points={cur.points}
          playerName={player.name}
          nextLabel={last ? 'See results' : 'Next player'}
          onNext={() => dispatch(player.id, { type: 'next' })}
        />
      )}
    </div>
  );
}
