/** "hari ini", "kemarin", "3 hari lalu", … untuk pengingat backup. */
export function relativeDays(ts: number, now = Date.now()): string {
  const day = 24 * 60 * 60 * 1000;
  const start = (t: number) => new Date(new Date(t).toDateString()).getTime();
  const diff = Math.round((start(now) - start(ts)) / day);
  if (diff <= 0) return 'hari ini';
  if (diff === 1) return 'kemarin';
  if (diff < 30) return `${diff} hari lalu`;
  const months = Math.floor(diff / 30);
  return months < 12 ? `${months} bulan lalu` : 'lebih dari setahun lalu';
}

export function daysSince(ts: number, now = Date.now()): number {
  return Math.floor((now - ts) / (24 * 60 * 60 * 1000));
}
