import { useAiSettingsStore, type AiSettings } from '@/store/ai-settings';

/**
 * AI provider port (spec §55, ADR-010). A replaceable stateless relay, or —
 * in this personal app — the owner's own key kept in the device keystore,
 * turns (system, input) into JSON. Everything the model returns is validated
 * by local deterministic code and nothing is written before the user confirms.
 */
export interface StructuredModel {
  generateStructuredJson(system: string, input: string): Promise<string>;
}

export class AiUnavailableError extends Error {
  readonly code = 'ai_unavailable';

  constructor(message = 'The planning assistant is unavailable. You can still plan manually.') {
    super(message);
    this.name = 'AiUnavailableError';
  }
}

export class AiNotConfiguredError extends AiUnavailableError {
  readonly reason = 'not_configured';

  constructor() {
    super('The planning assistant is not set up on this device. You can still plan manually.');
    this.name = 'AiNotConfiguredError';
  }
}

export class InvalidAiProposalError extends Error {
  readonly code = 'invalid_proposal';

  constructor(message: string) {
    super(message);
    this.name = 'InvalidAiProposalError';
  }
}

const RELAY_TIMEOUT_MS = 30_000;

type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

function secureRelayBaseUrl(baseUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new AiUnavailableError();
  }
  const loopback = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '[::1]';
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && loopback)) {
    throw new AiUnavailableError();
  }
  return parsed.toString().replace(/\/+$/, '');
}

/**
 * HTTP adapter for the stateless relay contract in docs/api/ai-relay.md:
 * `POST {base}/v1/structured-json {system, input}` → `{ "json": "<string>" }`.
 */
export function createRelayModel(
  baseUrl: string,
  fetchImpl: FetchLike = (input, init) => fetch(input, init),
): StructuredModel {
  const endpoint = `${secureRelayBaseUrl(baseUrl)}/v1/structured-json`;
  return {
    async generateStructuredJson(system, input) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), RELAY_TIMEOUT_MS);
      let response: Response;
      try {
        response = await fetchImpl(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ system, input }),
          signal: controller.signal,
        });
      } catch {
        throw new AiUnavailableError();
      } finally {
        clearTimeout(timeout);
      }
      if (!response.ok) throw new AiUnavailableError();
      const body = (await response.json().catch(() => null)) as { json?: unknown } | null;
      if (typeof body?.json === 'string') return body.json;
      if (body?.json && typeof body.json === 'object') return JSON.stringify(body.json);
      throw new InvalidAiProposalError('Model returned invalid JSON');
    },
  };
}

const DIRECT_TIMEOUT_MS = 60_000;
const KEY_REJECTED = 'The AI service rejected the key or the model name. Check them in AI settings.';

/** The JSON object in a chat reply, without Markdown fences or text around it. */
export function extractJsonObject(content: string): string {
  const start = content.indexOf('{');
  const end = content.lastIndexOf('}');
  if (start < 0 || end <= start) throw new InvalidAiProposalError('Model returned invalid JSON');
  return content.slice(start, end + 1);
}

/**
 * Direct OpenAI-compatible chat completions with the owner's own key
 * (decision 2026-10-16, personal app; e.g. Xiaomi MiMo). Same contract as the
 * relay: the reply is only a JSON proposal that local code validates.
 */
export function createDirectModel(
  settings: AiSettings,
  fetchImpl: FetchLike = (input, init) => fetch(input, init),
): StructuredModel {
  const endpoint = `${secureRelayBaseUrl(settings.baseUrl)}/chat/completions`;
  return {
    async generateStructuredJson(system, input) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), DIRECT_TIMEOUT_MS);
      let response: Response;
      try {
        response = await fetchImpl(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${settings.apiKey}`,
          },
          body: JSON.stringify({
            model: settings.model,
            messages: [
              { role: 'system', content: system },
              { role: 'user', content: input },
            ],
          }),
          signal: controller.signal,
        });
      } catch {
        throw new AiUnavailableError();
      } finally {
        clearTimeout(timeout);
      }
      if ([400, 401, 403, 404].includes(response.status)) throw new AiUnavailableError(KEY_REJECTED);
      if (!response.ok) throw new AiUnavailableError();
      const body = (await response.json().catch(() => null)) as
        | { choices?: { message?: { content?: unknown } }[] }
        | null;
      const content = body?.choices?.[0]?.message?.content;
      if (typeof content !== 'string') throw new InvalidAiProposalError('Model returned invalid JSON');
      return extractJsonObject(content);
    },
  };
}

/** Relay configured at build time; absent means AI is simply not offered. */
export function configuredRelayUrl(): string | null {
  const value = process.env.EXPO_PUBLIC_AI_RELAY_URL?.trim();
  return value ? value : null;
}

/** A relay set at build time wins; otherwise the owner's own key, if they entered one. */
export function getPlanningModel(): StructuredModel {
  const relayUrl = configuredRelayUrl();
  if (relayUrl) return createRelayModel(relayUrl);
  const settings = useAiSettingsStore.getState().settings;
  if (settings) return createDirectModel(settings);
  return {
    generateStructuredJson: async () => {
      throw new AiNotConfiguredError();
    },
  };
}
