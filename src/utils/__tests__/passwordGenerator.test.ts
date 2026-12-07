import {
  CHARSETS,
  DEFAULT_GENERATOR_OPTIONS,
  estimateEntropyBits,
  generatePassword,
  randomInt,
  type GeneratorOptions,
} from '../passwordGenerator';

const opts = (o: Partial<GeneratorOptions> = {}): GeneratorOptions => ({ ...DEFAULT_GENERATOR_OPTIONS, ...o });

describe('generatePassword', () => {
  it('menghasilkan panjang yang diminta', () => {
    for (const length of [8, 20, 64]) expect(generatePassword(opts({ length }))).toHaveLength(length);
  });

  it('setiap jenis karakter yang dipilih selalu muncul', () => {
    for (let i = 0; i < 200; i++) {
      const p = generatePassword(opts({ length: 8 }));
      expect(p).toMatch(/[a-z]/);
      expect(p).toMatch(/[A-Z]/);
      expect(p).toMatch(/[0-9]/);
      expect([...p].some((ch) => CHARSETS.symbols.includes(ch))).toBe(true);
    }
  });

  it('hanya memakai jenis karakter yang dipilih', () => {
    for (let i = 0; i < 50; i++) {
      expect(generatePassword(opts({ upper: false, symbols: false }))).toMatch(/^[a-z0-9]+$/);
      expect(generatePassword(opts({ lower: false, upper: false, symbols: false }))).toMatch(/^[0-9]+$/);
    }
  });

  it('menghindari karakter ambigu bila diminta', () => {
    const all = Array.from({ length: 100 }, () => generatePassword(opts({ length: 64 }))).join('');
    expect(all).not.toMatch(/[Il1O0o]/);
  });

  it('menolak opsi tidak valid', () => {
    expect(() => generatePassword(opts({ length: 7 }))).toThrow(/Panjang/);
    expect(() => generatePassword(opts({ length: 65 }))).toThrow(/Panjang/);
    expect(() => generatePassword(opts({ lower: false, upper: false, digits: false, symbols: false }))).toThrow(
      /minimal satu/,
    );
  });

  it('hasil tidak berulang', () => {
    const set = new Set(Array.from({ length: 500 }, () => generatePassword(opts())));
    expect(set.size).toBe(500);
  });

  it('distribusi karakter kira-kira merata', () => {
    const counts: Record<string, number> = {};
    const text = Array.from({ length: 400 }, () => generatePassword(opts({ length: 64, upper: false, symbols: false, avoidAmbiguous: false }))).join('');
    for (const ch of text) counts[ch] = (counts[ch] ?? 0) + 1;
    const values = Object.values(counts);
    expect(values).toHaveLength(36);
    const mean = text.length / 36;
    for (const v of values) expect(Math.abs(v - mean) / mean).toBeLessThan(0.15);
  });
});

describe('randomInt', () => {
  it('menolak nilai yang jatuh di zona bias lalu mencoba lagi', () => {
    // max = 3: limit = floor(2^32/3)*3 = 4294967295 → 0xFFFFFFFF ditolak.
    const seq = [new Uint8Array([255, 255, 255, 255]), new Uint8Array([0, 0, 0, 5])];
    const rand = jest.fn(() => seq.shift()!);
    expect(randomInt(3, rand)).toBe(2);
    expect(rand).toHaveBeenCalledTimes(2);
  });
});

describe('estimateEntropyBits', () => {
  it('menghitung entropi dari ukuran himpunan karakter', () => {
    expect(estimateEntropyBits(opts({ length: 10, lower: false, upper: false, symbols: false, avoidAmbiguous: false }))).toBe(33);
    expect(estimateEntropyBits(opts())).toBeGreaterThan(100);
  });
});
