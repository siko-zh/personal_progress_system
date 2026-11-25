import type { LocalHabit } from '../planning';
import {
  AiNotConfiguredError,
  AiUnavailableError,
  createRelayModel,
  getPlanningModel,
  InvalidAiProposalError,
  type StructuredModel,
} from './model';
import {
  proposeHabitChange,
  validateAssistantRoute,
  selectHabitsForPlan,
  validateAvailabilityProposal,
  validateHabitChange,
  validateHabitProposal,
  validatePlanSelection,
} from './proposals';

const habit: LocalHabit = {
  id: 'habit-1',
  workspaceId: 'workspace-1',
  goalId: null,
  areaId: null,
  title: 'Java',
  description: null,
  measurementType: 'TIME',
  frequencyType: 'DAILY',
  frequencyConfig: null,
  normalTarget: 60,
  minimumTarget: 20,
  targetUnit: 'MINUTES',
  preferredTimeWindows: '[]',
  avoidTimeWindows: '[]',
  priority: 'MEDIUM',
  active: true,
  createdAt: '2026-09-01T00:00:00.000Z',
  updatedAt: '2026-09-01T00:00:00.000Z',
};

const areas = [
  { id: 'area-spring', title: 'Spring Boot' },
  { id: 'area-english', title: 'English' },
];

