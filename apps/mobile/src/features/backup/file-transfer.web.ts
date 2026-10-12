import { BackupError, MAX_BACKUP_BYTES } from '@/local-data/backup/schema';
import type { BackupFileTransfer } from './file-transfer.types';

/** Browser QA adapter. Native always uses the system document/share APIs. */
export const backupFiles: BackupFileTransfer = {
  pick: () => new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.style.display = 'none';
    const finish = () => input.remove();
    input.oncancel = () => { finish(); resolve(null); };
    input.onchange = async () => {
      try {
        const file = input.files?.[0];
        if (!file) { resolve(null); return; }
        if (file.size > MAX_BACKUP_BYTES) throw new BackupError('invalid_backup', 'The backup exceeds the safe file size.');
        resolve({ name: file.name, text: await file.text() });
      } catch (error) { reject(error); } finally { finish(); }
    };
    document.body.appendChild(input);
    input.click();
  }),
  async save(name, text) {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
