import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SectionLabel } from '@/components/section-label';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TrackChips, useTrackChoice } from '@/features/goals/track-chips';
import { useCreateHabit } from '@/features/habits/use-habits';
import { getPlanningCopy } from '@/features/planning/copy';
import { ProposalCard } from '@/features/planning/proposal-card';
import type { PlanProposalDto } from '@/features/planning/types';
import { useApplyPlanProposal, useRejectPlanProposal } from '@/features/planning/use-planning';
import { isoWeekdayName } from '@/lib/date';
import { changeValue, enumLabel, errorMessage, systemMessage, t, useTranslation } from '@/lib/i18n';
import { validateAvailabilityProposal, validateHabitProposal } from '@/local-data/ai/proposals';
import { useLocaleStore } from '@/store/locale';
import { spacing } from '@/theme/spacing';
import { ProposalFields } from './proposal-fields';
import {
  useConfirmChange,
  useRejectChange,
  useSaveAvailability,
  type AvailabilityProposalDto,
  type ChangeProposalDto,
  type HabitProposalDto,
  type ProposedWindowDto,
} from './use-ai';

// Proposal cards of the Assistant (AST001). Each one changes stored data only
// when the user applies it, after the same local validation as before.

function frequencyText(proposal: HabitProposalDto): string {
  const times =
    proposal.frequencyValue && proposal.frequencyValue > 1 ? ` × ${proposal.frequencyValue}` : '';
  return `${enumLabel(proposal.frequencyType)}${times}`;
}

export function HabitProposalCard({
  proposal,
  onDone,
  onReject,
}: {
  proposal: HabitProposalDto;
  onDone: () => void;
  onReject: () => void;
}) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const createHabit = useCreateHabit();
  const [trackId, setTrackId] = useTrackChoice(undefined);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<string, unknown>>({
    title: proposal.title, measurementType: proposal.measurementType,
    frequencyType: proposal.frequencyType, frequencyValue: proposal.frequencyValue,
    normalTarget: proposal.normalTarget, minimumTarget: proposal.minimumTarget,
  });
  const [serverError, setServerError] = useState<string | null>(null);
  const onCreate = () => {
    setServerError(null);
    let validated: HabitProposalDto;
    try {
      validated = validateHabitProposal(JSON.stringify({ intent: {
        title: draft.title, measurementType: draft.measurementType,
        normalTarget: draft.normalTarget, minimumTarget: draft.minimumTarget,
        frequency: { type: draft.frequencyType, value: draft.frequencyValue },
      } }), []);
    } catch (error) {
      setServerError(error instanceof Error ? errorMessage(error) : t('Create failed'));
      return;
    }
    createHabit.mutate(
      {
        title: validated.title,
        goalId: trackId ?? undefined,
        // A suggested legacy area only stands without a chosen track.
        areaId: trackId ? undefined : proposal.areaId ?? undefined,
        measurementType: validated.measurementType,
        frequencyType: validated.frequencyType,
        frequencyConfig:
          (validated.frequencyType === 'TIMES_PER_WEEK' ||
            validated.frequencyType === 'TIMES_PER_MONTH') && validated.frequencyValue
            ? JSON.stringify({ times: validated.frequencyValue })
            : undefined,
        normalTarget: validated.normalTarget ?? undefined,
        minimumTarget: validated.minimumTarget ?? undefined,
        targetUnit: validated.targetUnit ?? undefined,
      },
      {
        onSuccess: onDone,
        onError: (error) => setServerError(error instanceof Error ? errorMessage(error) : t("Create failed")),
      },
    );
  };

  return (
    <View style={styles.group} testID="assistant-habit">
      <ThemedText variant="title">{proposal.title}</ThemedText>
      <ThemedText variant="body" color="textSecondary">
        {proposal.normalTarget !== null ? `${proposal.normalTarget} ${enumLabel(proposal.targetUnit ?? '')}` : enumLabel(proposal.measurementType)} ·{' '}
        {frequencyText(proposal)}
      </ThemedText>
      {(proposal.warnings ?? []).map((warning) => (
        <ThemedText key={systemMessage(warning)} variant="small" color="statusWarning">
          {systemMessage(warning)}
        </ThemedText>
      ))}
      {serverError ? <ThemedText variant="small" color="statusError">{serverError}</ThemedText> : null}
      {editing ? <ProposalFields values={draft} onChange={setDraft} prefix="habit-proposal" /> : null}
      <TrackChips value={trackId} onChange={setTrackId} testID="proposal-track" />
      <Button title={t("Create habit")} onPress={onCreate} loading={createHabit.isPending} testID="proposal-create" />
      <Button title={t("Edit")} variant="secondary" onPress={() => setEditing(true)} testID="proposal-edit" />
      <Button title={t('Reject')} variant="ghost" onPress={onReject} disabled={createHabit.isPending} testID="proposal-reject" />
    </View>
  );
}

