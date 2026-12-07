import { passwordStrength } from '../passwordStrength';

describe('passwordStrength', () => {
  it('menilai dari panjang & ragam karakter', () => {
    expect(passwordStrength('').score).toBe(0);
    expect(passwordStrength('abc').score).toBe(0);
    expect(passwordStrength('kucing12').score).toBeLessThanOrEqual(2);
    expect(passwordStrength('kuda-laut-biru-77').score).toBeGreaterThanOrEqual(3);
    expect(passwordStrength('Wq7#nE4vR!kZ2pTs').score).toBe(4);
  });
  it('karakter berulang tidak dihitung sebagai kuat', () => {
    expect(passwordStrength('aaaaaaaaaaaaaaaaaaaa').score).toBe(0);
  });
  it('memberi label', () => {
    expect(passwordStrength('Wq7#nE4vR!kZ2pTs').label).toBe('Sangat kuat');
  });
});
