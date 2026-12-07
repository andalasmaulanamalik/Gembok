export const MIN_MASTER_PASSWORD_LENGTH = 8;

/** Validasi master password baru. Mengembalikan pesan error, atau null jika valid. */
export function validateNewMasterPassword(password: string, confirm: string): string | null {
  if (password.trim().length === 0) return 'Master password tidak boleh kosong';
  if ([...password].length < MIN_MASTER_PASSWORD_LENGTH) {
    return `Master password minimal ${MIN_MASTER_PASSWORD_LENGTH} karakter`;
  }
  if (password !== confirm) return 'Konfirmasi password tidak sama';
  return null;
}
