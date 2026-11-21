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

/** Today's progress split for a tile: the value, and the target caption («/ 20 мин») when there is one. */
export function habitProgressParts(habit: TodayHabitDto): { value: string; target: string | null } {
  if (habit.measurementType === 'BOOLEAN' || habit.measurementType === 'OPTIONAL_RESULT') {
    return {
      value:
        habit.entryStatus === 'DONE'
          ? t("Done")
          : habit.entryStatus === 'MINIMUM'
            ? t("Minimum")
            : habit.entryStatus === 'SKIPPED'
              ? t("Skipped")
              : t("Not marked"),
      target: null,
    };
  }
  const unit = unitLabel(habit.targetUnit);
  const target = habit.normalTarget ?? habit.minimumTarget;
  if (target == null) return { value: `${habit.todayValue} ${unit}`, target: null };
  return { value: `${habit.todayValue}`, target: `/ ${target} ${unit}` };
}

/** Today's progress of a habit as Today and the home-screen widget show it: "20 / 60 min", "Done". */
export function habitProgressLabel(habit: TodayHabitDto): string {
  const { value, target } = habitProgressParts(habit);
  return target ? `${value} ${target}` : value;
}
