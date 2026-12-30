/** Text of the polite live region: it changes only at the marks, so it is read only then. */
export function timerAnnouncement(left: number, seconds: number, marks: readonly number[]) {
  if (left <= 0) return 'Time is up';
  const due = marks.filter((m) => m < seconds && m >= left);
  return due.length > 0 ? `${Math.min(...due)} seconds left` : '';
}