function WindowList({ title, windows, locale, edit }: { title: string; windows: ProposedWindowDto[]; locale: 'en' | 'ru'; edit?: (index: number, value: ProposedWindowDto) => void }) {
  if (windows.length === 0) return null;
  return (
    <View style={styles.group}>
      <SectionLabel>{title}</SectionLabel>
      {windows.map((window, index) => (
        <View key={`${window.dayOfWeek}-${window.startTime}-${index}`}>
          <ThemedText variant="body" testID={`window-${title}-${index}`}>
            {isoWeekdayName(window.dayOfWeek, locale)} · {window.startTime.slice(0, 5)}–
            {window.endTime.slice(0, 5)}
            {window.title ? ` · ${window.title}` : ''}
          </ThemedText>
          {edit ? <ProposalFields values={{ dayOfWeek: window.dayOfWeek, startTime: window.startTime, endTime: window.endTime, ...(window.title ? { title: window.title } : {}) }} prefix={`availability-${title}-${index}`} onChange={(value) => edit(index, value as ProposedWindowDto)} /> : null}
        </View>
      ))}
    </View>
  );
}

export function AvailabilityProposalCard({
  proposal: initial,
  onDone,
  onReject,
}: {
  proposal: AvailabilityProposalDto;
  onDone: () => void;
  onReject: () => void;
}) {
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const save = useSaveAvailability();
  const [proposal, setProposal] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const editWindow = (field: 'available' | 'preferred' | 'avoid' | 'fixed') =>
    editing ? (index: number, value: ProposedWindowDto) => setProposal((current) => ({
      ...current, [field]: current[field].map((window, position) => position === index ? value : window),
    })) : undefined;

  const onSave = () => {
    setServerError(null);
    let validated: AvailabilityProposalDto;
    try {
      // An unnamed fixed commitment may be represented by an empty label.
      validated = validateAvailabilityProposal(JSON.stringify({ ...proposal,
        fixed: proposal.fixed.map((window) => ({ ...window, title: window.title || undefined })),
      }));
    } catch (error) {
      setServerError(error instanceof Error ? errorMessage(error) : copy.saveFailed);
      return;
    }
    save.mutate(validated, {
      onSuccess: onDone,
      onError: (error) => setServerError(error instanceof Error ? errorMessage(error) : copy.saveFailed),
    });
  };

  return (
    <View style={styles.group} testID="assistant-availability">
      <WindowList title={copy.availableWindows} windows={proposal.available} locale={locale} edit={editWindow('available')} />
      <WindowList title={copy.preferredWindows} windows={proposal.preferred} locale={locale} edit={editWindow('preferred')} />
      <WindowList title={copy.avoidWindows} windows={proposal.avoid} locale={locale} edit={editWindow('avoid')} />
      <WindowList title={copy.fixedWindows} windows={proposal.fixed} locale={locale} edit={editWindow('fixed')} />
      {proposal.constraints.map((constraint) => (
        <ThemedText key={systemMessage(constraint)} variant="small" color="textSecondary">
          {systemMessage(constraint)}
        </ThemedText>
      ))}
      {serverError ? <ThemedText variant="small" color="statusError">{serverError}</ThemedText> : null}
      <Button title={copy.saveAvailability} onPress={onSave} loading={save.isPending} testID="availability-save" />
      <Button title={copy.edit} variant="secondary" onPress={() => setEditing(true)} testID="availability-edit" />
      <Button title={copy.reject} variant="ghost" onPress={onReject} disabled={save.isPending} testID="availability-reject" />
    </View>
  );
}

