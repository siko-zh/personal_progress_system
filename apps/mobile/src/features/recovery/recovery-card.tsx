import { t, useTranslation } from '@/lib/i18n';
import { useRouter } from 'expo-router';
import { Button } from '@/components/ui/button';
import { RecoveryCard as RecoveryCardView } from '@/components/design/recovery-card';
import { hapticCommit } from '@/lib/haptics';
import { useStartSession } from '@/features/today/use-today';
import { humanizeReason, useRecoveryPlan, useRecoveryStatus } from './use-recovery';

/** Data-connected recovery surface — presentation lives in design/recovery-card. */
export function RecoveryCard() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const status = useRecoveryStatus();
  const plan = useRecoveryPlan();
  const startSession = useStartSession();
  const router = useRouter();

  if (status.isPending || plan.isPending) {
    return null;
  }
  if (status.isError || plan.isError) {
    return null;
  }
  if (!status.data?.active) {
    return null;
  }

  return (
    <RecoveryCardView
      testID="recovery-card"
      reasons={status.data.reasons.map(reason => t(humanizeReason(reason)))}
      totalMinutes={plan.data.totalMinutes}
      steps={plan.data.items.map((item) => ({
        id: item.habitId,
        title: item.title,
        minutes: item.minutes,
        action: (
          <Button
            title={t("Start")}
            variant="secondary"
            size="sm"
            onPress={() => {
              void hapticCommit();
              startSession.mutate(
                { habitId: item.habitId },
                { onSuccess: () => router.push('/session') },
              );
            }}
            loading={startSession.isPending}
            testID={`start-recovery-${item.habitId}`}
          />
        ),
      }))}
    />
  );
}
