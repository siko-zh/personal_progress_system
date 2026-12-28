import { systemMessage, useTranslation } from '@/lib/i18n';
import { useRef, useState, type Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useSheetScroll } from '@/components/ui/sheet';
import { useTheme } from '@/hooks/use-theme';
import { withAppFont } from '@/theme/typography';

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
  /** Keys, URLs and model names must stay exactly as typed. */
  autoCapitalize?: TextInputProps['autoCapitalize'];
  autoCorrect?: boolean;
  /** Typing replaces a suggested value instead of appending to it ("45" → "4530"). */
  selectTextOnFocus?: boolean;
  multiline?: boolean;
  numberOfLines?: number;
  testID?: string;
  /** Lets a form focus the field, e.g. react-hook-form on the first invalid field. */
  ref?: Ref<TextInput>;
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
  autoCapitalize,
  autoCorrect,
  selectTextOnFocus,
  multiline = false,
  numberOfLines,
  testID,
  ref,
}: TextFieldProps) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const sheet = useSheetScroll();
  const containerRef = useRef<View>(null);

  const borderColor = error
    ? theme.colors.statusError
    : focused
      ? theme.colors.accentPrimary
      : theme.colors.textSecondary;

  return (
    <View ref={containerRef} style={styles.container}>
      {label ? (
        <ThemedText variant="small" color="textSecondary" style={styles.label}>
          {label}
        </ThemedText>
      ) : null}
      <TextInput
        ref={ref}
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
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect}
        selectTextOnFocus={selectTextOnFocus}
        multiline={multiline}
        numberOfLines={numberOfLines}
        textAlignVertical={multiline ? 'top' : 'center'}
        onFocus={() => {
          setFocused(true);
          // A field focused off-screen (by the keyboard or a failed submit) scrolls into view.
          sheet?.reveal(containerRef.current);
        }}
        onBlur={() => setFocused(false)}
        style={withAppFont([
          theme.typography.body,
          styles.inputWeight,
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
        ])}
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
  // Body is 500 in PP2; typed text stays 400.
  inputWeight: { fontWeight: '400' },
  container: {
    gap: 4,
  },
  label: {
    marginBottom: 2,
  },
  input: {
    borderWidth: 2,
    minHeight: 48,
  },
  multiline: {
    minHeight: 112,
  },
});
