import { z } from 'zod';

import { cadenceFrequency, habitCadence, type HabitCadence } from '@/local-data/habit-frequency';
import type { LocalHabit } from '@/local-data/planning';
import type { CreateHabitPayload } from './types';

export const HABIT_KINDS = ['TIME', 'COUNT', 'BOOLEAN'] as const;
export type HabitKind = (typeof HABIT_KINDS)[number];

export const HABIT_CADENCES = ['DAILY', 'WEEKLY_TIMES', 'WEEKDAYS', 'MONTHLY_TIMES'] as const;
export type HabitCadenceKind = (typeof HABIT_CADENCES)[number];

const wholeNumber = /^\d+$/;

/**
 * Habit form: time habits count minutes, count habits count times, yes/no
 * habits have no targets. Frequency is daily, N days a week or pinned weekdays
 * (monthly only appears for habits that already use it).
 */
export const habitSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(255),
    kind: z.enum(HABIT_KINDS),
    normalMinutes: z.string().trim(),
    minimumMinutes: z.string().trim(),
    cadence: z.enum(HABIT_CADENCES),
    timesPerWeek: z.string().trim(),
    timesPerMonth: z.string().trim(),
    weekdays: z.array(z.number().int().min(1).max(7)),
  })
  .superRefine((values, context) => {
    if (values.kind !== 'BOOLEAN') {
      const unitMessage = values.kind === 'TIME' ? 'Enter minutes' : 'Enter a number';
      const targets = (['normalMinutes', 'minimumMinutes'] as const).map((field) => {
        const value = values[field];
        // A lighter version is optional; only the normal target is required.
        if (field === 'minimumMinutes' && value === '') return null;
        if (!wholeNumber.test(value)) {
          context.addIssue({ code: 'custom', path: [field], message: unitMessage });
          return null;
        }
        if (Number(value) <= 0) {
          context.addIssue({ code: 'custom', path: [field], message: 'Must be positive' });
          return null;
        }
        return Number(value);
      });
      const [normal, minimum] = targets;
      if (normal !== null && minimum !== null && minimum > normal) {
        context.addIssue({
          code: 'custom',
          path: ['minimumMinutes'],
          message: 'Minimum must not exceed normal',
        });
      }
    }
    const inRange = (value: string, max: number) =>
      wholeNumber.test(value) && Number(value) >= 1 && Number(value) <= max;
    if (values.cadence === 'WEEKLY_TIMES' && !inRange(values.timesPerWeek, 7)) {
      context.addIssue({ code: 'custom', path: ['timesPerWeek'], message: 'Enter 1 to 7 days' });
    }
    if (values.cadence === 'MONTHLY_TIMES' && !inRange(values.timesPerMonth, 31)) {
      context.addIssue({ code: 'custom', path: ['timesPerMonth'], message: 'Enter 1 to 31 days' });
    }
    if (values.cadence === 'WEEKDAYS' && values.weekdays.length === 0) {
      context.addIssue({ code: 'custom', path: ['weekdays'], message: 'Choose at least one day' });
    }
  });

export type HabitForm = z.infer<typeof habitSchema>;

export function habitFormDefaults(
  defaults: { title?: string; normal?: string; minimum?: string },
): HabitForm {
  return {
    title: defaults.title ?? '',
    kind: 'TIME',
    normalMinutes: defaults.normal ?? '',
    minimumMinutes: defaults.minimum ?? '',
    cadence: 'DAILY',
    timesPerWeek: '3',
    timesPerMonth: '4',
    weekdays: [],
  };
}

/** Form values describing an existing habit, for editing. */
export function habitFormFromHabit(habit: LocalHabit): HabitForm {
  const kind: HabitKind =
    habit.measurementType === 'COUNT'
      ? 'COUNT'
      : habit.measurementType === 'TIME'
        ? 'TIME'
        : 'BOOLEAN';
  const cadence = habitCadence(habit);
  return {
    title: habit.title,
    kind,
    normalMinutes: habit.normalTarget === null ? '' : String(habit.normalTarget),
    minimumMinutes: habit.minimumTarget === null ? '' : String(habit.minimumTarget),
    cadence: cadence.kind,
    timesPerWeek: cadence.kind === 'WEEKLY_TIMES' ? String(cadence.times) : '3',
    timesPerMonth: cadence.kind === 'MONTHLY_TIMES' ? String(cadence.times) : '4',
    weekdays: cadence.kind === 'WEEKDAYS' ? cadence.days : [],
  };
}

function formCadence(values: HabitForm): HabitCadence {
  switch (values.cadence) {
    case 'WEEKLY_TIMES':
      return { kind: 'WEEKLY_TIMES', times: Number(values.timesPerWeek) };
    case 'WEEKDAYS':
      return { kind: 'WEEKDAYS', days: values.weekdays };
    case 'MONTHLY_TIMES':
      return { kind: 'MONTHLY_TIMES', times: Number(values.timesPerMonth) };
    default:
      return { kind: 'DAILY' };
  }
}

/** Habit fields for create/update; yes/no habits clear their targets. */
export function habitFieldsFromForm(values: HabitForm): Required<
  Pick<
    CreateHabitPayload,
    'measurementType' | 'frequencyType' | 'frequencyConfig' | 'normalTarget' | 'minimumTarget' | 'targetUnit'
  >
> {
  const counted = values.kind !== 'BOOLEAN';
  return {
    measurementType: values.kind,
    ...cadenceFrequency(formCadence(values)),
    normalTarget: counted ? Number(values.normalMinutes) : null,
    minimumTarget: counted && values.minimumMinutes !== '' ? Number(values.minimumMinutes) : null,
    targetUnit: values.kind === 'TIME' ? 'MINUTES' : values.kind === 'COUNT' ? 'TIMES' : null,
  };
}