describe('AI proposal validation on device', () => {
  it('normalizes a habit proposal and matches the area locally', () => {
    const proposal = validateHabitProposal(
      JSON.stringify({
        intent: {
          title: '  Учить Spring  ',
          measurementType: 'time',
          normalTarget: 60,
          minimumTarget: 20,
          frequency: { type: 'times_per_week', value: 3 },
        },
        suggestedArea: 'spring',
      }),
      areas,
    );

    expect(proposal).toEqual({
      title: 'Учить Spring',
      measurementType: 'TIME',
      frequencyType: 'TIMES_PER_WEEK',
      frequencyValue: 3,
      normalTarget: 60,
      minimumTarget: 20,
      targetUnit: 'MINUTES',
      areaId: 'area-spring',
      areaTitle: 'Spring Boot',
      suggestedAreaTitle: 'spring',
      warnings: [],
    });
  });

  it('matches suggestedTrack against active tracks for v3.2+ workspaces (FIX003)', () => {
    const proposal = validateHabitProposal(
      JSON.stringify({
        intent: {
          title: 'Speak English',
          measurementType: 'TIME',
          normalTarget: 30,
          frequency: { type: 'DAILY' },
        },
        suggestedTrack: 'english',
      }),
      [],
      [{ id: 'goal-en', title: 'English' }],
    );

    expect(proposal).toMatchObject({
      goalId: 'goal-en',
      goalTitle: 'English',
      areaId: null,
      warnings: [],
    });
  });

  it.each([
    ['not json', 'Model returned invalid JSON'],
    [JSON.stringify({ intent: null }), 'No clear habit found in the message'],
    [JSON.stringify({ intent: { title: 'X', measurementType: 'SLEEP', frequency: { type: 'DAILY' } } }), 'Unknown measurementType'],
    [JSON.stringify({ intent: { title: 'X', measurementType: 'TIME', frequency: { type: 'TIMES_PER_WEEK' } } }), 'Frequency value is required'],
    [JSON.stringify({ intent: { title: 'X', measurementType: 'TIME', normalTarget: 20.5, frequency: { type: 'DAILY' } } }), "Field 'normalTarget' must be a positive number"],
    [JSON.stringify({ intent: { title: 'X', measurementType: 'TIME', normalTarget: 20, minimumTarget: 60, frequency: { type: 'DAILY' } } }), 'minimumTarget must not exceed normalTarget'],
  ])('rejects an invalid habit proposal: %s', (raw, message) => {
    expect(() => validateHabitProposal(raw, areas)).toThrow(message);
  });

  it('keeps an unmatched area as a warning instead of inventing one', () => {
    const proposal = validateHabitProposal(
      JSON.stringify({
        intent: { title: 'Run', measurementType: 'BOOLEAN', frequency: { type: 'DAILY' } },
        suggestedArea: 'Fitness',
      }),
      areas,
    );

    expect(proposal).toMatchObject({ areaId: null, targetUnit: null, frequencyValue: 1 });
    expect(proposal.warnings).toEqual([
      "Area 'Fitness' was not found; the habit can be created without an area",
    ]);
  });

  it('validates availability windows and never invents an end time', () => {
    const proposal = validateAvailabilityProposal(
      JSON.stringify({
        available: [{ dayOfWeek: 1, startTime: '13:00', endTime: '18:00' }],
        fixed: [{ dayOfWeek: 1, startTime: '19:00:00', endTime: '21:00' }],
        constraints: ['tired after training'],
      }),
    );

    expect(proposal.available).toEqual([{ dayOfWeek: 1, startTime: '13:00', endTime: '18:00', title: null }]);
    expect(proposal.fixed).toEqual([{ dayOfWeek: 1, startTime: '19:00', endTime: '21:00', title: '' }]);
    expect(proposal.warnings).toEqual(['Fixed entry without a title was kept with an empty label']);
    expect(() =>
      validateAvailabilityProposal(JSON.stringify({ available: [{ dayOfWeek: 1, startTime: '14:00' }] })),
    ).toThrow("must have 'endTime'");
    expect(() =>
      validateAvailabilityProposal(JSON.stringify({ avoid: [{ dayOfWeek: 8, startTime: '09:00', endTime: '10:00' }] })),
    ).toThrow('dayOfWeek between 1 and 7');
    expect(() =>
      validateAvailabilityProposal(JSON.stringify({ preferred: [{ dayOfWeek: 2, startTime: '18:00', endTime: '09:00' }] })),
    ).toThrow('Window end must be after window start');
  });

  it('turns a habit change into a validated diff without applying it', () => {
    const valid = validateHabitChange(JSON.stringify({ changes: { normalTarget: 90, priority: 'high' } }), habit);
    const invalid = validateHabitChange(
      JSON.stringify({ changes: { minimumTarget: 120, goalId: 'other', normalTarget: -5 } }),
      habit,
    );

    expect(valid).toMatchObject({
      changes: { normalTarget: 90, priority: 'HIGH' },
      validationResult: { valid: true, errors: [] },
      beforeSnapshot: { normalTarget: 60, priority: 'MEDIUM' },
      afterSnapshot: { normalTarget: 90, priority: 'HIGH' },
    });
    expect(invalid.validationResult).toEqual({
      valid: false,
      errors: [
        "Unknown field: 'goalId'",
        "Field 'normalTarget' must be a positive number",
        'minimumTarget must not exceed normalTarget',
      ],
    });
    expect(validateHabitChange(JSON.stringify({ changes: {} }), habit).validationResult.valid).toBe(false);
  });

  it('rejects malformed recurrence and window JSON in a habit change', () => {
    const proposal = validateHabitChange(
      JSON.stringify({
        changes: {
          frequencyConfig: JSON.stringify({ times: 2.5 }),
          preferredTimeWindows: JSON.stringify({ start: '09:00' }),
        },
      }),
      habit,
    );

    expect(proposal.validationResult).toEqual({
      valid: false,
      errors: [
        "Field 'frequencyConfig' must contain a positive integer 'times'",
        "Field 'preferredTimeWindows' must contain a JSON array",
      ],
    });
  });

  it('accepts only known, distinct habit ids for a plan request', () => {
    expect(validatePlanSelection(JSON.stringify({ habitIds: ['a'], interpretation: 'Java today' }), ['a', 'b'])).toEqual({
      habitIds: ['a'],
      interpretation: 'Java today',
    });
    expect(() => validatePlanSelection(JSON.stringify({ habitIds: ['z'], interpretation: 'x' }), ['a'])).toThrow(
      'unknown or inactive habit',
    );
    expect(() => validatePlanSelection(JSON.stringify({ habitIds: ['a', 'a'], interpretation: 'x' }), ['a', 'b'])).toThrow(
      'more than once',
    );
    expect(() => validatePlanSelection(JSON.stringify({ habitIds: [], interpretation: 'x' }), ['a'])).toThrow(
      'No existing habits clearly match',
    );
  });

  it.each([
    { measurementType: 'BOOLEAN' },
    { measurementType: 'COUNT' },
    { frequencyType: 'TIMES_PER_WEEK' },
    { preferredTimeWindows: '[{"dayOfWeek":9,"startTime":"11:00","endTime":"10:00"}]' },
  ])('rejects incoherent final habit configurations: %j', (changes) => {
    expect(validateHabitChange(JSON.stringify({ changes }), habit).validationResult.valid).toBe(false);
  });

  it('sends only the minimal context to the model', async () => {
    const calls: { system: string; input: string }[] = [];
    const model: StructuredModel = {
      generateStructuredJson: async (system, input) => {
        calls.push({ system, input });
        return calls.length === 1
          ? JSON.stringify({ changes: { normalTarget: 90 } })
          : JSON.stringify({ habitIds: ['habit-1'], interpretation: 'Java' });
      },
    };

    await proposeHabitChange(model, habit, 'Make it 90 minutes');
    await selectHabitsForPlan(model, 'Plan Java', { startDate: '2026-09-21', days: 1 }, [habit]);

    expect(JSON.parse(calls[0].input)).toEqual({
      habit: {
        title: 'Java',
        measurementType: 'TIME',
        frequencyType: 'DAILY',
        normalTarget: 60,
        minimumTarget: 20,
        targetUnit: 'MINUTES',
        priority: 'MEDIUM',
      },
      request: 'Make it 90 minutes',
    });
    expect(calls[0].system).not.toContain('Java');
    expect(JSON.parse(calls[1].input).availableHabits).toEqual([
      expect.objectContaining({ id: 'habit-1', title: 'Java' }),
    ]);
    expect(calls[1].input).not.toContain('workspace-1');
  });
});

