import { z } from 'zod';

export const habitSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(255),
    normalMinutes: z
      .string()
      .trim()
      .regex(/^\d+$/, 'Enter minutes')
      .refine((value) => Number(value) > 0, 'Must be positive'),
    minimumMinutes: z
      .string()
      .trim()
      .regex(/^\d+$/, 'Enter minutes')
      .refine((value) => Number(value) > 0, 'Must be positive'),
  })
  .refine((values) => Number(values.minimumMinutes) <= Number(values.normalMinutes), {
    message: 'Minimum must not exceed normal',
    path: ['minimumMinutes'],
  });

export type HabitForm = z.infer<typeof habitSchema>;
