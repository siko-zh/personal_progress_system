import { z } from 'zod';

import type { LocalDataContext } from '@/local-data/bootstrap';
import type { LocalWorkspace } from '@/local-data/workspace';

const minutes = z.string().trim().refine(
  (value) => value === '' || (/^\d+$/.test(value) && Number(value) > 0 && Number.isSafeInteger(Number(value))),
  'Enter a positive whole number of minutes',
);

export const personalizationSchema = z.object({
  displayName: z.string().trim().max(100, 'Keep it under 100 characters'),
  goalTitle: z.string().trim().max(200, 'Keep it under 200 characters'),
  defaultSessionMinutes: minutes,
  minimumSessionMinutes: minutes,
  planningMode: z.enum(['', 'MANUAL', 'ASSISTED']),
  preferredFeedbackStyle: z.enum(['', 'SUPPORTIVE', 'DIRECT', 'NEUTRAL']),
  timezone: z.string().trim().refine((value) => {
    try { new Intl.DateTimeFormat('en', { timeZone: value }).format(); return true; }
    catch { return false; }
  }, 'Enter a valid timezone'),
}).refine((value) => !value.minimumSessionMinutes || !value.defaultSessionMinutes
  || Number(value.minimumSessionMinutes) <= Number(value.defaultSessionMinutes), {
  message: 'Minimum time must not exceed usual time', path: ['minimumSessionMinutes'],
});

export type PersonalizationForm = z.infer<typeof personalizationSchema>;

export function localLaunchDestination(workspace: LocalWorkspace): 'onboarding' | 'today' {
  return workspace.onboardingCompletedAt ? 'today' : 'onboarding';
}

export function personalizationDefaults(workspace: LocalWorkspace): PersonalizationForm {
  const profile = workspace.profile;
  return {
    displayName: profile.displayName ?? '', goalTitle: '', timezone: workspace.timezone,
    defaultSessionMinutes: profile.defaultSessionMinutes?.toString() ?? '',
    minimumSessionMinutes: profile.minimumSessionMinutes?.toString() ?? '',
    planningMode: profile.planningMode === 'MANUAL' || profile.planningMode === 'ASSISTED' ? profile.planningMode : '',
    preferredFeedbackStyle: ['SUPPORTIVE', 'DIRECT', 'NEUTRAL'].includes(profile.preferredFeedbackStyle ?? '')
      ? profile.preferredFeedbackStyle as PersonalizationForm['preferredFeedbackStyle'] : '',
  };
}

/** Only explicit answers become preferences. Retry after a partial failure does not duplicate the seed goal. */
export async function savePersonalization(context: LocalDataContext, values: PersonalizationForm, complete: boolean) {
  const input = personalizationSchema.parse(values);
  const { workspace, planning } = context.repositories;
  await workspace.update({ timezone: input.timezone, profile: {
    displayName: input.displayName || null,
    defaultSessionMinutes: input.defaultSessionMinutes ? Number(input.defaultSessionMinutes) : null,
    minimumSessionMinutes: input.minimumSessionMinutes ? Number(input.minimumSessionMinutes) : null,
    planningMode: input.planningMode || null,
    preferredFeedbackStyle: input.preferredFeedbackStyle || null,
  } });
  if (complete && input.goalTitle) {
    const goals = await planning.listGoals();
    if (!goals.some((goal) => goal.title === input.goalTitle)) {
      await planning.createGoal({ title: input.goalTitle });
    }
  }
  return complete ? workspace.completeOnboarding() : workspace.get();
}
