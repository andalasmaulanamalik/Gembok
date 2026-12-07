/** Tag autentikasi GCM tidak valid: kunci salah atau data rusak/diubah. */
export class DecryptionError extends Error {
  constructor(message = 'Dekripsi gagal: kunci salah atau data rusak') {
    super(message);
    this.name = 'DecryptionError';
  }
}

/** Master password salah (DEK tidak bisa dibuka). */
export class WrongPasswordError extends Error {
  constructor() {
    super('Master password salah');
    this.name = 'WrongPasswordError';
  }
}

export class UnsupportedFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsupportedFormatError';
  }
}
