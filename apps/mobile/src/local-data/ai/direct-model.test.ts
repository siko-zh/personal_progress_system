import { useAiSettingsStore } from '@/store/ai-settings';
import { AiNotConfiguredError, AiUnavailableError, createDirectModel, extractJsonObject, getPlanningModel } from './model';

const SETTINGS = { apiKey: 'test-key', baseUrl: 'https://api.example.test/v1/', model: 'mimo-test' };

function reply(status: number, body: unknown) {
  return jest.fn(async () => new Response(JSON.stringify(body), { status }));
}

describe('own-key AI model', () => {
  afterEach(() => useAiSettingsStore.setState({ settings: null }));

  it('calls OpenAI-compatible chat completions with the key and returns the JSON object', async () => {
    const fetchImpl = reply(200, { choices: [{ message: { content: 'Sure:\n```json\n{"title": "Read"}\n```' } }] });

    const json = await createDirectModel(SETTINGS, fetchImpl).generateStructuredJson('system prompt', 'user text');

    expect(json).toBe('{"title": "Read"}');
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.example.test/v1/chat/completions');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer test-key' });
    expect(JSON.parse(init.body as string)).toEqual({
      model: 'mimo-test',
      messages: [
        { role: 'system', content: 'system prompt' },
        { role: 'user', content: 'user text' },
      ],
    });
  });

  it('explains a rejected key or model and refuses plain http', async () => {
    await expect(
      createDirectModel(SETTINGS, reply(401, { error: 'bad key' })).generateStructuredJson('s', 'i'),
    ).rejects.toThrow('rejected the key or the model name');
    await expect(
      createDirectModel(SETTINGS, reply(500, {})).generateStructuredJson('s', 'i'),
    ).rejects.toBeInstanceOf(AiUnavailableError);
    expect(() => createDirectModel({ ...SETTINGS, baseUrl: 'http://api.example.test/v1' })).toThrow(AiUnavailableError);
    expect(() => extractJsonObject('no json here')).toThrow('invalid JSON');
  });

  it('uses the saved key only when no relay is configured', async () => {
    await expect(getPlanningModel().generateStructuredJson('s', 'i')).rejects.toBeInstanceOf(AiNotConfiguredError);

    useAiSettingsStore.setState({ settings: SETTINGS });
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockImplementation(
      async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"ok":true}' } }] }), { status: 200 }),
    );
    try {
      await expect(getPlanningModel().generateStructuredJson('s', 'i')).resolves.toBe('{"ok":true}');
      expect(fetchSpy).toHaveBeenCalledWith('https://api.example.test/v1/chat/completions', expect.anything());
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
