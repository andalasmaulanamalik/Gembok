import { create } from 'zustand';
import { open, seal } from '@/crypto/aes';
import { utf8Encode, wipe } from '@/crypto/encoding';
import { DecryptionError, WrongPasswordError } from '@/crypto/errors';
import { createVaultKeys, unwrapDek } from '@/crypto/keys';
import * as Entries from '@/db/entries';
import type { Entry, EntryFields, ImportMode, ImportResult } from '@/db/entries';
import {
  getDekCheck,
  getLastBackupAt,
  getLockout,
  getSettingsRaw,
  getWrappedKey,
  isVaultInitialized,
  saveDekCheck,
  saveLastBackupAt,
  saveLockout,
  saveSettingsRaw,
  saveWrappedKey,
} from '@/db/meta';
import type { Db } from '@/db/types';
import type { BiometricVault } from '@/services/biometricTypes';
import { lockoutDurationMs } from '@/utils/lockout';
import { validateNewMasterPassword } from '@/utils/passwordPolicy';
import { BiometricInvalidatedError, LockedOutError } from './errors';
import { DEFAULT_SETTINGS, sanitizeSettings, type Settings } from './settings';

export type VaultStatus = 'loading' | 'uninitialized' | 'locked' | 'unlocked' | 'error';

export type VaultState = {
  status: VaultStatus;
  /** DEK hanya ada di memori selama vault terbuka. */
  dek: Uint8Array | null;
  /** Entri terdekripsi (terurut berdasarkan judul). Kosong saat terkunci. */
  entries: Entry[];
  settings: Settings;
  failedAttempts: number;
  /** Waktu (ms) sampai percobaan password boleh dilakukan lagi. */
  lockoutUntil: number | null;
  lastBackupAt: number | null;
  error: string | null;

  init: () => Promise<void>;
  setup: (password: string, confirm: string) => Promise<void>;
  /** Melempar WrongPasswordError atau LockedOutError. */
  unlock: (password: string) => Promise<void>;
  /** Melempar BiometricInvalidatedError jika kunci biometrik tidak berlaku lagi. */
  unlockWithBiometric: () => Promise<void>;
  lock: () => void;

  addEntry: (fields: EntryFields) => Promise<Entry>;
  updateEntry: (id: string, fields: EntryFields) => Promise<Entry>;
  deleteEntry: (id: string) => Promise<void>;

  /** Masukkan entri hasil dekripsi file backup. */
  importEntries: (items: Entry[], mode: ImportMode) => Promise<ImportResult>;
  /** Catat bahwa backup baru saja diekspor. */
  markBackupDone: () => Promise<void>;

  updateSettings: (patch: Partial<Omit<Settings, 'biometricEnabled'>>) => Promise<void>;
  enableBiometric: () => Promise<void>;
  disableBiometric: () => Promise<void>;
};

export type VaultDeps = {
  getDb: () => Promise<Db>;
  biometric: BiometricVault;
  /** Hanya untuk test: iterasi KDF rendah agar cepat. */
  kdf?: { iterations: number; minIterations: number };
  now?: () => number;
};

const DEK_CHECK_AAD = utf8Encode('gembok:dek-check:v1');
const DEK_CHECK_PLAINTEXT = utf8Encode('gembok');

