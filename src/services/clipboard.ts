import * as Clipboard from 'expo-clipboard';
import { AppState } from 'react-native';
import { createClipboardGuard } from './clipboardGuard';

export const clipboardGuard = createClipboardGuard({ clipboard: Clipboard });

// Timer bisa tertunda saat aplikasi di background; cek lagi ketika kembali aktif.
AppState.addEventListener('change', (state) => {
  if (state === 'active') void clipboardGuard.clearIfDue();
});
