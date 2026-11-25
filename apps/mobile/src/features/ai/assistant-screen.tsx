import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { SheetScreen } from '@/components/ui/sheet';
import { LoadingView } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage, t, useTranslation } from '@/lib/i18n';
import { InvalidAiProposalError } from '@/local-data/ai/model';
import { createLocalId } from '@/local-data/id';
import { spacing } from '@/theme/spacing';
import { AvailabilityProposalCard, HabitChangeCard, HabitProposalCard, PlanProposalsCard } from './assistant-cards';
import { runAssistantRequest, type AssistantResult } from './assistant-request';

const EXAMPLES = [
  'I want to read 20 minutes every evening',
  'On weekdays I am free after 18:00',
  'Find time today for my habits',
  'Make reading 30 minutes',
];

type Turn = {
  id: string;
  text: string;
  state: 'pending' | 'answered' | 'done' | 'dismissed' | 'failed';
  result?: AssistantResult;
  error?: string;
};

function Reply({ turn, onSettle }: { turn: Turn; onSettle: (state: 'done' | 'dismissed') => void }) {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  if (turn.state === 'pending') return <LoadingView text={t('Thinking…')} />;
  if (turn.state === 'failed') return <ThemedText variant="small" color="statusError" testID="assistant-error">{turn.error}</ThemedText>;
  if (turn.state === 'done') return <ThemedText variant="small" color="statusSuccess" testID="assistant-done">{t('Done.')}</ThemedText>;
  if (turn.state === 'dismissed') return <ThemedText variant="small" color="textTertiary">{t('Dismissed. Nothing changed.')}</ThemedText>;
  const result = turn.result!;
  const done = () => onSettle('done');
  const dismiss = () => onSettle('dismissed');
  switch (result.kind) {
    case 'habit':
      return <HabitProposalCard proposal={result.proposal} onDone={done} onReject={dismiss} />;
    case 'availability':
      return <AvailabilityProposalCard proposal={result.proposal} onDone={done} onReject={dismiss} />;
    case 'plan':
      return <PlanProposalsCard interpretation={result.interpretation} proposals={result.proposals} onDone={done} onReject={dismiss} />;
    case 'change':
      return <HabitChangeCard proposal={result.proposal} onDone={done} onReject={dismiss} />;
    default:
      return (
        <ThemedText variant="body" color="textSecondary" testID="assistant-unknown">
          {t('I can create a habit, note your free time, plan your day or week, or change a habit. Try one of the examples.')}
        </ThemedText>
      );
  }
}

/**
 * The Assistant (AST001): one place to ask the AI anything the app can do.
 * Each answer is an unsaved proposal; nothing changes until it is applied.
 */
export function AssistantScreen() {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const theme = useTheme();
  const [text, setText] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const busy = turns.some((turn) => turn.state === 'pending');

  const update = (id: string, patch: Partial<Turn>) =>
    setTurns((current) => current.map((turn) => (turn.id === id ? { ...turn, ...patch } : turn)));

  const send = async (request: string) => {
    const trimmed = request.trim();
    if (!trimmed || busy) return;
    const id = createLocalId();
    setTurns((current) => [...current, { id, text: trimmed, state: 'pending' }]);
    setText('');
    try {
      update(id, { state: 'answered', result: await runAssistantRequest(trimmed) });
    } catch (error) {
      update(id, {
        state: 'failed',
        error: error instanceof InvalidAiProposalError
          ? t('Could not understand that yet — try shorter, concrete wording.')
          : errorMessage(error),
      });
    }
  };

  return (
    <SheetScreen
      eyebrow={t('Assistant')}
      title={t('What can I help with?')}
      description={t('Your request and the names and targets of your habits go to the AI service. History and the rest of your data stay on this device. Nothing changes until you apply it.')}
      keyboardShouldPersistTaps="handled"
      testID="assistant">
      {turns.length === 0 ? (
        <View style={styles.examples}>
          {EXAMPLES.map((example) => (
            <Button key={example} title={t(example)} variant="secondary" size="sm" onPress={() => setText(t(example))} />
          ))}
        </View>
      ) : null}
      {turns.map((turn) => (
        <View key={turn.id} style={styles.turn}>
          <View style={[styles.bubble, { backgroundColor: theme.colors.accentFaint, borderColor: theme.colors.accentBorder }]}>
            <ThemedText variant="body">{turn.text}</ThemedText>
          </View>
          <Reply turn={turn} onSettle={(state) => update(turn.id, { state })} />
        </View>
      ))}
      <TextField
        label={t('Your request')}
        value={text}
        onChangeText={setText}
        multiline
        numberOfLines={3}
        testID="assistant-input"
      />
      <Button
        title={t('Send')}
        onPress={() => void send(text)}
        loading={busy}
        disabled={!text.trim()}
        fullWidth
        testID="assistant-send"
      />
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  examples: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  turn: { gap: spacing.sm },
  bubble: { alignSelf: 'flex-end', maxWidth: '88%', borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 },
});
