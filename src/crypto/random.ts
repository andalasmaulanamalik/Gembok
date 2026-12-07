import { NativeCrypto } from './native';

/** Byte acak dari CSPRNG sistem. */
export function randomBytes(length: number): Uint8Array {
  return new Uint8Array(NativeCrypto.randomBytes(length));
}
