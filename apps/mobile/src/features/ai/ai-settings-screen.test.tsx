import { act, fireEvent, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';

import { useAiSettingsStore } from '@/store/ai-settings';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
import { AiSettingsScreen } from './ai-settings-screen';

jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

function answer(status: number, body: unknown) {
  return jest.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify(body), { status }));
}

describe('AiSettingsScreen', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
    useAiSettingsStore.setState({ settings: null });
    jest.clearAllMocks();
  });

  it('checks the key with one request, keeps it in secure storage and never shows it again', async () => {
    const fetchSpy = answer(200, { choices: [{ message: { content: '{"ok": true}' } }] });
    const { findByTestId, findByText } = await renderWithClient(<AiSettingsScreen />);

    const keyField = await findByTestId('ai-settings-key');
    await act(async () => fireEvent.changeText(keyField, 'my-secret-key'));
    await act(async () => fireEvent.press(await findByTestId('ai-settings-save')));

    expect(await findByText('The AI assistant is on.')).toBeOnTheScreen();
    expect(fetchSpy).toHaveBeenCalledWith('https://api.xiaomimimo.com/v1/chat/completions', expect.anything());
    expect(useAiSettingsStore.getState().settings).toEqual({
      apiKey: 'my-secret-key',
      baseUrl: 'https://api.xiaomimimo.com/v1',
      model: 'mimo-v2.6-pro',
    });
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('pps.aiSettings', expect.stringContaining('my-secret-key'));
    expect(await findByTestId('ai-settings-key')).toHaveProp('value', '');
    fetchSpy.mockRestore();
  });

  it('keeps nothing when the service rejects the key, and explains it in Russian', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    const fetchSpy = answer(401, { error: 'invalid key' });
    const { findByTestId } = await renderWithClient(<AiSettingsScreen />);

    const keyField = await findByTestId('ai-settings-key');
    await act(async () => fireEvent.changeText(keyField, 'wrong-key'));
    await act(async () => fireEvent.press(await findByTestId('ai-settings-save')));

    expect(await findByTestId('ai-settings-error')).toHaveTextContent('Сервис AI не принял ключ или имя модели. Проверьте их в настройках AI.');
    expect(useAiSettingsStore.getState().settings).toBeNull();
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('turns AI off by removing the saved key', async () => {
    useAiSettingsStore.setState({ settings: { apiKey: 'k', baseUrl: 'https://api.xiaomimimo.com/v1', model: 'm' } });
    const { findByTestId } = await renderWithClient(<AiSettingsScreen />);

    await act(async () => fireEvent.press(await findByTestId('ai-settings-remove')));

    await waitFor(() => expect(useAiSettingsStore.getState().settings).toBeNull());
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('pps.aiSettings');
  });
});
