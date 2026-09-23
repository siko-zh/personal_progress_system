export type WorkSessionListItemDto = {
  id: string;
  taskId: string | null;
  taskTitle: string | null;
  startedAt: string;
  endedAt: string | null;
  durationMinutes: number | null;
  trackingMethod: 'TIMER' | 'MANUAL' | 'IMPORTED';
  resultNote: string | null;
  status: 'RUNNING' | 'COMPLETED' | 'ABANDONED';
  createdAt: string;
};
