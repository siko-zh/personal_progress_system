import { fireEvent, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { withLocalData } from '@/local-data/access';
import { setupTestLocalData } from '@/local-data/testing/native-mock';
import { createTestLocalData } from '@/local-data/testing/test-local-data';
import { LocalBackupService } from '@/local-data/backup/service';
import { useLocaleStore } from '@/store/locale';
import { useThemeStore } from '@/store/theme';
import { renderWithClient } from '@/testing/render';
import { DataSettingsScreen } from './data-settings-screen';

const mockPick = jest.fn();
const mockSave = jest.fn();
const mockReplace = jest.fn();
jest.mock('./file-transfer', () => ({ backupFiles: { pick: (...args: unknown[]) => mockPick(...args), save: (...args: unknown[]) => mockSave(...args) } }));
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: mockReplace, back: jest.fn() }) }));
jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: async (_algorithm: string, text: string) => jest.requireActual('node:crypto').createHash('sha256').update(text, 'utf8').digest('hex'),
}));
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(async () => null), setItemAsync: jest.fn(async () => undefined) }));

async function backupFile() {
  const data = await createTestLocalData({ now: '2026-10-12T10:00:00.000Z', locale: 'ru' });
  await data.repositories.planning.createGoal({ title: 'Imported goal' });
  const digest = async (text: string): Promise<string> => jest.requireActual('node:crypto').createHash('sha256').update(text, 'utf8').digest('hex');
  const service = new LocalBackupService(data.repositories.backup, digest, data.clock);
  return { name: 'my-backup.json', text: await service.export('1.0.0', 'dark') };
}

