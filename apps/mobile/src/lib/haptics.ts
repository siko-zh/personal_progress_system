import * as Haptics from 'expo-haptics';

async function run(feedback: () => Promise<void>): Promise<void> {
  try {
    await feedback();
  } catch {
    // Haptics are enhancement-only: never break the action.
  }
}

/** A commit landed (start, toggle, confirm). One per user action. */
export function hapticCommit(): Promise<void> {
  return run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
}

/** An operation succeeded (save, create, complete). */
export function hapticSuccess(): Promise<void> {
  return run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}

/** A value ticked past a step (segmented choice, theme switch). */
export function hapticSelection(): Promise<void> {
  return run(() => Haptics.selectionAsync());
}
