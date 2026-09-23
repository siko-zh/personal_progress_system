import { z } from 'zod';

export const goalSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(255, 'Keep it under 255 characters'),
  description: z.string().trim().max(2000, 'Keep it under 2000 characters').optional(),
});

export type GoalForm = z.infer<typeof goalSchema>;
