import { lockoutDurationMs } from '../lockout';

describe('lockoutDurationMs', () => {
  it('jadwal jeda', () => {
    expect([1, 2, 3, 4].map(lockoutDurationMs)).toEqual([0, 0, 0, 0]);
    expect(lockoutDurationMs(5)).toBe(30_000);
    expect(lockoutDurationMs(6)).toBe(60_000);
    expect(lockoutDurationMs(7)).toBe(120_000);
    expect(lockoutDurationMs(50)).toBe(60 * 60_000);
  });
});
