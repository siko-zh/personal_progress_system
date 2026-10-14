import { configuredRelayUrl } from '@/local-data/ai/model';

/**
 * AI entry points are offered only when a relay is configured (spec §0.6).
 * Without one the manual flows stay the whole product, not a failure state.
 */
export function aiAssistantAvailable(): boolean {
  return configuredRelayUrl() !== null;
}
