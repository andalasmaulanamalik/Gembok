import { useEffect, useState } from 'react';

/** Sisa detik sampai `until` (ms epoch), diperbarui tiap detik. 0 jika sudah lewat/null. */
export function useCountdown(until: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until) return;
    const t = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= until) clearInterval(t);
    }, 250);
    return () => clearInterval(t);
  }, [until]);
  return until ? Math.max(0, Math.ceil((until - now) / 1000)) : 0;
}
