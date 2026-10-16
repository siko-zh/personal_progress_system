import { TextField, type TextFieldProps } from './text-field';

/** A 24-hour "HH:mm" time. */
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "1830" → "18:30": digits only, the colon is added while typing. */
export function formatTimeInput(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
}

/** A 24-hour HH:mm field with the number pad; the whole value is replaced on focus. */
export function TimeField(props: Omit<TextFieldProps, 'keyboardType' | 'selectTextOnFocus'>) {
  return (
    <TextField
      {...props}
      placeholder={props.placeholder ?? '18:30'}
      keyboardType="number-pad"
      selectTextOnFocus
      onChangeText={(text) => props.onChangeText(formatTimeInput(text))}
    />
  );
}