export function createVaultStore(deps: VaultDeps) {
  const now = deps.now ?? Date.now;

  return create<VaultState>()((set, get) => {
    const requireDek = () => {
      const { status, dek } = get();
      if (status !== 'unlocked' || !dek) throw new Error('Vault terkunci');
      return dek;
    };

    const persistSettings = async (settings: Settings) => {
      await saveSettingsRaw(await deps.getDb(), settings);
      set({ settings });
    };

    const resetLockout = async (db: Db) => {
      if (get().failedAttempts === 0 && get().lockoutUntil === null) return;
      await saveLockout(db, { failedAttempts: 0, lockoutUntil: null });
      set({ failedAttempts: 0, lockoutUntil: null });
    };

    /** Muat entri lalu buka vault. DEK dihapus jika gagal atau vault berubah status di tengah jalan. */
    const openVault = async (db: Db, dek: Uint8Array) => {
      let entries: Entry[];
      try {
        entries = await Entries.listEntries(db, dek);
      } catch (e) {
        wipe(dek);
        throw e;
      }
      if (get().status !== 'locked') {
        wipe(dek);
        return;
      }
      set({ status: 'unlocked', dek, entries });
    };

    return {
      status: 'loading',
      dek: null,
      entries: [],
      settings: DEFAULT_SETTINGS,
      failedAttempts: 0,
      lockoutUntil: null,
      lastBackupAt: null,
      error: null,

      async init() {
        try {
          const db = await deps.getDb();
          const [initialized, rawSettings, lockout, lastBackupAt] = await Promise.all([
            isVaultInitialized(db),
            getSettingsRaw(db),
            getLockout(db),
            getLastBackupAt(db),
          ]);
          set({
            status: initialized ? 'locked' : 'uninitialized',
            settings: sanitizeSettings(rawSettings),
            ...lockout,
            lastBackupAt,
            error: null,
          });
        } catch (e) {
          set({ status: 'error', error: e instanceof Error ? e.message : String(e) });
        }
      },

      async setup(password, confirm) {
        if (get().status !== 'uninitialized') throw new Error('Vault sudah dibuat');
        const problem = validateNewMasterPassword(password, confirm);
        if (problem) throw new Error(problem);

        const db = await deps.getDb();
        if (await isVaultInitialized(db)) throw new Error('Vault sudah dibuat');
        const { dek, wrapped } = await createVaultKeys(password, deps.kdf);
        await saveDekCheck(db, seal(dek, DEK_CHECK_PLAINTEXT, DEK_CHECK_AAD));
        await saveWrappedKey(db, wrapped);
        set({ status: 'unlocked', dek, entries: [] });
      },

      async unlock(password) {
        if (get().status !== 'locked') return;
        const until = get().lockoutUntil;
        if (until !== null && now() < until) throw new LockedOutError(until);

        const db = await deps.getDb();
        const wrapped = await getWrappedKey(db);
        if (!wrapped) throw new Error('Vault belum dibuat');

        let dek: Uint8Array;
        try {
          dek = await unwrapDek(password, wrapped, deps.kdf);
        } catch (e) {
          if (e instanceof WrongPasswordError) {
            const failedAttempts = get().failedAttempts + 1;
            const delay = lockoutDurationMs(failedAttempts);
            const lockoutUntil = delay > 0 ? now() + delay : null;
            await saveLockout(db, { failedAttempts, lockoutUntil });
            set({ failedAttempts, lockoutUntil });
          }
          throw e;
        }

        await resetLockout(db);
        // Vault lama (sebelum ada dek_check) mendapatkannya saat unlock pertama.
        if (!(await getDekCheck(db))) await saveDekCheck(db, seal(dek, DEK_CHECK_PLAINTEXT, DEK_CHECK_AAD));
        await openVault(db, dek);
      },

      async unlockWithBiometric() {
        if (get().status !== 'locked' || !get().settings.biometricEnabled) return;
        const dek = await deps.biometric.loadDek();
        const db = await deps.getDb();
        const check = await getDekCheck(db);

        let valid = false;
        if (dek && check) {
          try {
            open(dek, check, DEK_CHECK_AAD);
            valid = true;
          } catch (e) {
            if (!(e instanceof DecryptionError)) throw e;
          }
        }
        if (!valid) {
          wipe(dek);
          await deps.biometric.clear().catch(() => {});
          await persistSettings({ ...get().settings, biometricEnabled: false });
          throw new BiometricInvalidatedError();
        }

        await resetLockout(db);
        await openVault(db, dek!);
      },

      lock() {
        const { status, dek } = get();
        if (status !== 'unlocked') return;
        wipe(dek);
        set({ status: 'locked', dek: null, entries: [] });
      },

      async addEntry(fields) {
        const dek = requireDek();
        const db = await deps.getDb();
        const entry = await Entries.createEntry(db, dek, Entries.normalizeFields(fields), now());
        set({ entries: Entries.sortEntries([...get().entries, entry]) });
        return entry;
      },

      async updateEntry(id, fields) {
        const dek = requireDek();
        const existing = get().entries.find((e) => e.id === id);
        if (!existing) throw new Error('Entri tidak ditemukan');
        const clean = Entries.normalizeFields(fields);
        const ts = now();
        const db = await deps.getDb();
        await Entries.updateEntry(db, dek, id, clean, ts);
        const updated: Entry = { ...existing, ...clean, updatedAt: ts };
        set({ entries: Entries.sortEntries(get().entries.map((e) => (e.id === id ? updated : e))) });
        return updated;
      },

      async deleteEntry(id) {
        requireDek();
        const db = await deps.getDb();
        await Entries.deleteEntry(db, id);
        set({ entries: get().entries.filter((e) => e.id !== id) });
      },

      async importEntries(items, mode) {
        const dek = requireDek();
        const db = await deps.getDb();
        const result = await Entries.importEntries(db, dek, items, mode);
        set({ entries: await Entries.listEntries(db, dek) });
        return result;
      },

      async markBackupDone() {
        const ts = now();
        await saveLastBackupAt(await deps.getDb(), ts);
        set({ lastBackupAt: ts });
      },

      async updateSettings(patch) {
        await persistSettings(sanitizeSettings({ ...get().settings, ...patch }));
      },

      async enableBiometric() {
        const dek = requireDek();
        if (!(await deps.biometric.isAvailable())) {
          throw new Error('Sidik jari belum tersedia. Daftarkan sidik jari di pengaturan HP terlebih dahulu.');
        }
        await deps.biometric.saveDek(dek);
        await persistSettings({ ...get().settings, biometricEnabled: true });
      },

      async disableBiometric() {
        await deps.biometric.clear();
        await persistSettings({ ...get().settings, biometricEnabled: false });
      },
    };
  });
}

export type VaultStore = ReturnType<typeof createVaultStore>;
