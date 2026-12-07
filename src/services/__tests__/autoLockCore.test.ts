import { createAutoLockCore } from '../autoLockCore';

function setup(settings = { autoLockMinutes: 5, backgroundLockSeconds: 0 }) {
  const clock = { t: 0 };
  const state = { unlocked: true };
  const lock = jest.fn(() => {
    state.unlocked = false;
  });
  const core = createAutoLockCore({
    now: () => clock.t,
    isUnlocked: () => state.unlocked,
    lock,
    getSettings: () => settings,
  });
  return { core, clock, state, lock, settings };
}

describe('autoLockCore', () => {
  it('langsung terkunci saat ke background (default)', () => {
    const { core, lock } = setup();
    core.onAppStateChange('background');
    expect(lock).toHaveBeenCalledTimes(1);
  });

  it('dengan jeda 30 detik: kembali sebelum 30 detik tetap terbuka', () => {
    const { core, clock, lock } = setup({ autoLockMinutes: 5, backgroundLockSeconds: 30 });
    core.onAppStateChange('background');
    clock.t += 29_000;
    core.onAppStateChange('active');
    expect(lock).not.toHaveBeenCalled();
  });

  it('dengan jeda 30 detik: kembali setelah 30 detik terkunci', () => {
    const { core, clock, lock } = setup({ autoLockMinutes: 5, backgroundLockSeconds: 30 });
    core.onAppStateChange('background');
    clock.t += 30_000;
    core.onAppStateChange('active');
    expect(lock).toHaveBeenCalledTimes(1);
  });

  it('terkunci setelah tidak ada aktivitas sesuai menit yang dipilih', () => {
    const { core, clock, lock } = setup({ autoLockMinutes: 1, backgroundLockSeconds: 0 });
    clock.t = 59_000;
    core.check();
    expect(lock).not.toHaveBeenCalled();
    clock.t = 60_000;
    core.check();
    expect(lock).toHaveBeenCalledTimes(1);
  });

  it('aktivitas mereset hitungan tidak aktif', () => {
    const { core, clock, lock } = setup({ autoLockMinutes: 1, backgroundLockSeconds: 0 });
    clock.t = 50_000;
    core.onActivity();
    clock.t = 100_000;
    core.check();
    expect(lock).not.toHaveBeenCalled();
    clock.t = 110_000;
    core.check();
    expect(lock).toHaveBeenCalled();
  });

  it('dialog sistem (suppress) tidak memicu kunci', async () => {
    const { core, lock } = setup();
    await core.suppress(async () => {
      core.onAppStateChange('background');
      core.onAppStateChange('active');
    });
    expect(lock).not.toHaveBeenCalled();
  });

  it('setelah suppress selesai, background kembali mengunci', async () => {
    const { core, lock } = setup();
    await core.suppress(async () => {});
    core.onAppStateChange('background');
    expect(lock).toHaveBeenCalledTimes(1);
  });

  it('suppress tetap dilepas walau task gagal', async () => {
    const { core, lock } = setup();
    await expect(core.suppress(async () => Promise.reject(new Error('x')))).rejects.toThrow('x');
    core.onAppStateChange('background');
    expect(lock).toHaveBeenCalled();
  });

  it('tidak memanggil lock jika vault sudah terkunci', () => {
    const { core, state, lock } = setup();
    state.unlocked = false;
    core.onAppStateChange('background');
    core.check();
    expect(lock).not.toHaveBeenCalled();
  });

  it('pengecekan tidak aktif dilewati saat aplikasi di background', () => {
    const { core, clock, lock } = setup({ autoLockMinutes: 1, backgroundLockSeconds: 60 });
    core.onAppStateChange('background');
    clock.t = 59_000;
    core.check();
    expect(lock).not.toHaveBeenCalled();
  });
});
