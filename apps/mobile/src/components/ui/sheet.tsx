import type { ReactNode } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Screen } from '@/components/ui/screen';
import { useTheme } from '@/hooks/use-theme';

export type SheetScreenProps = {
  eyebrow?: string;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  keyboardShouldPersistTaps?: ScrollViewProps['keyboardShouldPersistTaps'];
  contentStyle?: StyleProp<ViewStyle>;
};

/** Content shell shared by native form-sheet routes. */
export function SheetScreen({
  eyebrow,
  title,
  description,
  children,
  footer,
  keyboardShouldPersistTaps,
  contentStyle,
}: SheetScreenProps) {
  const theme = useTheme();

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[
          {
            gap: theme.spacing.lg,
            paddingBottom: theme.spacing.xxl,
          },
          contentStyle,
        ]}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps={keyboardShouldPersistTaps ?? 'handled'}>
        <View style={{ gap: theme.spacing.xs }}>
          {eyebrow ? (
            <ThemedText variant="section" color="accentPrimary">
              {eyebrow}
            </ThemedText>
          ) : null}
          <ThemedText variant="feature">{title}</ThemedText>
          {description ? (
            <ThemedText variant="small" color="textSecondary">
              {description}
            </ThemedText>
          ) : null}
        </View>
        <View style={{ gap: theme.spacing.sm2 }}>{children}</View>
        {footer ? (
          <View
            style={[
              styles.footer,
              {
                borderTopColor: theme.colors.separator,
                gap: theme.spacing.sm,
                paddingTop: theme.spacing.md,
              },
            ]}>
            {footer}
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
