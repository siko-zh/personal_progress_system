import { useRouter } from 'expo-router';
import { useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { SheetScreen } from '@/components/ui/sheet';
import { TextField } from '@/components/ui/text-field';
import { errorMessage, t, useTranslation } from '@/lib/i18n';
import { createDirectModel } from '@/local-data/ai/model';
import { DEFAULT_AI_BASE_URL, DEFAULT_AI_MODEL, useAiSettingsStore } from '@/store/ai-settings';

const PING_SYSTEM = 'Reply with exactly this JSON object and nothing else: {"ok": true}';

/**
 * The owner's own AI key (decision 2026-10-16, personal app). The key is
 * checked with one tiny request before it is kept, and it is never shown again.
 */
export function AiSettingsScreen() {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const router = useRouter();
  const saved = useAiSettingsStore((state) => state.settings);
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState(saved?.baseUrl ?? DEFAULT_AI_BASE_URL);
  const [model, setModel] = useState(saved?.model ?? DEFAULT_AI_MODEL);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const onSave = async () => {
    const key = apiKey.trim() || saved?.apiKey;
    if (!key) {
      setError(t('Enter your API key.'));
      return;
    }
    const settings = { apiKey: key, baseUrl: baseUrl.trim(), model: model.trim() };
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      JSON.parse(await createDirectModel(settings).generateStructuredJson(PING_SYSTEM, 'ping'));
      await useAiSettingsStore.getState().save(settings);
      setApiKey('');
      setNotice(t('The AI assistant is on.'));
    } catch (failure) {
      setError(failure instanceof Error ? errorMessage(failure) : t('Request failed'));
    } finally {
      setBusy(false);
    }
  };

  const onRemove = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await useAiSettingsStore.getState().clear();
      setNotice(t('The key was removed. AI is off.'));
    } catch (failure) {
      setError(failure instanceof Error ? errorMessage(failure) : t('Request failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SheetScreen
      eyebrow={t('AI assistant')}
      title={t('Your own AI key')}
      description={t('The key stays on this phone in its secure storage: not in the code, the backup or anywhere else. AI requests go straight to this service; your local data stays on the device.')}
      testID="ai-settings"
      footer={
        <>
          <Button title={t('Check and save')} onPress={() => void onSave()} loading={busy} fullWidth testID="ai-settings-save" />
          {saved ? (
            <Button title={t('Turn off and remove the key')} variant="dangerGhost" onPress={() => void onRemove()} disabled={busy} fullWidth testID="ai-settings-remove" />
          ) : null}
          <Button title={t('Close')} variant="ghost" onPress={() => router.back()} fullWidth />
        </>
      }>
      <TextField
        label={t('API key')}
        value={apiKey}
        onChangeText={setApiKey}
        placeholder={saved ? t('Saved. Enter a new key to replace it') : 'sk-…'}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        testID="ai-settings-key"
      />
      <TextField label={t('Service address')} value={baseUrl} onChangeText={setBaseUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" testID="ai-settings-url" />
      <TextField
        label={t('Model')}
        value={model}
        onChangeText={setModel}
        hint={t('The exact model name from your provider console, e.g. mimo-v2.6-pro')}
        autoCapitalize="none"
        autoCorrect={false}
        testID="ai-settings-model"
      />
      {error ? <ThemedText variant="small" color="statusError" accessibilityLiveRegion="polite" testID="ai-settings-error">{error}</ThemedText> : null}
      {notice ? <ThemedText variant="small" color="statusSuccess" accessibilityLiveRegion="polite" testID="ai-settings-notice">{notice}</ThemedText> : null}
    </SheetScreen>
  );
}
