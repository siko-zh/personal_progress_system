import { enumLabel, t } from '@/lib/i18n';
import type { TodayHabitDto } from './types';

function unitLabel(unit: string | null): string {
  switch ((unit ?? 'MINUTES').toUpperCase()) {
    case 'MINUTES':
      return t("min");
    case 'HOURS':
      return enumLabel('HOURS');
    case 'TASKS':
      return enumLabel('TASKS');
    case 'TIMES':
      return t("times");
    default:
      return (unit ?? t("min")).toLowerCase();
  }
}

/** Today's progress of a habit as Today and the home-screen widget show it: "20 / 60 min", "Done". */
export function habitProgressLabel(habit: TodayHabitDto): string {
  if (habit.measurementType === 'BOOLEAN' || habit.measurementType === 'OPTIONAL_RESULT') {
    return habit.entryStatus === 'DONE'
      ? t("Done")
      : habit.entryStatus === 'MINIMUM'
        ? t("Minimum")
        : habit.entryStatus === 'SKIPPED'
          ? t("Skipped")
          : t("Not marked");
  }
  const unit = unitLabel(habit.targetUnit);
  const target = habit.normalTarget ?? habit.minimumTarget;
  if (target == null) return `${habit.todayValue} ${unit}`;
  return `${habit.todayValue} / ${target} ${unit}`;
}
