import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import type { Dir } from './engine';

/** Close enough to the finger: stop steering (avoids jitter around the target). */
const DRAG_DEADZONE = 0.02;
const LEFT_KEYS = new Set(['ArrowLeft', 'a', 'A']);
const RIGHT_KEYS = new Set(['ArrowRight', 'd', 'D']);

/**
 * Steering for Space Dodger. Keyboard: arrow keys or A/D (held), P pauses. Touch/mouse: hold the
 * Left/Right buttons, or drag on the field and the ship follows the finger. All input lands in
 * refs; the frame loop reads `dirFor(shipX)` once per frame, so input never re-renders anything.
 */
export function useDodgerInput(active: boolean, onTogglePause: () => void) {
  const held = useRef({ left: false, right: false });
  const target = useRef<number | null>(null);
  const toggle = useRef(onTogglePause);
  useEffect(() => {
    toggle.current = onTogglePause;
  });

  useEffect(() => {
    if (!active) return;
    function onKey(e: globalThis.KeyboardEvent) {
      const down = e.type === 'keydown';
      if (e.target instanceof Element && e.target.closest('input, textarea, select')) return;
      if (LEFT_KEYS.has(e.key)) held.current.left = down;
      else if (RIGHT_KEYS.has(e.key)) held.current.right = down;
      else if (down && !e.repeat && (e.key === 'p' || e.key === 'P')) toggle.current();
      else return;
      e.preventDefault(); // arrows must not scroll the page mid-run
    }
    const release = () => {
      held.current = { left: false, right: false };
      target.current = null;
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('blur', release);
      release();
    };
  }, [active]);

  function dirFor(shipX: number): Dir {
    const { left, right } = held.current;
    if (left !== right) return left ? -1 : 1;
    const to = target.current;
    if (to === null || Math.abs(to - shipX) < DRAG_DEADZONE) return 0;
    return to < shipX ? -1 : 1;
  }

  /** Press-and-hold handlers for an on-screen steering button. */
  function holdButton(side: 'left' | 'right') {
    const set = (on: boolean) => {
      held.current = { ...held.current, [side]: on };
    };
    const isKey = (e: KeyboardEvent) => e.key === ' ' || e.key === 'Enter';
    return {
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        set(true);
      },
      onPointerUp: () => set(false),
      onPointerCancel: () => set(false),
      onLostPointerCapture: () => set(false),
      onKeyDown: (e: KeyboardEvent) => {
        if (!isKey(e)) return;
        e.preventDefault();
        set(true);
      },
      onKeyUp: (e: KeyboardEvent) => isKey(e) && set(false),
      onBlur: () => set(false),
    };
  }

  /** Drag-to-steer on the field: the ship heads for the pointer's x. */
  const fieldHandlers = {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      aim(e);
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      if (target.current !== null) aim(e);
    },
    onPointerUp() {
      target.current = null;
    },
    onPointerCancel() {
      target.current = null;
    },
  };
  function aim(e: PointerEvent<HTMLElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    if (box.width > 0) target.current = (e.clientX - box.left) / box.width;
  }

  return { dirFor, holdButton, fieldHandlers };
}
