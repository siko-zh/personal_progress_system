import { BackupError, MAX_BACKUP_BYTES } from '@/local-data/backup/schema';
import { backupFiles } from './file-transfer';

const mockPick = jest.fn();
const mockShare = jest.fn();
const mockAvailable = jest.fn();
const mockFiles: { uri: string; size: number; exists: boolean; create: jest.Mock; write: jest.Mock; text: jest.Mock; delete: jest.Mock }[] = [];
jest.mock('expo-document-picker', () => ({ getDocumentAsync: (...args: unknown[]) => mockPick(...args) }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: () => mockAvailable(), shareAsync: (...args: unknown[]) => mockShare(...args) }));
jest.mock('expo-file-system', () => ({
  Paths: { cache: { uri: 'file:///cache/' } },
  File: class {
    uri: string; size = 10; exists = true;
    create = jest.fn(); write = jest.fn(); text = jest.fn(async () => '{"backup":true}'); delete = jest.fn();
    constructor(...args: ({ uri: string } | string)[]) { this.uri = args.map((value) => typeof value === 'string' ? value : value.uri).join(''); mockFiles.push(this); }
  },
}));

describe('native backup file transfer', () => {
  beforeEach(() => {
    mockFiles.length = 0; mockPick.mockReset(); mockShare.mockReset(); mockAvailable.mockReset();
    mockAvailable.mockResolvedValue(true); mockShare.mockResolvedValue(undefined);
  });
  it('uses the system share sheet and removes its temporary JSON file after completion', async () => {
    await backupFiles.save('backup.json', '{"saved":true}');
    expect(mockFiles[0].write).toHaveBeenCalledWith('{"saved":true}');
    expect(mockShare).toHaveBeenCalledWith('file:///cache/backup.json', expect.objectContaining({ mimeType: 'application/json' }));
    expect(mockFiles[0].delete).toHaveBeenCalledTimes(1);
  });
  it('cleans up temporary data even when native sharing fails', async () => {
    mockShare.mockRejectedValue(new Error('Sharing failed'));
    await expect(backupFiles.save('backup.json', '{}')).rejects.toThrow('Sharing failed');
    expect(mockFiles[0].delete).toHaveBeenCalledTimes(1);
  });
  it('reports unavailable sharing without writing a file', async () => {
    mockAvailable.mockResolvedValue(false);
    await expect(backupFiles.save('backup.json', '{}')).rejects.toBeInstanceOf(BackupError);
    expect(mockFiles).toHaveLength(0);
  });
  it('reads the selected cache copy, cleans it up and leaves the original document outside cache intact', async () => {
    mockPick.mockResolvedValueOnce({ canceled: false, assets: [{ name: 'backup.json', uri: 'file:///cache/picked.json', size: 10 }] });
    expect(await backupFiles.pick()).toEqual({ name: 'backup.json', text: '{"backup":true}' });
    expect(mockFiles[0].delete).toHaveBeenCalledTimes(1);
    mockPick.mockResolvedValueOnce({ canceled: false, assets: [{ name: 'original.json', uri: 'file:///documents/original.json', size: 10 }] });
    await backupFiles.pick();
    expect(mockFiles[1].delete).not.toHaveBeenCalled();
    expect(mockPick).toHaveBeenCalledWith(expect.objectContaining({ copyToCacheDirectory: true, multiple: false }));
  });
  it('rejects oversized files before reading and cleans the cache copy', async () => {
    mockPick.mockResolvedValueOnce({ canceled: false, assets: [{ name: 'large.json', uri: 'file:///cache/large.json', size: MAX_BACKUP_BYTES + 1 }] });
    await expect(backupFiles.pick()).rejects.toMatchObject({ code: 'invalid_backup' });
    expect(mockFiles[0].text).not.toHaveBeenCalled();
    expect(mockFiles[0].delete).toHaveBeenCalledTimes(1);
  });
  it('picker cancellation does not read, write or delete anything', async () => {
    mockPick.mockResolvedValueOnce({ canceled: true });
    expect(await backupFiles.pick()).toBeNull();
    expect(mockFiles).toHaveLength(0);
  });
});
