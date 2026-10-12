import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';

import { withLocalData } from '@/local-data/access';
import { LocalBackupService } from '@/local-data/backup/service';

export function withBackup<T>(task: (service: LocalBackupService) => Promise<T>): Promise<T> {
  return withLocalData(({ repositories, clock }) => task(new LocalBackupService(
    repositories.backup, (text) => digestStringAsync(CryptoDigestAlgorithm.SHA256, text), clock,
  )));
}
