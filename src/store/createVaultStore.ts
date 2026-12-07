import { create } from 'zustand';
import { open, seal } from '@/crypto/aes';
import { utf8Encode, wipe } from '@/crypto/encoding';
import { DecryptionError, WrongPasswordError } from '@/crypto/errors';
import { createVaultKeys, unwrapDek } from '@/crypto/keys';
import * as Entries from '@/db/entries';
import type { Entry, EntryFields, ImportMode, ImportResult } from '@/db/entries';
import * as Profiles from '@/db/profiles';
import type { Profile, ProfileFields } from '@/db/profiles';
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
  /** Profil terdekripsi (Saya, Pacar, …), urut sesuai waktu dibuat. Kosong saat terkunci. */
  profiles: Profile[];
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

  addProfile: (fields: ProfileFields) => Promise<Profile>;
  updateProfile: (id: string, fields: ProfileFields) => Promise<Profile>;
  /** Hapus profil beserta semua akunnya. Profil terakhir tidak bisa dihapus. */
  deleteProfile: (id: string) => Promise<void>;

  /** Masukkan profil & entri hasil dekripsi file backup. */
  importBackup: (contents: { profiles: Profile[]; entries: Entry[] }, mode: ImportMode) => Promise<ImportResult>;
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

    /**
     * Pastikan ada minimal satu profil ("Saya") dan setiap entri punya profil yang valid.
     * Entri dari versi sebelum fitur profil otomatis masuk ke profil pertama.
     */
    const ensureProfiles = async (db: Db, dek: Uint8Array, profiles: Profile[], entries: Entry[]) => {
      if (profiles.length === 0) {
        profiles = [await Profiles.createProfile(db, dek, Profiles.DEFAULT_PROFILE, now())];
      }
      const valid = new Set(profiles.map((p) => p.id));
      entries = await Entries.assignOrphans(db, dek, entries, valid, profiles[0].id);
      return { profiles, entries };
    };

    /** Muat profil & entri lalu buka vault. DEK dihapus jika gagal atau vault berubah status di tengah jalan. */
    const openVault = async (db: Db, dek: Uint8Array) => {
      let data: { profiles: Profile[]; entries: Entry[] };
      try {
        data = await ensureProfiles(
          db,
          dek,
          await Profiles.listProfiles(db, dek),
          await Entries.listEntries(db, dek),
        );
      } catch (e) {
        wipe(dek);
        throw e;
      }
      if (get().status !== 'locked') {
        wipe(dek);
        return;
      }
      set({ status: 'unlocked', dek, ...data });
    };

    const requireProfile = (profileId: string) => {
      if (!get().profiles.some((p) => p.id === profileId)) throw new Error('Profil tidak ditemukan');
    };

    return {
      status: 'loading',
      dek: null,
      entries: [],
      profiles: [],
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
        const profile = await Profiles.createProfile(db, dek, Profiles.DEFAULT_PROFILE, now());
        set({ status: 'unlocked', dek, entries: [], profiles: [profile] });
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
        set({ status: 'locked', dek: null, entries: [], profiles: [] });
      },

      async addEntry(fields) {
        const dek = requireDek();
        // Tanpa profil eksplisit → profil pertama (mis. "Saya").
        const clean = Entries.normalizeFields({ ...fields, profileId: fields.profileId || get().profiles[0]?.id || '' });
        requireProfile(clean.profileId);
        const db = await deps.getDb();
        const entry = await Entries.createEntry(db, dek, clean, now());
        set({ entries: Entries.sortEntries([...get().entries, entry]) });
        return entry;
      },

      async updateEntry(id, fields) {
        const dek = requireDek();
        const existing = get().entries.find((e) => e.id === id);
        if (!existing) throw new Error('Entri tidak ditemukan');
        const clean = Entries.normalizeFields({ ...fields, profileId: fields.profileId || existing.profileId });
        requireProfile(clean.profileId);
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

      async addProfile(fields) {
        const dek = requireDek();
        const db = await deps.getDb();
        const profile = await Profiles.createProfile(db, dek, Profiles.normalizeProfile(fields), now());
        set({ profiles: Profiles.sortProfiles([...get().profiles, profile]) });
        return profile;
      },

      async updateProfile(id, fields) {
        const dek = requireDek();
        const existing = get().profiles.find((p) => p.id === id);
        if (!existing) throw new Error('Profil tidak ditemukan');
        const clean = Profiles.normalizeProfile(fields);
        const ts = now();
        await Profiles.updateProfile(await deps.getDb(), dek, id, clean, ts);
        const updated: Profile = { ...existing, ...clean, updatedAt: ts };
        set({ profiles: get().profiles.map((p) => (p.id === id ? updated : p)) });
        return updated;
      },

      async deleteProfile(id) {
        requireDek();
        const { profiles, entries } = get();
        if (!profiles.some((p) => p.id === id)) throw new Error('Profil tidak ditemukan');
        if (profiles.length <= 1) throw new Error('Minimal harus ada satu profil');
        const owned = entries.filter((e) => e.profileId === id).map((e) => e.id);
        const db = await deps.getDb();
        await db.withTransactionAsync(async () => {
          await Entries.deleteEntriesOfProfile(db, owned);
          await Profiles.deleteProfile(db, id);
        });
        set({
          profiles: get().profiles.filter((p) => p.id !== id),
          entries: get().entries.filter((e) => e.profileId !== id),
        });
      },

      async importBackup(contents, mode) {
        const dek = requireDek();
        const db = await deps.getDb();
        let result!: ImportResult;
        // Restore ke HP baru: profil bawaan yang masih kosong diganti profil dari backup,
        // supaya tidak muncul dua profil "Saya".
        const local = get();
        const emptyDefault =
          mode === 'merge' &&
          contents.profiles.length > 0 &&
          local.profiles.length === 1 &&
          local.entries.length === 0 &&
          !contents.profiles.some((p) => p.id === local.profiles[0].id)
            ? local.profiles[0].id
            : null;
        await db.withTransactionAsync(async () => {
          if (emptyDefault) await Profiles.deleteProfile(db, emptyDefault);
          await Profiles.importProfiles(db, dek, contents.profiles, mode);
          let profiles = await Profiles.listProfiles(db, dek);
          if (profiles.length === 0) {
            profiles = [await Profiles.createProfile(db, dek, Profiles.DEFAULT_PROFILE, now())];
          }
          const valid = new Set(profiles.map((p) => p.id));
          // Backup lama (tanpa profil) → masuk ke profil pertama.
          result = await Entries.importEntries(db, dek, contents.entries, mode, profiles[0].id, valid, true);
        });
        const data = await ensureProfiles(
          db,
          dek,
          await Profiles.listProfiles(db, dek),
          await Entries.listEntries(db, dek),
        );
        set(data);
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
