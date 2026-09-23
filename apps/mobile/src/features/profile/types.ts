export type ProfileDto = {
  id: string;
  userId: string;
  displayName: string | null;
  planningMode: string | null;
  preferredFeedbackStyle: string | null;
  defaultSessionLengths: string | null;
  defaultMinimumEffort: string | null;
  createdAt: string;
  updatedAt: string;
};
