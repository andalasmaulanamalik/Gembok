import { relativeDays } from '../relativeDays';

describe('relativeDays', () => {
  const now = new Date(2026, 11, 7, 15, 0).getTime();
  it('hari ini / kemarin / N hari / bulan', () => {
    expect(relativeDays(new Date(2026, 11, 7, 1, 0).getTime(), now)).toBe('hari ini');
    expect(relativeDays(new Date(2026, 11, 6, 23, 0).getTime(), now)).toBe('kemarin');
    expect(relativeDays(new Date(2026, 11, 4).getTime(), now)).toBe('3 hari lalu');
    expect(relativeDays(new Date(2026, 9, 1).getTime(), now)).toBe('2 bulan lalu');
  });
});
