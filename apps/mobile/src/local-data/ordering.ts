/** Newest records first, ties broken by id for a stable order. */
export function newestFirst<T extends { createdAt: string; id: string }>(items: readonly T[]): T[] {
  return [...items].sort((left, right) =>
    left.createdAt === right.createdAt
      ? right.id.localeCompare(left.id)
      : right.createdAt.localeCompare(left.createdAt),
  );
}
