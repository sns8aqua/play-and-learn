import { useEffect, useState } from 'react';
import { CheckCircle2, Download, RefreshCw, WifiOff, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '@/components/Button';

const HINT_KEY = 'pal:installHintDismissed';

/** Minimal shape of the non-standard install prompt event. */
interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function readDismissed(): boolean {
  try {
    return localStorage.getItem(HINT_KEY) === '1';
  } catch {
    return false;
  }
}

function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

function useInstallHint() {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [dismissed, setDismissed] = useState(readDismissed);
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault(); // keep the browser's own mini-infobar from interrupting play
      setEvent(e as InstallEvent);
    };
    const onInstalled = () => setEvent(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);
  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(HINT_KEY, '1');
    } catch {
      /* private mode: the hint just returns next visit */
    }
  };
  const install = async () => {
    if (!event) return;
    await event.prompt();
    await event.userChoice;
    setEvent(null);
  };
  return { show: !!event && !dismissed, install, dismiss };
}

/** How long the "ready to play offline" toast stays up. */
const OFFLINE_TOAST_MS = 8000;

const BAR = 'mb-4 flex items-center gap-3 rounded-2xl px-4 py-3 font-bold';

/** Offline indicator, "update available" prompt and a dismissible install hint. */
export function PwaStatus() {
  const online = useOnline();
  const {
    needRefresh: [needRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW();
  const hint = useInstallHint();
  // The toast clears itself so it never lingers over a game.
  useEffect(() => {
    if (!offlineReady) return;
    const timer = setTimeout(() => setOfflineReady(false), OFFLINE_TOAST_MS);
    return () => clearTimeout(timer);
  }, [offlineReady, setOfflineReady]);
  return (
    <>
      {!online && (
        <div role="status" className={`${BAR} bg-slate-200 text-slate-900`}>
          <WifiOff aria-hidden /> You are offline. Games still work, and your scores are saved on
          this device.
        </div>
      )}
      {offlineReady && !needRefresh && (
        // A fixed toast, not an inline bar: it appears after load and must not push the page down.
        <div
          role="status"
          className="fixed inset-x-4 top-2 z-50 mx-auto flex max-w-lg items-center gap-3 rounded-2xl bg-emerald-100 px-4 py-3 font-bold text-emerald-900 shadow-pop"
        >
          <CheckCircle2 aria-hidden />
          <span className="flex-1">Ready to play offline. Everything is saved on this device.</span>
          <button
            type="button"
            aria-label="Dismiss offline notice"
            onClick={() => setOfflineReady(false)}
            className="flex min-h-touch min-w-touch items-center justify-center rounded-2xl hover:bg-emerald-200"
          >
            <X aria-hidden />
          </button>
        </div>
      )}
      {needRefresh && (
        <div role="status" className={`${BAR} bg-sky-100 text-sky-900`}>
          <RefreshCw aria-hidden />
          <span className="flex-1">A new version is ready.</span>
          <Button onClick={() => updateServiceWorker(true)}>Update</Button>
        </div>
      )}
      {hint.show && (
        <div role="status" className={`${BAR} bg-emerald-100 text-emerald-900`}>
          <Download aria-hidden />
          <span className="flex-1">
            Install Play &amp; Learn to play offline from your home screen.
          </span>
          <Button onClick={hint.install}>Install</Button>
          <button
            type="button"
            aria-label="Dismiss install hint"
            onClick={hint.dismiss}
            className="flex min-h-touch min-w-touch items-center justify-center rounded-2xl hover:bg-emerald-200"
          >
            <X aria-hidden />
          </button>
        </div>
      )}
    </>
  );
}
