import { z } from 'zod';

const minutesField = z
  .string()
  .trim()
  .regex(/^\d+$/, 'Enter a whole number')
  .refine(
    (value) => {
      const minutes = Number(value);
      return minutes >= 1 && minutes <= 1440;
    },
    { message: 'Between 1 and 1440' },
  );

export const habitSchema = z
  .object({
    title: z.string().trim().min(1, 'Enter a title').max(255, 'Keep it under 255 characters'),
    normalMinutes: minutesField,
    minimumMinutes: minutesField,
  })
  .refine((values) => Number(values.minimumMinutes) <= Number(values.normalMinutes), {
    message: 'Minimum must not exceed normal',
    path: ['minimumMinutes'],
  });

export type HabitForm = z.infer<typeof habitSchema>;
