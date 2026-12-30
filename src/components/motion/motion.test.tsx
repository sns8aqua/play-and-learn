import { render, renderHook, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { TurnIndicator } from '@/components/TurnIndicator';
import { useSyncMotionAttribute } from '@/platform/motion/useMotion';
import { useSettingsStore } from '@/platform/stores/settingsStore';
import { resetStores } from '@/test/fixtures';
import { Celebration } from './Celebration';
import { PageTransition } from './PageTransition';
import { ScorePop } from './ScorePop';

const ann = {
  id: 'a',
  name: 'Ann',
  avatar: '🦊',
  colour: '#ef4444',
  ageGroup: 'adult',
  score: 0,
} as const;
const setMotion = (reducedMotion: 'system' | 'on' | 'off') =>
  useSettingsStore.setState((s) => ({ settings: { ...s.settings, reducedMotion } }));

beforeEach(resetStores);

describe('reduced motion', () => {
  it('turns every motion component static when the in-app setting is on', () => {
    setMotion('on');
    render(
      <>
        <PageTransition routeKey="/">page</PageTransition>
        <ScorePop value={3} label="Ann score" />
        <TurnIndicator player={{ ...ann }} />
        <Celebration />
      </>,
    );
    expect(screen.getByText('Ann score: 3').parentElement).toHaveAttribute(
      'data-motion',
      'reduced',
    );
    expect(screen.getByText("Ann's turn").parentElement).toHaveAttribute('data-motion', 'reduced');
    expect(screen.getByText('page')).toHaveAttribute('data-motion', 'reduced');
    expect(screen.queryByTestId('celebration')).toBeNull();
  });

  it('animates when the setting is off, and the celebration appears', () => {
    setMotion('off');
    render(
      <>
        <ScorePop value={3} label="Ann score" />
        <Celebration />
      </>,
    );
    expect(screen.getByText('Ann score: 3').parentElement).toHaveAttribute('data-motion', 'full');
    expect(screen.getByTestId('celebration')).toBeInTheDocument();
  });

  it('mirrors the resolved preference onto <html> for CSS transitions', () => {
    setMotion('on');
    const { rerender } = renderHook(() => useSyncMotionAttribute());
    expect(document.documentElement.dataset.reduceMotion).toBe('true');
    setMotion('off');
    rerender();
    expect(document.documentElement.dataset.reduceMotion).toBe('false');
  });

  it('ScorePop shows the new value after a change', () => {
    setMotion('off');
    const { rerender } = render(<ScorePop value={1} label="s" />);
    rerender(<ScorePop value={6} label="s" />);
    expect(screen.getByText('s: 6')).toBeInTheDocument();
  });
});
