import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { BackupError, MAX_BACKUP_BYTES } from '@/local-data/backup/schema';
import type { BackupFileTransfer } from './file-transfer.types';

export const backupFiles: BackupFileTransfer = {
  async pick() {
    const result = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain'], multiple: false, copyToCacheDirectory: true });
    if (result.canceled) return null;
    const asset = result.assets[0];
    const file = new File(asset.uri);
    try {
      if ((asset.size ?? file.size) > MAX_BACKUP_BYTES) throw new BackupError('invalid_backup', 'The backup exceeds the safe file size.');
      return { name: asset.name, text: await file.text() };
    } finally {
      // Only the picker-created cache copy, never the original document.
      if (file.uri.startsWith(Paths.cache.uri) && file.exists) file.delete();
    }
  },
  async save(name, text) {
    if (!await Sharing.isAvailableAsync()) throw new BackupError('backup_transfer', 'File sharing is unavailable on this device. No data was changed.');
    const file = new File(Paths.cache, name);
    try {
      file.create({ overwrite: true });
      file.write(text);
      await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'PPS backup' });
    } finally {
      if (file.exists) file.delete();
    }
  },
};