describe('AI relay adapter', () => {
  const originalRelay = process.env.EXPO_PUBLIC_AI_RELAY_URL;

  afterEach(() => {
    if (originalRelay === undefined) delete process.env.EXPO_PUBLIC_AI_RELAY_URL;
    else process.env.EXPO_PUBLIC_AI_RELAY_URL = originalRelay;
  });

  it('is unavailable until a relay is configured', async () => {
    delete process.env.EXPO_PUBLIC_AI_RELAY_URL;

    await expect(getPlanningModel().generateStructuredJson('s', 'i')).rejects.toBeInstanceOf(
      AiNotConfiguredError,
    );
  });

  it('posts system and input to the stateless relay contract', async () => {
    const fetchMock = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ json: '{"ok":true}' }),
    }) as Response);
    const model = createRelayModel('https://relay.example/', fetchMock);

    await expect(model.generateStructuredJson('system', 'input')).resolves.toBe('{"ok":true}');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://relay.example/v1/structured-json',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ system: 'system', input: 'input' }) }),
    );
  });

  it('maps relay failures to an unavailable state and bad bodies to invalid proposals', async () => {
    const failing = createRelayModel('https://relay.example', async () => ({ ok: false, status: 503 }) as Response);
    const offline = createRelayModel('https://relay.example', async () => {
      throw new TypeError('Network request failed');
    });
    const malformed = createRelayModel('https://relay.example', async () => ({
      ok: true,
      status: 200,
      json: async () => ({ text: 'hello' }),
    }) as Response);

    await expect(failing.generateStructuredJson('s', 'i')).rejects.toBeInstanceOf(AiUnavailableError);
    await expect(offline.generateStructuredJson('s', 'i')).rejects.toBeInstanceOf(AiUnavailableError);
    await expect(malformed.generateStructuredJson('s', 'i')).rejects.toBeInstanceOf(InvalidAiProposalError);
  });

  it('requires HTTPS except for a loopback development relay', () => {
    expect(() => createRelayModel('http://relay.example')).toThrow(AiUnavailableError);
    expect(() => createRelayModel('file:///tmp/relay')).toThrow(AiUnavailableError);
    expect(() => createRelayModel('http://127.0.0.1:8787')).not.toThrow();
  });
});

describe('assistant routing', () => {
  it('accepts only known actions and a change of a habit that exists', () => {
    const ids = ['habit-1'];
    expect(validateAssistantRoute('{"action":"plan","horizonDays":7}', ids)).toEqual({ action: 'plan', habitId: null, horizonDays: 7 });
    expect(validateAssistantRoute('{"action":"CREATE_HABIT","horizonDays":3}', ids)).toEqual({ action: 'create_habit', habitId: null, horizonDays: 1 });
    expect(validateAssistantRoute('{"action":"change_habit","habitId":"habit-1"}', ids)).toEqual({ action: 'change_habit', habitId: 'habit-1', horizonDays: 1 });
    expect(validateAssistantRoute('{"action":"change_habit","habitId":"invented"}', ids)).toEqual({ action: 'unknown', habitId: null, horizonDays: 1 });
    expect(() => validateAssistantRoute('{"action":"delete_everything"}', ids)).toThrow(InvalidAiProposalError);
    expect(() => validateAssistantRoute('not json', ids)).toThrow(InvalidAiProposalError);
  });
});
