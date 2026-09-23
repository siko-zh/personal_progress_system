import { z } from 'zod';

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
});

export type LogWorkForm = z.infer<typeof logWorkSchema>;
