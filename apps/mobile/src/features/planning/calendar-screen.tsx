import { useRouter } from 'expo-router';
import { useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
// The gesture-aware ScrollView stops scrolling while a block is being dragged.
import { ScrollView } from 'react-native-gesture-handler';

import { Screen } from '@/components/ui/screen';
import { ThemedText } from '@/components/themed-text';
import { useStartSession } from '@/features/today/use-today';
import { hapticCommit } from '@/lib/haptics';
import { t, useTranslation } from '@/lib/i18n';
import { CalendarScrollContext, type CalendarScroll } from './calendar-scroll';
import { PlanningView } from './planning-view';

/** Space kept above a revealed point, so the hour before it stays visible. */
const REVEAL_MARGIN = 160;

export function CalendarScreen() {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const router = useRouter();
  const startSession = useStartSession();
  const scrollRef = useRef<ScrollView>(null);
  const contentRef = useRef<View>(null);
  const scroll = useMemo<CalendarScroll>(() => ({
    reveal: (target) => {
      const content = contentRef.current;
      if (!target || !content || typeof target.measureLayout !== 'function') return;
      target.measureLayout(content, (_x, y) => {
        scrollRef.current?.scrollTo({ y: Math.max(0, y - REVEAL_MARGIN), animated: false });
      }, () => {});
    },
  }), []);

  return (
    <Screen>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled">
        <View ref={contentRef} style={styles.inner}>
          <ThemedText variant="feature">{t('Calendar')}</ThemedText>
          <CalendarScrollContext.Provider value={scroll}>
            <PlanningView
              onStart={(target) => {
                void hapticCommit();
                startSession.mutate(target, { onSuccess: () => router.push('/session') });
              }}
            />
          </CalendarScrollContext.Provider>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 40,
  },
  inner: {
    gap: 16,
  },
});
