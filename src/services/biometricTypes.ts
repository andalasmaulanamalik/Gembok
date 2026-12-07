/** Penyimpanan DEK yang dilindungi biometrik (Android Keystore lewat SecureStore). */
export interface BiometricVault {
  /** HP punya sensor biometrik dan sudah ada sidik jari terdaftar. */
  isAvailable(): Promise<boolean>;
  /** Simpan DEK (meminta autentikasi biometrik di Android). */
  saveDek(dek: Uint8Array): Promise<void>;
  /**
   * Ambil DEK (menampilkan prompt biometrik).
   * - `null`: tidak ada / kunci sudah tidak berlaku (sidik jari berubah).
   * - melempar: pengguna membatalkan atau autentikasi gagal.
   */
  loadDek(): Promise<Uint8Array | null>;
  clear(): Promise<void>;
}
