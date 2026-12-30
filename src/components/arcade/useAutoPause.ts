import { useSyncExternalStore } from 'react';

/**
 * Real-time games must stop when the tab is hidden or when any modal dialog is open (the
 * session's Pause, Restart and Exit dialogs all render a `role="dialog" aria-modal="true"`
 * panel). Games do not receive a paused prop, so this watches the document instead: no platform
 * change is needed and every confirmation dialog pauses the game too.
 */
const MODAL_SELECTOR = '[role="dialog"][aria-modal="true"]';

function subscribeVisibility(onChange: () => void) {
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
}
const isHidden = () => document.visibilityState === 'hidden';

function subscribeModal(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.body, { childList: true, subtree: true });
  return () => observer.disconnect();
}
const isModalOpen = () => document.querySelector(MODAL_SELECTOR) !== null;

const serverFalse = () => false;

/** True while the page is hidden or a modal dialog is open. */
export function useAutoPause(): boolean {
  const hidden = useSyncExternalStore(subscribeVisibility, isHidden, serverFalse);
  const modal = useSyncExternalStore(subscribeModal, isModalOpen, serverFalse);
  return hidden || modal;
}
