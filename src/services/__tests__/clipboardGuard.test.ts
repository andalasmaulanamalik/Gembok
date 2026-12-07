import { createClipboardGuard } from '../clipboardGuard';

function fakeClipboard() {
  const state = { value: '', readable: true, lastOptions: undefined as unknown };
  return {
    state,
    api: {
      setStringAsync: jest.fn(async (t: string, o?: unknown) => {
        state.value = t;
        state.lastOptions = o;
        return true;
      }),
      getStringAsync: jest.fn(async () => (state.readable ? state.value : '')),
    },
  };
}

const flush = () => new Promise((r) => jest.requireActual<typeof import('timers')>('timers').setImmediate(r));

describe('clipboardGuard', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('menyalin dengan tanda sensitif secara default', async () => {
    const { api, state } = fakeClipboard();
    const g = createClipboardGuard({ clipboard: api, clearAfterMs: 30_000 });
    await g.copy('rahasia');
    expect(state.value).toBe('rahasia');
    expect(state.lastOptions).toEqual({ android: { isSensitive: true } });
  });

  it('mengosongkan clipboard setelah 30 detik', async () => {
    const { api, state } = fakeClipboard();
    const g = createClipboardGuard({ clipboard: api, clearAfterMs: 30_000 });
    await g.copy('rahasia');
    jest.advanceTimersByTime(29_999);
    await flush();
    expect(state.value).toBe('rahasia');
    jest.advanceTimersByTime(1);
    await flush();
    expect(state.value).toBe('');
    expect(g.hasPending()).toBe(false);
  });

  it('tidak menghapus jika pengguna sudah menyalin hal lain', async () => {
    const { api, state } = fakeClipboard();
    const g = createClipboardGuard({ clipboard: api, clearAfterMs: 1000 });
    await g.copy('rahasia');
    state.value = 'teks lain dari aplikasi lain';
    jest.advanceTimersByTime(1000);
    await flush();
    expect(state.value).toBe('teks lain dari aplikasi lain');
  });

  it('tetap menghapus jika clipboard tidak bisa dibaca (background Android)', async () => {
    const { api, state } = fakeClipboard();
    const g = createClipboardGuard({ clipboard: api, clearAfterMs: 1000 });
    await g.copy('rahasia');
    state.readable = false;
    jest.advanceTimersByTime(1000);
    await flush();
    expect(state.value).toBe('');
  });

  it('salinan baru me-reset timer', async () => {
    const { api, state } = fakeClipboard();
    const g = createClipboardGuard({ clipboard: api, clearAfterMs: 1000 });
    await g.copy('satu');
    jest.advanceTimersByTime(800);
    await g.copy('dua');
    jest.advanceTimersByTime(800);
    await flush();
    expect(state.value).toBe('dua');
    jest.advanceTimersByTime(200);
    await flush();
    expect(state.value).toBe('');
  });

  it('clearIfDue hanya menghapus setelah tenggat lewat', async () => {
    let t = 0;
    const { api, state } = fakeClipboard();
    const g = createClipboardGuard({ clipboard: api, clearAfterMs: 1000, now: () => t });
    await g.copy('rahasia');
    t = 500;
    await g.clearIfDue();
    expect(state.value).toBe('rahasia');
    t = 1000;
    await g.clearIfDue();
    expect(state.value).toBe('');
  });

  it('clearNow menghapus seketika', async () => {
    const { api, state } = fakeClipboard();
    const g = createClipboardGuard({ clipboard: api });
    await g.copy('rahasia');
    await g.clearNow();
    expect(state.value).toBe('');
  });
});
