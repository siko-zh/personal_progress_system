export type WorkSessionListItemDto = {
  id: string;
  taskId: string | null;
  taskTitle: string | null;
  habitId: string | null;
  habitTitle: string | null;
  title?: string | null;
  goalId: string | null;
  goalTitle: string | null;
  startedAt: string;
  endedAt: string | null;
  durationMinutes: number | null;
  focusMode?: 'SIMPLE' | 'POMODORO';
  completedFocusCycles?: number;
  trackingMethod: 'TIMER' | 'MANUAL' | 'IMPORTED';
  resultNote: string | null;
  status: 'RUNNING' | 'COMPLETED' | 'ABANDONED';
  createdAt: string;
};
