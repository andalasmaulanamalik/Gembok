import { randomBytes } from '@/crypto/random';

export const CHARSETS = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?/~',
} as const;

/** Karakter yang mudah tertukar saat dibaca/diketik ulang. */
const AMBIGUOUS = new Set('Il1O0o|`\'"'.split(''));

export type GeneratorOptions = {
  length: number;
  lower: boolean;
  upper: boolean;
  digits: boolean;
  symbols: boolean;
  avoidAmbiguous: boolean;
};

export const MIN_LENGTH = 8;
export const MAX_LENGTH = 64;

export const DEFAULT_GENERATOR_OPTIONS: GeneratorOptions = {
  length: 20,
  lower: true,
  upper: true,
  digits: true,
  symbols: true,
  avoidAmbiguous: true,
};

/** Bilangan bulat acak seragam di [0, max) dengan rejection sampling (tanpa bias modulo). */
export function randomInt(max: number, rand: (n: number) => Uint8Array = randomBytes): number {
  if (!Number.isInteger(max) || max <= 0 || max > 2 ** 32) throw new Error('max tidak valid');
  const limit = Math.floor(2 ** 32 / max) * max;
  for (;;) {
    const b = rand(4);
    const x = ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0;
    if (x < limit) return x % max;
  }
}

function classesFor(opts: GeneratorOptions): string[] {
  const keys = (['lower', 'upper', 'digits', 'symbols'] as const).filter((k) => opts[k]);
  return keys.map((k) => {
    const chars = CHARSETS[k].split('');
    return (opts.avoidAmbiguous ? chars.filter((ch) => !AMBIGUOUS.has(ch)) : chars).join('');
  });
}

/**
 * Buat password acak dari CSPRNG. Setiap jenis karakter yang dipilih dijamin
 * muncul minimal sekali, lalu urutannya diacak (Fisher–Yates).
 */
export function generatePassword(opts: GeneratorOptions, rand?: (n: number) => Uint8Array): string {
  if (!Number.isInteger(opts.length) || opts.length < MIN_LENGTH || opts.length > MAX_LENGTH) {
    throw new Error(`Panjang password harus ${MIN_LENGTH}–${MAX_LENGTH}`);
  }
  const classes = classesFor(opts);
  if (classes.length === 0) throw new Error('Pilih minimal satu jenis karakter');

  const pool = classes.join('');
  const out = classes.map((set) => set[randomInt(set.length, rand)]);
  while (out.length < opts.length) out.push(pool[randomInt(pool.length, rand)]);

  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1, rand);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.join('');
}

/** Perkiraan entropi (bit) untuk ditampilkan ke pengguna. */
export function estimateEntropyBits(opts: GeneratorOptions): number {
  const pool = classesFor(opts).join('').length;
  return pool > 0 ? Math.floor(opts.length * Math.log2(pool)) : 0;
}
