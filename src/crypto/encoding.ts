import { NativeBuffer } from './native';

export function utf8Encode(text: string): Uint8Array {
  return new Uint8Array(NativeBuffer.from(text, 'utf8'));
}

export function utf8Decode(bytes: Uint8Array): string {
  return NativeBuffer.from(bytes).toString('utf8');
}

export function toBase64(bytes: Uint8Array): string {
  return NativeBuffer.from(bytes).toString('base64');
}

export function fromBase64(b64: string): Uint8Array {
  return new Uint8Array(NativeBuffer.from(b64, 'base64'));
}

/** Timpa isi buffer dengan nol (best effort; JS tidak menjamin tidak ada salinan lain). */
export function wipe(bytes: Uint8Array | null | undefined): void {
  bytes?.fill(0);
}
