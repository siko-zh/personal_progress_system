import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Button, type ButtonVariant } from '@/components/ui/button';
import { TIME_PATTERN, TimeField } from '@/components/ui/time-field';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { minutesOfDay, timeOfDay } from '@/local-data/time';
import { errorMessage, systemMessage } from '@/lib/i18n';
import { localeTag, useLocaleStore } from '@/store/locale';
import { getPlanningCopy } from './copy';
import { buildProposalAcceptance, createProposalDrafts, type ProposalDrafts } from './proposal-draft';
import type { PlanProposalDto } from './types';
import { useApplyPlanProposal, useRejectPlanProposal } from './use-planning';

type Props = {
  proposals: PlanProposalDto[];
  /** Every proposal was applied or rejected. */
  onClose: (outcome?: 'applied' | 'rejected') => void;
  /** "secondary" where the screen already has its one yellow button. */
  applyVariant?: ButtonVariant;
};

/** One plan for all proposed habits: pick or move slots, then one Apply. Nothing changes before it. */
export function PlanProposalCard({ proposals, onClose, applyVariant }: Props) {
  "use no memo"; // Dates follow the current language.
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const theme = useTheme();
  const apply = useApplyPlanProposal();
  const reject = useRejectPlanProposal();
  const [drafts, setDrafts] = useState<Record<string, ProposalDrafts>>(() =>
    Object.fromEntries(proposals.map((proposal) => [proposal.id, createProposalDrafts(proposal)])));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [applied, setApplied] = useState<string[]>([]);
  const [pending, setPending] = useState<'apply' | 'reject' | null>(null);
  const [error, setError] = useState<unknown>(null);

  const open = proposals.filter((proposal) => !applied.includes(proposal.id));
  const choices = open.map((proposal) => {
    const picked = proposal.candidates.filter((candidate) => drafts[proposal.id][candidate.id].selected);
    return { proposal, picked, input: picked.length > 0 ? buildProposalAcceptance(proposal, drafts[proposal.id], true) : null };
  });
  const chosen = choices.filter((choice) => choice.input !== null);
  const invalid = choices.some((choice) => choice.picked.length > 0 && choice.input === null);
  const slotCount = choices.reduce((sum, choice) => sum + choice.picked.length, 0);
  const totalSlots = open.reduce((sum, proposal) => sum + proposal.candidates.length, 0);
  const updateDraft = (proposalId: string, slotId: string, patch: Partial<ProposalDrafts[string]>) =>
    setDrafts((current) => ({
      ...current,
      [proposalId]: { ...current[proposalId], [slotId]: { ...current[proposalId][slotId], ...patch } },
    }));

  const run = async (kind: 'apply' | 'reject') => {
    setPending(kind);
    setError(null);
    try {
      if (kind === 'apply') {
        for (const { proposal, input } of chosen) {
          await apply.mutateAsync({ proposal, input: input! });
          setApplied((current) => [...current, proposal.id]);
        }
      }
      // What was not applied is only discarded: rejecting never touches stored data.
      for (const proposal of open.filter((item) => kind === 'reject' || !chosen.some((choice) => choice.proposal === item))) {
        await reject.mutateAsync(proposal);
      }
      onClose(kind === 'reject' ? 'rejected' : 'applied');
    } catch (failure) {
      setError(failure);
    } finally {
      setPending(null);
    }
  };

  return (
    <Card tone="accent" testID="plan-proposal">
      <View style={styles.header}>
        <ThemedText variant="title" style={styles.flex}>{copy.proposedPlan}</ThemedText>
        {totalSlots > 0 ? (
          <ThemedText variant="caption" color="textTertiary">{copy.selectedCount(slotCount, totalSlots)}</ThemedText>
        ) : null}
      </View>
      {totalSlots > 0 ? <ThemedText variant="small" color="textSecondary">{copy.proposalNotice}</ThemedText> : null}

      {open.map((proposal) => (
        <View key={proposal.id} style={styles.habit} testID={`proposal-${proposal.id}`}>
          <ThemedText variant="headline">{proposal.habitTitle ?? copy.progressAction}</ThemedText>
          {proposal.candidates.map((candidate) => {
            const draft = drafts[proposal.id][candidate.id];
            const editing = editingId === candidate.id;
            const dateLabel = new Date(`${draft.date}T12:00:00`).toLocaleDateString(localeTag(locale), {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
            });
            return (
              <View
                key={candidate.id}
                testID={`proposal-slot-${candidate.id}`}
                style={[styles.slot, { borderColor: draft.selected ? theme.colors.accentBorder : theme.colors.separator }]}>
                <View style={styles.slotHeader}>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityLabel={`${proposal.habitTitle ?? ''} ${dateLabel}, ${draft.startTime}–${draft.endTime}`}
                    accessibilityState={{ checked: draft.selected }}
                    onPress={() => updateDraft(proposal.id, candidate.id, { selected: !draft.selected })}
                    hitSlop={10}
                    testID={`proposal-select-${candidate.id}`}
                    style={[styles.check, {
                      backgroundColor: draft.selected ? theme.colors.accentPrimary : 'transparent',
                      borderColor: draft.selected ? theme.colors.accentPrimary : theme.colors.textTertiary,
                    }]}>
                    {draft.selected ? <ThemedText variant="caption" color="accentContrast">✓</ThemedText> : null}
                  </Pressable>
                  <View style={styles.flex}>
                    <ThemedText variant="body">{draft.startTime}–{draft.endTime}</ThemedText>
                    <ThemedText variant="small" color="textSecondary">
                      {dateLabel} · {candidate.durationMinutes} {copy.minutesShort}
                    </ThemedText>
                  </View>
                  <Button
                    title={editing ? copy.doneEditing : copy.edit}
                    size="sm"
                    variant="quiet"
                    onPress={() => setEditingId(editing ? null : candidate.id)}
                    testID={`proposal-edit-${candidate.id}`}
                  />
                </View>
                {editing ? (
                  <View testID={`proposal-editor-${candidate.id}`}>
                    <TimeField
                      label={copy.startTime}
                      value={draft.startTime}
                      // The slot keeps its length: the end follows the start.
                      onChangeText={(startTime) => updateDraft(proposal.id, candidate.id, {
                        startTime,
                        ...(TIME_PATTERN.test(startTime)
                          ? { endTime: timeOfDay(Math.min(24 * 60, minutesOfDay(startTime) + candidate.durationMinutes)) }
                          : {}),
                      })}
                      hint={copy.lengthUntil(candidate.durationMinutes, draft.endTime)}
                      testID={`proposal-start-${candidate.id}`}
                    />
                  </View>
                ) : null}
              </View>
            );
          })}
          {proposal.warnings.map((warning) => (
            <ThemedText key={warning} variant="caption" color={proposal.candidates.length === 0 ? 'textSecondary' : 'statusWarning'}>
              {systemMessage(warning)}
            </ThemedText>
          ))}
        </View>
      ))}

      {error ? (
        <ThemedText variant="small" color="statusError" accessibilityRole="alert" accessibilityLiveRegion="polite">
          {errorMessage(error)}
        </ThemedText>
      ) : null}
      {invalid ? <ThemedText variant="caption" color="textTertiary">{copy.selectValidSlots}</ThemedText> : null}

      <View style={styles.actions}>
        {totalSlots > 0 ? (
          <Button
            title={copy.applyCount(slotCount)}
            variant={applyVariant}
            disabled={chosen.length === 0 || invalid}
            loading={pending === 'apply'}
            onPress={() => void run('apply')}
            fullWidth
            testID="proposal-apply"
          />
        ) : null}
        <Button
          title={totalSlots > 0 ? copy.reject : copy.dismiss}
          variant="ghost"
          loading={pending === 'reject'}
          onPress={() => void run('reject')}
          fullWidth
          testID="proposal-reject"
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  habit: { gap: 8 },
  slot: { borderWidth: 2, borderRadius: 14, padding: 10, gap: 10 },
  slotHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  check: { width: 28, height: 28, borderRadius: 8, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  actions: { gap: 10 },
});
