import { useEffect } from 'react';

/**
 * Scrolls the window to the top whenever `key` changes (and on mount). A single-page app keeps
 * the old scroll position otherwise: pressing Start game at the bottom of the setup screen would
 * open the game scrolled past its own title and Pause/Exit buttons.
 */
export function useScrollToTop(key: unknown) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [key]);
}
