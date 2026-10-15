import { enumLabel, t } from '@/lib/i18n';

type HabitTargets = {
  normalTarget: number | null;
  minimumTarget: number | null;
  targetUnit: string | null;
};

/** «60 мин», «3 раз»: an amount in the habit's own unit, never minutes by default. */
export function habitAmount(value: number, targetUnit: string | null): string {
  const unit =
    targetUnit === 'MINUTES'
      ? t('min')
      : targetUnit === 'TIMES'
        ? t('times')
        : targetUnit
          ? enumLabel(targetUnit)
          : '';
  return unit ? `${value} ${unit}` : String(value);
}

/** «60 мин · минимум 20 мин»; yes/no habits have no targets, so null. */
export function habitTargetMeta(habit: HabitTargets, normalPrefix?: 'usually'): string | null {
  const parts = [
    habit.normalTarget != null
      ? normalPrefix === 'usually'
        ? t('Usually {{0}}', habitAmount(habit.normalTarget, habit.targetUnit))
        : habitAmount(habit.normalTarget, habit.targetUnit)
      : null,
    habit.minimumTarget != null
      ? t('minimum {{0}}', habitAmount(habit.minimumTarget, habit.targetUnit))
      : null,
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(' · ') : null;
}
