import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useFocusTrap } from '@/components/useFocusTrap';
import { useSessionStore } from '@/platform/stores/sessionStore';
import { ThemeQuickSwitch } from '@/platform/theme/ThemeQuickSwitch';
import { MainNav } from './MainNav';

const DESKTOP = '(min-width: 768px)';

/**
 * Phones and small tablets: a slim sticky top bar with a menu button instead of a bottom bar that
 * would have to scroll sideways through ten links. The menu is a modal drawer: focus is trapped,
 * Escape, the backdrop or the close button shut it, and the page behind does not scroll.
 */
export function MobileMenu() {
  const { pathname } = useLocation();
  // Tied to the page it was opened on, so any navigation (a link, or the back button) closes it.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const close = () => setOpenAt(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();
  useFocusTrap(open, panel, close);
  // During a game the screen belongs to the game: it has its own Pause and Exit, so the bar hides.
  const inGame = useSessionStore(
    (s) => !!s.session && !s.session.outcome && pathname === `/play/${s.session.game.id}`,
  );

  useEffect(() => {
    if (!open) return;
    document.body.classList.add('pal-menu-open');
    // Rotating or resizing to the desktop layout hides the drawer, so close it too.
    const wide = window.matchMedia?.(DESKTOP);
    const onChange = () => wide?.matches && setOpenAt(null);
    wide?.addEventListener('change', onChange);
    return () => {
      document.body.classList.remove('pal-menu-open');
      wide?.removeEventListener('change', onChange);
    };
  }, [open]);

  if (inGame) return null;
  return (
    <>
      <header className="pal-mobile-bar sticky top-0 z-40 flex items-center justify-between gap-2 border-b border-edge bg-surface pt-[env(safe-area-inset-top)] pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] md:hidden">
        <Link
          to="/"
          className="pal-brand-title flex min-h-touch items-center font-display text-xl font-bold text-brand-700"
        >
          Play &amp; Learn
        </Link>
        <button
          type="button"
          aria-label="Open menu"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpenAt(pathname)}
          className="my-1 flex min-h-touch min-w-touch items-center justify-center rounded-2xl text-brand-700 hover:bg-brand-50"
        >
          <Menu size={26} aria-hidden />
        </button>
      </header>
      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-indigo-950/60" aria-hidden onMouseDown={close} />
          <div
            ref={panel}
            id={panelId}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            tabIndex={-1}
            className="pal-sidebar pal-drawer-in absolute inset-y-0 right-0 flex w-[min(20rem,85vw)] flex-col gap-4 overflow-y-auto overscroll-contain bg-surface p-4 pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] shadow-pop"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="pal-brand-title font-display text-2xl font-bold text-brand-700">
                Menu
              </span>
              <button
                type="button"
                aria-label="Close menu"
                onClick={close}
                className="flex min-h-touch min-w-touch items-center justify-center rounded-2xl text-brand-700 hover:bg-brand-50"
              >
                <X size={26} aria-hidden />
              </button>
            </div>
            <MainNav label="Main mobile" onNavigate={close} />
            <ThemeQuickSwitch className="mr-auto" />
          </div>
        </div>
      )}
    </>
  );
}
