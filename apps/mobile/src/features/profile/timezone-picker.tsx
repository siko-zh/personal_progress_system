import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { OptionRow } from '@/components/option-row';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { systemMessage, t, useTranslation } from '@/lib/i18n';
import { useLocaleStore } from '@/store/locale';
import { searchTimezones, timezoneCity, utcOffsetLabel } from './timezones';

/**
 * The chosen timezone (the device's by default) with a searchable list
 * behind "Change", instead of typing an IANA name by hand.
 */
export function TimezonePicker({
  value,
  onChange,
  error,
  disabled = false,
}: {
  value: string;
  onChange: (zone: string) => void;
  error?: string;
  disabled?: boolean;
}) {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const locale = useLocaleStore((state) => state.locale);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const results = open ? searchTimezones(query, locale) : [];
  const describe = (zone: string) => `${zone} · ${utcOffsetLabel(zone)}`;

  return (
    <View style={styles.block}>
      <ThemedText variant="small" color="textSecondary">{t('Timezone')}</ThemedText>
      <View style={styles.current}>
        <View style={styles.currentCopy}>
          <ThemedText variant="body" testID="personalization-timezone">{timezoneCity(value, locale)}</ThemedText>
          <ThemedText variant="small" color="textSecondary">{describe(value)}</ThemedText>
        </View>
        <Button
          title={open ? t('Done') : t('Change')}
          variant="ghost"
          size="sm"
          disabled={disabled}
          onPress={() => {
            setOpen(!open);
            setQuery('');
          }}
          testID="personalization-timezone-change"
        />
      </View>
      {open ? (
        <>
          <TextField
            label={t('City or timezone')}
            value={query}
            onChangeText={setQuery}
            placeholder={t('For example: Almaty')}
            testID="personalization-timezone-search"
          />
          {results.map((zone) => (
            <OptionRow
              key={zone}
              title={timezoneCity(zone, locale)}
              meta={describe(zone)}
              selected={zone === value}
              onSelect={() => {
                if (disabled) return;
                onChange(zone);
                setOpen(false);
                setQuery('');
              }}
              testID={`timezone-option-${zone}`}
            />
          ))}
          {results.length === 0 ? (
            <ThemedText variant="small" color="textSecondary">{t('No timezone matches this search')}</ThemedText>
          ) : null}
        </>
      ) : null}
      {error ? (
        <ThemedText variant="small" color="statusError">{systemMessage(error)}</ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 6 },
  current: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  currentCopy: { flex: 1, gap: 2 },
});
