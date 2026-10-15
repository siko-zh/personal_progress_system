import { createContext, useContext, useMemo, useRef, type ReactNode } from 'react';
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
  testID?: string;
};

type SheetScroll = {
  /** Scrolls just enough to show `target`, e.g. a field focused because it failed validation. */
  reveal: (target: View | null) => void;
};

const SheetScrollContext = createContext<SheetScroll | null>(null);

/** The surrounding form's scroll, or null outside a FormScrollView. */
export function useSheetScroll(): SheetScroll | null {
  return useContext(SheetScrollContext);
}

/**
 * Scrolling area of a form: fields inside it scroll into view when focused
 * off-screen, e.g. the first invalid field after a failed submit.
 */
export function FormScrollView({
  children,
  testID,
  keyboardShouldPersistTaps,
  contentContainerStyle,
  contentStyle,
}: {
  children: ReactNode;
  testID?: string;
  keyboardShouldPersistTaps?: ScrollViewProps['keyboardShouldPersistTaps'];
  contentContainerStyle?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const scrollRef = useRef<ScrollView>(null);
  const contentRef = useRef<View>(null);
  const viewport = useRef({ offset: 0, height: 0 });
  const margin = theme.spacing.lg;
  const scroll = useMemo<SheetScroll>(
    () => ({
      reveal: (target) => {
        const content = contentRef.current;
        if (!target || !content || typeof target.measureLayout !== 'function') return;
        target.measureLayout(
          content,
          (_x, y, _width, height) => {
            const { offset, height: visible } = viewport.current;
            if (y - margin < offset) {
              scrollRef.current?.scrollTo({ y: Math.max(0, y - margin), animated: true });
            } else if (visible > 0 && y + height + margin > offset + visible) {
              scrollRef.current?.scrollTo({ y: y + height + margin - visible, animated: true });
            }
          },
          () => {},
        );
      },
    }),
    [margin],
  );

  return (
    <ScrollView
      ref={scrollRef}
      testID={testID}
      contentContainerStyle={contentContainerStyle}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps={keyboardShouldPersistTaps ?? 'handled'}
      scrollEventThrottle={16}
      onScroll={(event) => {
        viewport.current.offset = event.nativeEvent.contentOffset.y;
      }}
      onLayout={(event) => {
        viewport.current.height = event.nativeEvent.layout.height;
      }}>
      <SheetScrollContext.Provider value={scroll}>
        <View ref={contentRef} style={contentStyle}>
          {children}
        </View>
      </SheetScrollContext.Provider>
    </ScrollView>
  );
}

/** Content shell shared by native form-sheet routes. */
export function SheetScreen({
  eyebrow,
  title,
  description,
  children,
  footer,
  keyboardShouldPersistTaps,
  contentStyle,
  testID,
}: SheetScreenProps) {
  const theme = useTheme();

  return (
    <Screen>
      <FormScrollView
        testID={testID}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: theme.spacing.xxl }}
        contentStyle={[{ gap: theme.spacing.lg }, contentStyle]}>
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
      </FormScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
