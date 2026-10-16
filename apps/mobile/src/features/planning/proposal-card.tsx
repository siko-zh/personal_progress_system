import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { TIME_PATTERN, TimeField } from '@/components/ui/time-field';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { minutesOfDay, timeOfDay } from '@/local-data/time';
import { errorMessage, systemMessage } from '@/lib/i18n';
import { localeTag, useLocaleStore } from '@/store/locale';
import { getPlanningCopy } from './copy';
import { buildProposalAcceptance, createProposalDrafts, type ProposalDrafts } from './proposal-draft';
import type { ApplyPlanProposalInput, PlanProposalDto } from './types';

type Props = {
  proposal: PlanProposalDto;
  applying: boolean;
  rejecting: boolean;
  error?: Error | null;
  onApply: (input: ApplyPlanProposalInput) => void;
  onReject: () => void;
};

export function ProposalCard({ proposal, applying, rejecting, error, onApply, onReject }: Props) {
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const theme = useTheme();
  const [drafts, setDrafts] = useState<ProposalDrafts>(() => createProposalDrafts(proposal));
  const [editingId, setEditingId] = useState<string | null>(null);

  const updateDraft = (id: string, patch: Partial<ProposalDrafts[string]>) => {
    setDrafts((current) => ({ ...current, [id]: { ...current[id], ...patch } }));
  };
  const selected = buildProposalAcceptance(proposal, drafts, true);
  const all = buildProposalAcceptance(proposal, drafts, false);
  // Nothing fits: report why and offer only to close — never "0 of 0" or Apply.
  const empty = proposal.candidates.length === 0;

  return (
    <Card tone="accent" testID={`proposal-${proposal.id}`}>
      <View style={styles.header}>
        <View style={styles.flex}>
          <ThemedText variant="caption" color="accentPrimary">{copy.proposedPlan}</ThemedText>
          <ThemedText variant="title">{proposal.habitTitle ?? copy.progressAction}</ThemedText>
        </View>
        {empty ? null : (
          <ThemedText variant="caption" color="textTertiary">
            {copy.selectedCount(Object.values(drafts).filter((draft) => draft.selected).length, proposal.candidates.length)}
          </ThemedText>
        )}
      </View>
      {empty ? null : <ThemedText variant="small" color="textSecondary">{copy.proposalNotice}</ThemedText>}

      {proposal.candidates.map((candidate) => {
        const draft = drafts[candidate.id];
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
                accessibilityLabel={`${dateLabel}, ${draft.startTime}–${draft.endTime}`}
                accessibilityState={{ checked: draft.selected }}
                onPress={() => updateDraft(candidate.id, { selected: !draft.selected })}
                testID={`proposal-select-${candidate.id}`}
                style={[styles.selector, {
                  backgroundColor: draft.selected ? theme.colors.accentPrimary : theme.colors.backgroundSecondary,
                  borderColor: draft.selected ? theme.colors.accentPrimary : theme.colors.separator,
                }]}>
                <ThemedText variant="caption" color={draft.selected ? 'accentContrast' : 'textSecondary'}>
                  {draft.selected ? copy.selected : copy.select}
                </ThemedText>
              </Pressable>
              <View style={styles.flex}>
                <ThemedText variant="body">
                  {dateLabel}
                </ThemedText>
                <ThemedText variant="small" color="textSecondary">
                  {draft.startTime}–{draft.endTime} · {candidate.durationMinutes} {copy.minutesShort}
                </ThemedText>
              </View>
              <Button
                title={editing ? copy.doneEditing : copy.edit}
                size="sm"
                variant="ghost"
                onPress={() => setEditingId(editing ? null : candidate.id)}
                testID={`proposal-edit-${candidate.id}`}
              />
            </View>
            {editing ? (
              <View style={styles.editor} testID={`proposal-editor-${candidate.id}`}>
                <TimeField
                  label={copy.startTime}
                  value={draft.startTime}
                  // The slot keeps its length: the end follows the start.
                  onChangeText={(startTime) => updateDraft(candidate.id, {
                    startTime,
                    ...(TIME_PATTERN.test(startTime)
                      ? { endTime: timeOfDay(minutesOfDay(startTime) + candidate.durationMinutes) }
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
        <ThemedText key={warning} variant="caption" color="statusWarning">{systemMessage(warning)}</ThemedText>
      ))}
      {error ? (
        <ThemedText
          variant="small"
          color="statusError"
          accessibilityRole="alert"
          accessibilityLiveRegion="polite">
          {errorMessage(error)}
        </ThemedText>
      ) : null}

      {empty ? (
        <View style={styles.actions}>
          <Button title={copy.dismiss} size="sm" variant="secondary" loading={rejecting} onPress={onReject} testID={`proposal-dismiss-${proposal.id}`} />
        </View>
      ) : (
        <View style={styles.actions}>
          <Button title={copy.applySelected} size="sm" disabled={!selected} loading={applying} onPress={() => selected && onApply(selected)} testID={`proposal-apply-selected-${proposal.id}`} />
          <Button title={copy.applyAll} size="sm" variant="secondary" disabled={!all} loading={applying} onPress={() => all && onApply(all)} />
          <Button title={copy.reject} size="sm" variant="ghost" loading={rejecting} onPress={onReject} />
        </View>
      )}
      {!selected && !empty ? <ThemedText variant="caption" color="textTertiary">{copy.selectValidSlots}</ThemedText> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  flex: { flex: 1 },
  slot: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, padding: 12, gap: 10 },
  slotHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  selector: { minWidth: 70, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 8 },
  editor: { gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
