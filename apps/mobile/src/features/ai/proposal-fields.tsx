import { View } from 'react-native';
import { TextField } from '@/components/ui/text-field';
import { enumLabel } from '@/lib/i18n';
import { spacing } from '@/theme/spacing';

/** Field-level draft editing; callers validate the complete draft on Confirm. */
export function ProposalFields({ values, onChange, prefix }: {
  values: Record<string, unknown>;
  onChange: (values: Record<string, unknown>) => void;
  prefix: string;
}) {
  return <View style={{ gap: spacing.sm }}>
    {Object.entries(values).map(([field, value]) => (
      <TextField key={field} label={enumLabel(field)}
        value={value === null ? '' : String(value)}
        testID={`${prefix}-${field}`}
        onChangeText={(text) => {
          const numeric = ['normalTarget', 'minimumTarget', 'frequencyValue', 'dayOfWeek'].includes(field);
          const nullable = ['normalTarget', 'minimumTarget', 'frequencyValue', 'targetUnit', 'frequencyConfig', 'description'].includes(field);
          const next = nullable && text.trim() === '' ? null
            : numeric && text.trim() !== '' && Number.isFinite(Number(text)) ? Number(text)
              : field === 'active' && (text === 'true' || text === 'false') ? text === 'true' : text;
          onChange({ ...values, [field]: next });
        }} />
    ))}
  </View>;
}
