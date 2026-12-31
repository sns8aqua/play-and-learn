import { useRef, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import { Button } from '@/components/Button';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import { createBackup, parseBackup, type BackupData } from '@/core/backup';
import { useUsageStore } from '@/platform/stores/usageStore';
import { useHistoryStore } from '@/platform/stores/historyStore';
import { useProfilesStore } from '@/platform/stores/profilesStore';
import { useSessionStore } from '@/platform/stores/sessionStore';
import { useSettingsStore } from '@/platform/stores/settingsStore';

export function BackupSection() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<BackupData | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  function exportData() {
    const history = useHistoryStore.getState();
    const backup = createBackup(
      {
        profiles: useProfilesStore.getState().profiles,
        settings: useSettingsStore.getState().settings,
        history: { records: history.records, aggregates: history.aggregates },
      },
      Date.now(),
    );
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = `play-and-learn-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage({ ok: true, text: 'Backup downloaded.' });
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    const res = parseBackup(await file.text());
    if (fileRef.current) fileRef.current.value = '';
    if (res.ok) {
      setMessage(null);
      setPending(res.data);
    } else {
      setMessage({ ok: false, text: `Could not import: ${res.error} Nothing was changed.` });
    }
  }

  function applyImport(data: BackupData) {
    useProfilesStore.getState().replaceAll(data.profiles);
    useSettingsStore.getState().replace(data.settings);
    useHistoryStore.getState().replace(data.history);
    useSessionStore.getState().exit();
    setPending(null);
    setMessage({ ok: true, text: 'Backup restored.' });
  }

  function resetAll() {
    useProfilesStore.getState().replaceAll([]);
    useSettingsStore.getState().reset();
    useHistoryStore.getState().reset();
    useUsageStore.getState().reset();
    useSessionStore.getState().exit();
    setConfirmReset(false);
    setMessage({ ok: true, text: 'All data was erased.' });
  }

  return (
    <>
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={exportData}>
          <Download aria-hidden /> Export backup
        </Button>
        <Button variant="secondary" onClick={() => fileRef.current?.click()}>
          <Upload aria-hidden /> Import backup
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          aria-label="Backup file"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
        <Button variant="danger" onClick={() => setConfirmReset(true)}>
          <RotateCcw aria-hidden /> Reset all data
        </Button>
      </div>
      {message && (
        <p
          role={message.ok ? 'status' : 'alert'}
          className={`font-bold ${message.ok ? 'text-green-800' : 'text-red-700'}`}
        >
          {message.text}
        </p>
      )}
      <ConfirmationDialog
        open={pending !== null}
        title="Replace your data?"
        message={`This backup has ${pending?.profiles.length ?? 0} profile(s) and ${pending?.history.records.length ?? 0} saved game(s). It will replace everything on this device.`}
        confirmLabel="Replace data"
        destructive
        onCancel={() => setPending(null)}
        onConfirm={() => pending && applyImport(pending)}
      />
      <ConfirmationDialog
        open={confirmReset}
        title="Erase everything?"
        message="All profiles, scores, history and settings on this device will be deleted. Export a backup first if you might want them back."
        confirmLabel="Erase everything"
        destructive
        onCancel={() => setConfirmReset(false)}
        onConfirm={resetAll}
      />
    </>
  );
}
