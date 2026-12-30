import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installFrames, setHidden } from '@/test/frames';
import { Modal } from '@/components/Modal';
import { arcadeSpeed } from './testSpeed';
import { useAutoPause } from './useAutoPause';
import { MAX_FRAME_MS, useFrameLoop } from './useFrameLoop';
import { useTapHandlers } from './useTapHandlers';

let frames: ReturnType<typeof installFrames>;
beforeEach(() => {
  frames = installFrames();
});
afterEach(() => {
  frames.restore();
  setHidden(false);
  delete window.__palArcadeSpeed;
});

describe('arcade e2e speed hook', () => {
  it('is inert outside the e2e build', () => {
    expect(import.meta.env.MODE).not.toBe('e2e');
    window.__palArcadeSpeed = 20;
    expect(arcadeSpeed()).toBe(1);
  });
});

function Loop({ running, onFrame }: { running: boolean; onFrame: (dt: number) => void }) {
  useFrameLoop(running, onFrame);
  return null;
}

describe('useFrameLoop', () => {
  it('passes frame time as dt, skipping the first frame after starting', () => {
    const onFrame = vi.fn();
    render(<Loop running onFrame={onFrame} />);
    frames.advance(16 * 4);
    expect(onFrame.mock.calls.map(([dt]) => dt)).toEqual([16, 16, 16]);
  });

  it('clamps a long frame so a hitch is never a giant jump', () => {
    const onFrame = vi.fn();
    render(<Loop running onFrame={onFrame} />);
    frames.advance(16);
    frames.advance(500, 500);
    expect(onFrame).toHaveBeenLastCalledWith(MAX_FRAME_MS);
  });

  it('stops while not running and does not count paused time on resume', () => {
    const onFrame = vi.fn();
    const { rerender } = render(<Loop running onFrame={onFrame} />);
    frames.advance(48);
    rerender(<Loop running={false} onFrame={onFrame} />);
    onFrame.mockClear();
    frames.advance(5000);
    expect(onFrame).not.toHaveBeenCalled();
    expect(frames.pending()).toBe(0);
    rerender(<Loop running onFrame={onFrame} />);
    frames.advance(32);
    expect(onFrame.mock.calls.map(([dt]) => dt)).toEqual([16]);
  });
});

function PauseProbe() {
  const paused = useAutoPause();
  const [open, setOpen] = useState(false);
  return (
    <>
      <p>{paused ? 'paused' : 'running'}</p>
      <button onClick={() => setOpen(true)}>Open</button>
      <Modal open={open} title="Game paused" onClose={() => setOpen(false)}>
        <button onClick={() => setOpen(false)}>Resume</button>
      </Modal>
    </>
  );
}

describe('useAutoPause', () => {
  it('pauses while the tab is hidden', () => {
    render(<PauseProbe />);
    expect(screen.getByText('running')).toBeInTheDocument();
    setHidden(true);
    expect(screen.getByText('paused')).toBeInTheDocument();
    setHidden(false);
    expect(screen.getByText('running')).toBeInTheDocument();
  });

  it('pauses while a modal dialog (the session Pause dialog) is open', async () => {
    render(<PauseProbe />);
    fireEvent.click(screen.getByText('Open'));
    expect(await screen.findByText('paused')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Resume'));
    expect(await screen.findByText('running')).toBeInTheDocument();
  });
});

function TapProbe({ onTap }: { onTap: (t: number) => void }) {
  return <button {...useTapHandlers(onTap)}>Pad</button>;
}

describe('useTapHandlers', () => {
  it('reacts on pointer-down and swallows the click that follows', () => {
    const onTap = vi.fn();
    render(<TapProbe onTap={onTap} />);
    const pad = screen.getByText('Pad');
    fireEvent.pointerDown(pad, { button: 0 });
    fireEvent.click(pad);
    expect(onTap).toHaveBeenCalledTimes(1);
    fireEvent.pointerDown(pad, { button: 2 });
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it('reacts on Space/Enter key-down, ignores auto-repeat, accepts a bare click', () => {
    const onTap = vi.fn();
    render(<TapProbe onTap={onTap} />);
    const pad = screen.getByText('Pad');
    fireEvent.keyDown(pad, { key: ' ' });
    fireEvent.keyDown(pad, { key: ' ', repeat: true });
    fireEvent.keyDown(pad, { key: 'a' });
    expect(onTap).toHaveBeenCalledTimes(1);
    act(() => {
      pad.click(); // swallowed: same press
    });
    expect(onTap).toHaveBeenCalledTimes(1);
    act(() => {
      pad.click(); // a screen reader activation
    });
    expect(onTap).toHaveBeenCalledTimes(2);
  });
});
