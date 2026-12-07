export type Strength = { score: 0 | 1 | 2 | 3 | 4; label: string };

const LABELS = ['Sangat lemah', 'Lemah', 'Cukup', 'Kuat', 'Sangat kuat'] as const;

/**
 * Perkiraan kekuatan password dari panjang & ragam karakter (bit entropi kasar),
 * dengan penalti untuk karakter yang berulang. Hanya untuk umpan balik di UI.
 */
export function passwordStrength(pw: string): Strength {
  if (!pw) return { score: 0, label: LABELS[0] };
  let pool = 0;
  if (/[a-z]/.test(pw)) pool += 26;
  if (/[A-Z]/.test(pw)) pool += 26;
  if (/[0-9]/.test(pw)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(pw)) pool += 32;
  const unique = new Set(pw).size;
  const effectiveLength = Math.min(pw.length, unique * 2);
  const bits = effectiveLength * Math.log2(Math.max(pool, 1));
  const score = bits < 28 ? 0 : bits < 40 ? 1 : bits < 60 ? 2 : bits < 80 ? 3 : 4;
  return { score, label: LABELS[score] };
}