export function PlanProposalsCard({
  interpretation,
  proposals: initial,
  onDone,
}: {
  interpretation: string;
  proposals: PlanProposalDto[];
  onDone: () => void;
}) {
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const applyProposal = useApplyPlanProposal();
  const rejectProposal = useRejectPlanProposal();
  const [proposals, setProposals] = useState(initial);
  const settle = (proposalId: string) => {
    const left = proposals.filter((item) => item.id !== proposalId);
    setProposals(left);
    if (left.length === 0) onDone();
  };

  return (
    <View style={styles.group} testID="assistant-plan">
      <ThemedText variant="body" color="textSecondary">{interpretation}</ThemedText>
      {proposals.map((proposal) => (
        <ProposalCard
          key={proposal.id}
          proposal={proposal}
          applying={applyProposal.isPending}
          rejecting={rejectProposal.isPending}
          error={applyProposal.isError && applyProposal.error instanceof Error ? applyProposal.error : null}
          onApply={(input) => applyProposal.mutate({ proposal, input }, { onSuccess: () => settle(proposal.id) })}
          onReject={() => rejectProposal.mutate(proposal, { onSuccess: () => settle(proposal.id) })}
        />
      ))}
      {proposals.length === 0 ? <ThemedText variant="small" color="textSecondary">{copy.planHandled}</ThemedText> : null}
    </View>
  );
}

export function HabitChangeCard({
  proposal,
  onDone,
  onReject,
}: {
  proposal: ChangeProposalDto;
  onDone: () => void;
  onReject: () => void;
}) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const confirm = useConfirmChange();
  const reject = useRejectChange();
  const [editing, setEditing] = useState(false);
  const [changes, setChanges] = useState<Record<string, unknown> | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const changedFields = Object.keys(proposal.requestedChanges ?? {});
  const valid = proposal.validationResult?.valid ?? false;

  const onConfirm = () => {
    setFailure(null);
    confirm.mutate(changes ? { ...proposal, requestedChanges: changes } : proposal, {
      onSuccess: onDone,
      onError: (error) => setFailure(error instanceof Error ? errorMessage(error) : t("Confirm failed")),
    });
  };

  return (
    <View style={styles.group} testID="assistant-change">
      {changedFields.map((field) => (
        <ThemedText key={field} variant="body" testID={`change-diff-${field}`}>
          {enumLabel(field)}: {changeValue(field, proposal.beforeSnapshot?.[field])} →{' '}
          {changeValue(field, proposal.afterSnapshot?.[field])}
        </ThemedText>
      ))}
      {!valid
        ? (proposal.validationResult?.errors ?? []).map((error) => (
            <ThemedText key={error} variant="small" color="statusWarning">{systemMessage(error)}</ThemedText>
          ))
        : null}
      {failure ? <ThemedText variant="small" color="statusError">{failure}</ThemedText> : null}
      {editing ? <ProposalFields values={changes ?? proposal.requestedChanges} onChange={setChanges} prefix="change-field" /> : null}
      <Button title={t('Edit')} variant="secondary" onPress={() => setEditing(true)} testID="change-edit" />
      {valid || editing ? (
        <Button title={t("Confirm change")} onPress={onConfirm} loading={confirm.isPending} testID="change-confirm" />
      ) : null}
      <Button
        title={t("Reject")}
        variant="ghost"
        onPress={() => reject.mutate(proposal, { onSuccess: onReject })}
        loading={reject.isPending}
        testID="change-reject"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
});
