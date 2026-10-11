import type { LocalDataContext } from '../bootstrap';
import { createTestLocalData, type TestLocalData, type TestLocalDataOptions } from './test-local-data';

/**
 * Jest replacement for `@/local-data/native` (wired in jest/setup.js): every
 * test gets a fresh real-SQLite workspace instead of the device database.
 */
let current: Promise<TestLocalData> | null = null;
let failure: Error | null = null;
let held = false;

export function getDeviceLocalData(): Promise<LocalDataContext> {
  if (held) return new Promise(() => {});
  if (failure) return Promise.reject(failure);
  current ??= createTestLocalData();
  return current;
}

/** Keeps every local data access pending, e.g. to assert loading states. */
export function holdLocalData(): void {
  held = true;
}

/** Replaces the device database for the current test and returns it for seeding. */
export function setupTestLocalData(options: TestLocalDataOptions = {}): Promise<TestLocalData> {
  failure = null;
  current = createTestLocalData(options);
  return current;
}

/** Makes every local data access fail until `restoreLocalData` is called. */
export function failLocalData(error: Error = new Error('Local database unavailable')): void {
  failure = error;
}

export function restoreLocalData(): void {
  failure = null;
}

export function resetTestLocalData(): void {
  current = null;
  failure = null;
  held = false;
}
