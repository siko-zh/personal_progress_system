import { configuredRelayUrl } from '@/local-data/ai/model';
import { useAiSettingsStore } from '@/store/ai-settings';

/**
 * AI entry points are offered only when a relay is configured or the owner
 * entered their own key (spec §0.6). Without either, the manual flows stay
 * the whole product, not a failure state. A hook, so screens show AI as soon
 * as a key is saved.
 */
export function useAiAssistantAvailable(): boolean {
  const hasKey = useAiSettingsStore((state) => state.settings !== null);
  return hasKey || configuredRelayUrl() !== null;
}
