import { systemMessage, useTranslation } from '@/lib/i18n';
import { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

export type TextFieldProps = {
  label?: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  /** Short explanation under the field; hidden while an error is shown. */
  hint?: string;
  error?: string;
  secureTextEntry?: boolean;
  editable?: boolean;
  keyboardType?: TextInputProps['keyboardType'];
  /** Typing replaces a suggested value instead of appending to it ("45" → "4530"). */
  selectTextOnFocus?: boolean;
  multiline?: boolean;
  numberOfLines?: number;
  testID?: string;
};

export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  hint,
  error,
  secureTextEntry = false,
  editable = true,
  keyboardType,
  selectTextOnFocus,
  multiline = false,
  numberOfLines,
  testID,
}: TextFieldProps) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const [focused, setFocused] = useState(false);

  const borderColor = error
    ? theme.colors.statusError
    : focused
      ? theme.colors.accentPrimary
      : theme.colors.textSecondary;

  return (
    <View style={styles.container}>
      {label ? (
        <ThemedText variant="small" color="textSecondary" style={styles.label}>
          {label}
        </ThemedText>
      ) : null}
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        accessibilityHint={error ? systemMessage(error) : undefined}
        accessibilityState={{ disabled: !editable }}
        value={value ?? ''}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textSecondary}
        secureTextEntry={secureTextEntry}
        editable={editable}
        keyboardType={keyboardType}
        selectTextOnFocus={selectTextOnFocus}
        multiline={multiline}
        numberOfLines={numberOfLines}
        textAlignVertical={multiline ? 'top' : 'center'}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          theme.typography.body,
          styles.input,
          multiline && styles.multiline,
          {
            color: theme.colors.textPrimary,
            backgroundColor: theme.colors.backgroundPrimary,
            borderColor,
            borderRadius: theme.radius.md,
            paddingVertical: theme.spacing.sm,
            paddingHorizontal: theme.spacing.md,
            opacity: editable ? 1 : 0.5,
          },
        ]}
      />
      {error ? (
        <ThemedText
          variant="small"
          color="statusError"
          style={styles.label}
          accessibilityLiveRegion="polite">
          {systemMessage(error)}
        </ThemedText>
      ) : hint ? (
        <ThemedText variant="small" color="textSecondary" style={styles.label}>
          {hint}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 4,
  },
  label: {
    marginBottom: 2,
  },
  input: {
    borderWidth: 1,
    minHeight: 48,
  },
  multiline: {
    minHeight: 112,
  },
});