describe('backup settings', () => {
  beforeEach(async () => {
    mockPick.mockReset(); mockSave.mockReset(); mockReplace.mockReset();
    mockSave.mockResolvedValue(undefined);
    const data = await setupTestLocalData();
    await data.repositories.planning.createGoal({ title: 'Keep me' });
    useLocaleStore.setState({ locale: 'en' }); useThemeStore.setState({ mode: 'system' });
  });

  it('exports a valid self-contained JSON file without network requests', async () => {
    const screen = await renderWithClient(<DataSettingsScreen />);
    await fireEvent.press(screen.getByTestId('backup-export'));
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    const [name, text] = mockSave.mock.calls[0];
    expect(name).toMatch(/^pps-backup-.*\.json$/);
    expect(JSON.parse(text)).toMatchObject({ format: 'pps-backup', schema_version: 1 });
    expect(text).toContain('Keep me');
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('picker cancel and preview cancel leave data unchanged; confirmation starts disabled', async () => {
    mockPick.mockResolvedValueOnce(null).mockResolvedValueOnce(await backupFile());
    const screen = await renderWithClient(<DataSettingsScreen />);
    await fireEvent.press(screen.getByTestId('backup-import'));
    await waitFor(() => expect(screen.queryByTestId('backup-confirmation')).toBeNull());
    await fireEvent.press(screen.getByTestId('backup-import'));
    expect(await screen.findByText('Backup preview')).toBeOnTheScreen();
    expect(screen.getByTestId('backup-confirm')).toBeDisabled();
    expect(screen.getByText('Records: 1')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('backup-cancel'));
    expect((await withLocalData(({ repositories }) => repositories.planning.listGoals()))[0].title).toBe('Keep me');
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('restores only after explicit acknowledgement and invalidates old query caches', async () => {
    mockPick.mockResolvedValueOnce(await backupFile());
    const screen = await renderWithClient(<DataSettingsScreen />);
    screen.client.setQueryData(['goals'], [{ title: 'Old cached data' }]);
    await fireEvent.press(screen.getByTestId('backup-import'));
    expect(await screen.findByText('Backup preview')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('backup-understand'));
    await fireEvent.press(screen.getByTestId('backup-confirm'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/(tabs)/profile'));
    expect((await withLocalData(({ repositories }) => repositories.planning.listGoals()))[0].title).toBe('Imported goal');
    expect(useLocaleStore.getState().locale).toBe('ru');
    expect(useThemeStore.getState().mode).toBe('dark');
    expect(screen.client.getQueryData(['goals'])).toBeUndefined();
  });

  it('refuses corrupt files and preserves the existing plan', async () => {
    mockPick.mockResolvedValueOnce({ name: 'bad.json', text: '{bad' });
    const screen = await renderWithClient(<DataSettingsScreen />);
    await fireEvent.press(screen.getByTestId('backup-import'));
    expect(await screen.findByText('Choose a valid PPS JSON backup.')).toBeOnTheScreen();
    expect(screen.queryByTestId('backup-confirmation')).toBeNull();
    expect((await withLocalData(({ repositories }) => repositories.planning.listGoals()))[0].title).toBe('Keep me');
  });

  it('delete cancel leaves data; confirmed deletion returns to optional onboarding', async () => {
    const screen = await renderWithClient(<DataSettingsScreen />);
    await fireEvent.press(screen.getByTestId('backup-delete'));
    expect(screen.getByTestId('backup-confirm')).toBeDisabled();
    await fireEvent.press(screen.getByTestId('backup-cancel'));
    expect((await withLocalData(({ repositories }) => repositories.planning.listGoals()))[0].title).toBe('Keep me');
    await fireEvent.press(screen.getByTestId('backup-delete'));
    // A copy is offered right inside the warning, before anything is deleted.
    await fireEvent.press(screen.getByTestId('backup-save-copy-first'));
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('backup-confirmation')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('backup-understand'));
    await fireEvent.press(screen.getByTestId('backup-confirm'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/onboarding'));
    expect(await withLocalData(({ repositories }) => repositories.planning.listGoals())).toEqual([]);
    expect((await withLocalData(({ repositories }) => repositories.workspace.get()))?.onboardingCompletedAt).toBeNull();
  });

  it('shows a localized active-session error without exporting or deleting anything', async () => {
    await withLocalData(({ repositories }) => repositories.tracking.startSession({ title: 'Active' }));
    useLocaleStore.setState({ locale: 'ru' });
    const screen = await renderWithClient(<DataSettingsScreen />);
    await fireEvent.press(screen.getByTestId('backup-export'));
    expect(await screen.findByText('Завершите или отмените текущую сессию перед управлением копиями.')).toBeOnTheScreen();
    expect(mockSave).not.toHaveBeenCalled();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it.each(['en', 'ru'] as const)('exposes localized destructive-action semantics and keeps cancel safe in %s', async (locale) => {
    useLocaleStore.setState({ locale });
    const screen = await renderWithClient(<DataSettingsScreen />);
    await fireEvent.press(screen.getByTestId('backup-delete'));
    const checkbox = screen.getByRole('checkbox');
    expect(checkbox.props.accessibilityState).toMatchObject({ checked: false, disabled: false });
    expect(checkbox).not.toBeChecked();
    expect(checkbox.props.accessibilityLabel).toBe(locale === 'ru'
      ? 'Я понимаю, что текущие локальные данные будут заменены или удалены.'
      : 'I understand that my current local data will be replaced or deleted.');
    expect(screen.getByTestId('backup-confirm')).toBeDisabled();
    await fireEvent.press(checkbox);
    expect(screen.getByRole('checkbox').props.accessibilityState.checked).toBe(true);
    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(screen.getByTestId('backup-confirm')).toBeEnabled();
    await fireEvent.press(screen.getByTestId('backup-cancel'));
    expect((await withLocalData(({ repositories }) => repositories.planning.listGoals()))[0].title).toBe('Keep me');
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('toggles acknowledgement with Space on web without scrolling or repeated toggles', async () => {
    const platform = jest.replaceProperty(Platform, 'OS', 'web');
    try {
      const screen = await renderWithClient(<DataSettingsScreen />);
      await fireEvent.press(screen.getByTestId('backup-delete'));
      const preventDefault = jest.fn();
      await fireEvent(screen.getByRole('checkbox'), 'keyDown', { key: ' ', preventDefault });
      expect(preventDefault).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('checkbox')).toBeChecked();
      expect(screen.getByTestId('backup-confirm')).toBeEnabled();
      await fireEvent(screen.getByRole('checkbox'), 'keyDown', { key: ' ', repeat: true, preventDefault });
      expect(screen.getByRole('checkbox')).toBeChecked();
      await fireEvent(screen.getByRole('checkbox'), 'keyDown', { key: 'Spacebar', preventDefault });
      expect(screen.getByRole('checkbox')).not.toBeChecked();
      expect(screen.getByTestId('backup-confirm')).toBeDisabled();
      await fireEvent.press(screen.getByTestId('backup-cancel'));
      expect((await withLocalData(({ repositories }) => repositories.planning.listGoals()))[0].title).toBe('Keep me');
    } finally {
      platform.restore();
    }
  });
});
