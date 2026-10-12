/**
 * AI provider port (spec §55, ADR-010). The app never holds a provider key:
 * an optional, replaceable stateless relay turns (system, input) into JSON.
 * Everything the model returns is validated by local deterministic code and
 * nothing is written before the user confirms.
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

/** Relay configured at build time; absent means AI is simply not offered. */
export function configuredRelayUrl(): string | null {
  const value = process.env.EXPO_PUBLIC_AI_RELAY_URL?.trim();
  return value ? value : null;
}

export function getPlanningModel(): StructuredModel {
  const relayUrl = configuredRelayUrl();
  if (!relayUrl) {
    return {
      generateStructuredJson: async () => {
        throw new AiNotConfiguredError();
      },
    };
  }
  return createRelayModel(relayUrl);
}
