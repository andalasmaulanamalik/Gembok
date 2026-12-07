/** Terlalu banyak percobaan password salah; tunggu sampai `until`. */
export class LockedOutError extends Error {
  constructor(public readonly until: number) {
    super('Terlalu banyak percobaan. Coba lagi nanti.');
    this.name = 'LockedOutError';
  }
}

/** Kunci biometrik tidak bisa dipakai lagi (mis. sidik jari di HP berubah). */
export class BiometricInvalidatedError extends Error {
  constructor() {
    super('Sidik jari di perangkat berubah. Masuk dengan master password, lalu aktifkan sidik jari lagi.');
    this.name = 'BiometricInvalidatedError';
  }
}
