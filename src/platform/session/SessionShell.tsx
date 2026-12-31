import { useState } from 'react';
import { Pause, RotateCcw, LogOut } from 'lucide-react';
import { Button } from '@/components/Button';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import { Modal } from '@/components/Modal';
import { Scoreboard } from '@/components/Scoreboard';
import { TurnIndicator } from '@/components/TurnIndicator';
import { useSessionStore, type Session } from '@/platform/stores/sessionStore';
import { GameResult } from './GameResult';
import { useScrollToTop } from '@/platform/useScrollToTop';
import { useBotTurns } from './useBotTurns';

type Dialog = 'pause' | 'restart' | 'exit' | null;

/** Wraps any GameModule: turn guard, scoreboard, pause/restart/exit, result screen. */
export function SessionShell({ session, onExit }: { session: Session; onExit: () => void }) {
  const dispatch = useSessionStore((s) => s.dispatch);
  const restart = useSessionStore((s) => s.restart);
  const rejection = useSessionStore((s) => s.rejection);
  const [dialog, setDialog] = useState<Dialog>(null);
  const { module, state, players, settings, outcome, game, personalBests } = session;
  const botTurn = useBotTurns(session, dialog !== null);
  // Start (and the result screen) open at the top, with the title and Pause/Exit in view.
  useScrollToTop(outcome ? 'result' : 'play');

  const currentId = module.selectCurrentPlayerId(state);
  const current = players.find((p) => p.id === currentId) ?? null;
  const View = module.Component;
  // Little Ones (ages 3 to 5): no turn banner or scores, just the game.
  const littleOnes = game.category === 'little';

  if (outcome) {
    return (
      <GameResult
        players={players}
        outcome={outcome}
        personalBests={personalBests}
        onRestart={restart}
        onExit={onExit}
      />
    );
  }

  return (
    <div className="flex flex-col gap-2 sm:gap-4">
      <header className="flex items-center justify-between gap-2">
        <h1 className="min-w-0 truncate text-xl font-bold sm:text-3xl">{game.name}</h1>
        <div className="flex shrink-0 gap-1.5 sm:gap-2">
          <Button
            variant="secondary"
            aria-label="Pause"
            className="px-2.5 text-base sm:px-5 sm:text-lg"
            onClick={() => setDialog('pause')}
          >
            <Pause aria-hidden />
            <span className="hidden sm:inline">Pause</span>
          </Button>
          <Button
            variant="secondary"
            aria-label="Restart"
            className="px-2.5 text-base sm:px-5 sm:text-lg"
            onClick={() => setDialog('restart')}
          >
            <RotateCcw aria-hidden />
            <span className="hidden sm:inline">Restart</span>
          </Button>
          <Button
            variant="secondary"
            aria-label="Exit"
            className="px-2.5 text-base sm:px-5 sm:text-lg"
            onClick={() => setDialog('exit')}
          >
            <LogOut aria-hidden />
            <span className="hidden sm:inline">Exit</span>
          </Button>
        </div>
      </header>
      {!littleOnes && <TurnIndicator player={current} />}
      {botTurn && (
        <p role="status" className="font-bold text-muted">
          {current?.name} is thinking…
        </p>
      )}
      {!littleOnes && (
        <Scoreboard
          players={players}
          scores={module.selectScores(state)}
          currentPlayerId={currentId}
        />
      )}
      {rejection && (
        <p role="alert" className="rounded-2xl bg-amber-100 px-4 py-2 font-bold text-amber-900">
          {rejection}
        </p>
      )}
      <View
        state={state}
        players={players}
        settings={settings}
        currentPlayerId={currentId}
        dispatch={dispatch}
        paused={dialog !== null}
      />

      <Modal open={dialog === 'pause'} title="Game paused" onClose={() => setDialog(null)}>
        <p className="mb-5">Take a break. Nothing changes until you come back.</p>
        <Button onClick={() => setDialog(null)}>Resume</Button>
      </Modal>
      <ConfirmationDialog
        open={dialog === 'restart'}
        title="Restart game?"
        message="Everyone starts again from zero with the same players."
        confirmLabel="Restart"
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          setDialog(null);
          restart();
        }}
      />
      <ConfirmationDialog
        open={dialog === 'exit'}
        title="Leave this game?"
        message="The game in progress will not be saved."
        confirmLabel="Leave game"
        destructive
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          setDialog(null);
          onExit();
        }}
      />
    </div>
  );
}
