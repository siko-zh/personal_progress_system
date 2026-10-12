export const TEST_RELAY_URL = 'https://relay.test';
export const TEST_RELAY_ENDPOINT = `${TEST_RELAY_URL}/v1/structured-json`;

export type RelayRequest = { system: string; input: string };

/**
 * Configures the optional AI relay for one test and answers its requests.
 * The handler returns the model JSON (object or raw string). jest/setup.js
 * clears the relay URL after every test.
 */
export function mockAiRelay(handler: (request: RelayRequest) => unknown): jest.Mock {
  process.env.EXPO_PUBLIC_AI_RELAY_URL = TEST_RELAY_URL;
  const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
    if (url !== TEST_RELAY_ENDPOINT || init?.method !== 'POST') {
      throw new TypeError('Network request failed');
    }
    const result = await handler(JSON.parse(String(init.body)) as RelayRequest);
    return {
      ok: true,
      status: 200,
      json: async () => ({ json: typeof result === 'string' ? result : JSON.stringify(result) }),
    } as Response;
  });
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}
