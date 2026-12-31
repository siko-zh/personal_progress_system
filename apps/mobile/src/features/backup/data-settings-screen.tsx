import { useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { useTranslation } from '@/lib/i18n';
import { BackupError } from '@/local-data/backup/schema';
import type { BackupPreview } from '@/local-data/backup/service';
import { useLocaleStore } from '@/store/locale';
import { useThemeStore } from '@/store/theme';
import { syncNotifications } from '@/notifications';
import { refreshWidgets } from '@/widgets';
import { withBackup } from './access';
import { backupFiles } from './file-transfer';

export function DataSettingsScreen() {
  const t = useTranslation();
  const client = useQueryClient();
  const router = useRouter();
  const [importFile, setImportFile] = useState<{ name: string; text: string; preview: BackupPreview } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const run = async (task: () => Promise<void>) => {
    if (locked.current) return;
    locked.current = true; setBusy(true); setError(null); setNotice(null);
    try { await task(); } catch (failure) {
      setError(failure instanceof BackupError ? t(failure.message) : t('Could not complete the operation. Try again.'));
    } finally { locked.current = false; setBusy(false); }
  };
  const cancel = () => { setImportFile(null); setDeleting(false); setConfirmed(false); setError(null); };
  const refresh = async () => {
    // Prevent an in-flight read of the old workspace from repopulating projections.
    await client.cancelQueries();
    client.removeQueries({ predicate: (query) => query.queryKey[0] !== 'workspace' });
    await client.resetQueries({ queryKey: ['workspace'] });
    void refreshWidgets();
    void syncNotifications();
  };
  const exporting = () => run(async () => {
    const text = await withBackup((service) => service.export(Constants.expoConfig?.version ?? '1.0.0', useThemeStore.getState().mode));
    await backupFiles.save(`pps-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`, text);
    setNotice(t('The backup file was prepared. Keep the saved copy somewhere safe.'));
  });
  const picking = () => run(async () => {
    // Must start the picker directly from the press (browser user activation).
    const file = await backupFiles.pick();
    if (!file) return;
    const preview = await withBackup((service) => service.preview(file.text));
    setImportFile({ ...file, preview }); setConfirmed(false);
  });
  const restore = () => run(async () => {
    if (!importFile || !confirmed) return;
    await client.cancelQueries();
    const workspace = await withBackup((service) => service.restore(importFile.text, confirmed));
    useLocaleStore.setState({ locale: workspace.record.locale });
    await useThemeStore.getState().setMode(workspace.theme_mode);
    cancel(); await refresh();
    router.replace(workspace.record.onboarding_completed_at ? '/(tabs)/profile' : '/onboarding');
  });
  const deleteAll = () => run(async () => {
    if (!confirmed) return;
    await client.cancelQueries();
    await withBackup((service) => service.deleteAll(confirmed));
    await useThemeStore.getState().setMode('system');
    cancel(); await refresh(); router.replace('/onboarding');
  });
  const warning = importFile || deleting;
  // React Native Web activates Space for button roles, but not checkbox roles.
  const checkboxKeyboardProps = Platform.OS === 'web' ? {
    onKeyDown: (event: { key: string; repeat?: boolean; preventDefault: () => void }) => {
      if (event.key !== ' ' && event.key !== 'Spacebar') return;
      event.preventDefault();
      if (!busy && !event.repeat) setConfirmed((value) => !value);
    },
  } : {};

  return <Screen><ScrollView contentContainerStyle={styles.content}>
    <Button title={t('Back')} variant="ghost" onPress={() => router.back()} disabled={busy} />
    <ThemedText variant="title">{t('Backup and local data')}</ThemedText>
    <ThemedText color="textSecondary">{t('No account or cloud sync. A backup is a file you save and restore yourself.')}</ThemedText>
    <ThemedText variant="small" color="textSecondary">{t('Backups contain your personal plan and history as readable JSON. Store them safely and share only with people you trust.')}</ThemedText>
    {!warning ? <>
      <View style={styles.section}>
        <ThemedText variant="headline">{t('Keep a copy')}</ThemedText>
        <ThemedText variant="small" color="textSecondary">{t('Includes your profile, settings, tracks, habits, tasks, availability and tracking history. No keys or temporary caches.')}</ThemedText>
        <Button title={t('Export backup')} onPress={() => void exporting()} disabled={busy} testID="backup-export" />
      </View>
      <View style={styles.section}>
        <ThemedText variant="headline">{t('Restore a copy')}</ThemedText>
        <ThemedText variant="small" color="textSecondary">{t('Choose a PPS JSON backup. We check it and show a preview before changing anything.')}</ThemedText>
        <Button title={t('Choose backup file')} variant="secondary" onPress={() => void picking()} disabled={busy} testID="backup-import" />
      </View>
      <View style={styles.section}>
        <ThemedText variant="headline">{t('Start over')}</ThemedText>
        <ThemedText variant="small" color="textSecondary">{t('Delete the plan and history on this device. Saved backup files are not deleted.')}</ThemedText>
        <Button title={t('Delete local data')} variant="dangerGhost" onPress={() => { setDeleting(true); setConfirmed(false); setError(null); }} disabled={busy} testID="backup-delete" />
      </View>
    </> : <View style={styles.section} testID="backup-confirmation">
      <ThemedText variant="headline">{t(importFile ? 'Backup preview' : 'Delete all local data?')}</ThemedText>
      {importFile ? <>
        <ThemedText variant="small">{importFile.name}</ThemedText>
        <ThemedText variant="small">{t('Exported: {{0}}', new Date(importFile.preview.document.exported_at).toLocaleString(importFile.preview.document.workspace.record.locale))}</ThemedText>
        <ThemedText variant="small">{t('Records: {{0}}', importFile.preview.totalRecords)}</ThemedText>
        <ThemedText variant="small">{t('Tracks: {{0}} · habits: {{1}} · tasks: {{2}}', importFile.preview.counts.local_goals, importFile.preview.counts.local_habits, importFile.preview.counts.local_tasks)}</ThemedText>
        <ThemedText variant="small">{t('Sessions: {{0}} · habit entries: {{1}} · revisions: {{2}}', importFile.preview.counts.local_work_sessions, importFile.preview.counts.local_habit_entries, importFile.preview.counts.local_habit_revisions)}</ThemedText>
        <ThemedText variant="small">{t('Free time: {{0}} · busy time: {{1}}', importFile.preview.counts.local_availability_rules, importFile.preview.counts.local_fixed_commitments)}</ThemedText>
        <ThemedText variant="small">{t('Timezone: {{0}} · language: {{1}}', importFile.preview.document.workspace.record.timezone, importFile.preview.document.workspace.record.locale)}</ThemedText>
      </> : null}
      <ThemedText color="textSecondary">{t(importFile ? 'This replaces ALL current local data. It does not merge plans. Export a copy first if you want to keep your current data.' : 'Your current plan, profile and history will be deleted. This cannot be undone without a saved backup.')}</ThemedText>
      <Pressable accessibilityRole="checkbox" accessibilityLabel={t('I understand that my current local data will be replaced or deleted.')}
        aria-checked={confirmed} aria-disabled={busy}
        {...checkboxKeyboardProps}
        disabled={busy} onPress={() => setConfirmed(!confirmed)} testID="backup-understand" style={styles.confirm}>
        <ThemedText color="accentPrimary">{confirmed ? '☑' : '☐'}</ThemedText>
        <ThemedText style={styles.confirmText}>{t('I understand that my current local data will be replaced or deleted.')}</ThemedText>
      </Pressable>
      {/* Both actions replace everything here, so a copy is one tap away before confirming. */}
      <Button title={t('Save a copy first')} variant="secondary" onPress={() => void exporting()} disabled={busy} testID="backup-save-copy-first" />
      <Button title={t(importFile ? 'Replace my local data' : 'Confirm deletion')} variant="danger" onPress={() => void (importFile ? restore() : deleteAll())} disabled={!confirmed || busy} loading={busy} testID="backup-confirm" />
      <Button title={t('Cancel')} variant="ghost" onPress={cancel} disabled={busy} testID="backup-cancel" />
    </View>}
    {busy ? <ThemedText accessibilityLiveRegion="polite">{t('Working…')}</ThemedText> : null}
    {error ? <ThemedText color="statusError" accessibilityRole="alert">{error}</ThemedText> : null}
    {notice ? <ThemedText accessibilityLiveRegion="polite">{notice}</ThemedText> : null}
  </ScrollView></Screen>;
}

const styles = StyleSheet.create({ content: { gap: 16, paddingBottom: 48 }, section: { gap: 12, paddingVertical: 12 }, confirm: { minHeight: 48, flexDirection: 'row', gap: 12, alignItems: 'center' }, confirmText: { flex: 1 } });
