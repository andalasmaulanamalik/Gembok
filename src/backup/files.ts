import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { autoLock } from '@/services/autoLock';
import { MAX_BACKUP_BYTES } from './format';

const MIME = 'application/octet-stream';

/** Pembatalan dialog sistem oleh pengguna — tidak perlu ditampilkan sebagai error. */
export function isCancel(e: unknown): boolean {
  return e instanceof Error && /cancel/i.test(e.message);
}

/** Simpan file backup ke folder pilihan pengguna (Storage Access Framework). */
export async function saveBackupToFolder(name: string, content: string): Promise<void> {
  // Pemilih folder membuat aplikasi sementara ke background — jangan dikunci.
  await autoLock.suppress(async () => {
    const dir = await Directory.pickDirectoryAsync();
    const file = dir.createFile(name, MIME);
    await file.write(content);
  });
}

/** Bagikan file backup lewat share sheet (Drive, WhatsApp, email, dll.). */
export async function shareBackup(name: string, content: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Fitur berbagi tidak tersedia di perangkat ini');
  const file = new File(Paths.cache, name);
  try {
    if (file.exists) file.delete();
    file.create();
    await file.write(content);
    await autoLock.suppress(() =>
      Sharing.shareAsync(file.uri, { mimeType: MIME, dialogTitle: 'Simpan atau kirim backup Gembok' }),
    );
  } finally {
    // Jangan tinggalkan salinan di cache (meski isinya terenkripsi).
    if (file.exists) file.delete();
  }
}

/** Pilih & baca file backup. `null` jika dibatalkan. */
export async function pickBackupFile(): Promise<{ name: string; text: string } | null> {
  const result = await autoLock.suppress(() =>
    DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false }),
  );
  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  const file = new File(asset.uri);
  try {
    if ((asset.size ?? file.size ?? 0) > MAX_BACKUP_BYTES) throw new Error('File terlalu besar untuk backup Gembok');
    return { name: asset.name, text: await file.text() };
  } finally {
    if (file.exists) file.delete();
  }
}
