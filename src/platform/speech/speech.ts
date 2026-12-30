/** Thin wrapper over the Web Speech API (speechSynthesis). Uses whatever voices the device already has. */
export function speechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance === 'function'
  );
}

/** Speaks `text`, replacing anything still being read. Never throws: reading is optional. */
export function speak(text: string): void {
  if (!speechSupported() || !text.trim()) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en';
    utterance.rate = 0.9; // a little slower for young listeners
    window.speechSynthesis.speak(utterance);
  } catch {
    /* some browsers throw when no voice is installed; play continues silently */
  }
}

export function stopSpeaking(): void {
  if (!speechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    /* nothing to stop */
  }
}
