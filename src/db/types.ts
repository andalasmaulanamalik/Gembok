/**
 * Subset API expo-sqlite yang dipakai aplikasi. Dengan antarmuka ini,
 * lapisan DB bisa diuji di Node (node:sqlite) tanpa perangkat.
 */
export type SqlValue = string | number | null | Uint8Array;

export interface Db {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, ...params: SqlValue[]): Promise<{ changes: number }>;
  getFirstAsync<T>(source: string, ...params: SqlValue[]): Promise<T | null>;
  getAllAsync<T>(source: string, ...params: SqlValue[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}
