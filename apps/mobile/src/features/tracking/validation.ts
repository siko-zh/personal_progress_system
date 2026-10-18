import { z } from 'zod';

import { TIME_PATTERN } from '@/components/ui/time-field';

export const logWorkSchema = z.object({
  durationMinutes: z
    .string()
    .trim()
    .regex(/^\d+$/, 'Enter a whole number')
    .refine(
      (value) => {
        const minutes = Number(value);
        return minutes >= 1 && minutes <= 1440;
      },
      { message: 'Between 1 and 1440' },
    ),
  result: z.string().trim().max(2000, 'Keep it under 2000 characters').optional(),
  /** Empty: the work ends now (or at this time of day on an earlier day). */
  startTime: z.string().trim().refine((value) => value === '' || TIME_PATTERN.test(value), 'Use HH:mm'),
});

export type LogWorkForm = z.infer<typeof logWorkSchema>;
