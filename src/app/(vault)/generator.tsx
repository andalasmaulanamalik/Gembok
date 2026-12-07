import { ToastAndroid } from 'react-native';
import { PasswordGenerator } from '@/components/PasswordGenerator';
import { Screen } from '@/components/Screen';
import { clipboardGuard } from '@/services/clipboard';
import { DEFAULT_CLEAR_AFTER_MS } from '@/services/clipboardGuard';

export default function GeneratorScreen() {
  return (
    <Screen withHeader>
      <PasswordGenerator
        primaryLabel="Salin password"
        onPrimary={async (pw) => {
          await clipboardGuard.copy(pw, { sensitive: true });
          ToastAndroid.show(`Disalin · dihapus dalam ${DEFAULT_CLEAR_AFTER_MS / 1000} detik`, ToastAndroid.SHORT);
        }}
      />
    </Screen>
  );
}
