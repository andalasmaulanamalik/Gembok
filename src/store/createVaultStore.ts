import { create } from 'zustand';
import { wipe } from '@/crypto/encoding';
import { createVaultKeys, unwrapDek } from '@/crypto/keys';
import * as Entries from '@/db/entries';
import type { Entry, EntryFields } from '@/db/entries';
import { getWrappedKey, isVaultInitialized, saveWrappedKey } from '@/db/meta';
import type { Db } from '@/db/types';
import { validateNewMasterPassword } from '@/utils/passwordPolicy';

export type VaultStatus = 'loading' | 'uninitialized' | 'locked' | 'unlocked' | 'error';

export type VaultState = {
  status: VaultStatus;
  /** DEK hanya ada di memori selama vault terbuka. */
  dek: Uint8Array | null;
  /** Entri terdekripsi (terurut berdasarkan judul). Kosong saat terkunci. */
  entries: Entry[];
  error: string | null;
  /** Baca status awal dari database. */
  init: () => Promise<void>;
  /** Buat vault baru dengan master password, lalu langsung terbuka. */
  setup: (password: string, confirm: string) => Promise<void>;
  /** Buka vault. Melempar WrongPasswordError jika password salah. */
  unlock: (password: string) => Promise<void>;
  /** Kunci vault, hapus DEK dan entri dari memori. */
  lock: () => void;
  addEntry: (fields: EntryFields) => Promise<Entry>;
  updateEntry: (id: string, fields: EntryFields) => Promise<Entry>;
  deleteEntry: (id: string) => Promise<void>;
};

export type VaultDeps = {
  getDb: () => Promise<Db>;
  /** Hanya untuk test: iterasi KDF rendah agar cepat. */
  kdf?: { iterations: number; minIterations: number };
  now?: () => number;
};

export function createVaultStore(deps: VaultDeps) {
  const now = deps.now ?? Date.now;

  return create<VaultState>()((set, get) => {
    /** DEK aktif; melempar jika vault terkunci. */
    const requireDek = () => {
      const { status, dek } = get();
      if (status !== 'unlocked' || !dek) throw new Error('Vault terkunci');
      return dek;
    };

    return {
      status: 'loading',
      dek: null,
      entries: [],
      error: null,

      async init() {
        try {
          const db = await deps.getDb();
          set({ status: (await isVaultInitialized(db)) ? 'locked' : 'uninitialized', error: null });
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
        await saveWrappedKey(db, wrapped);
        set({ status: 'unlocked', dek, entries: [] });
      },

      async unlock(password) {
        if (get().status !== 'locked') return;
        const db = await deps.getDb();
        const wrapped = await getWrappedKey(db);
        if (!wrapped) throw new Error('Vault belum dibuat');
        const dek = await unwrapDek(password, wrapped, deps.kdf);
        let entries: Entry[];
        try {
          entries = await Entries.listEntries(db, dek);
        } catch (e) {
          wipe(dek);
          throw e;
        }
        // Kalau vault dikunci/diubah saat KDF berjalan, buang hasilnya.
        if (get().status !== 'locked') {
          wipe(dek);
          return;
        }
        set({ status: 'unlocked', dek, entries });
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
    };
  });
}

export type VaultStore = ReturnType<typeof createVaultStore>;
