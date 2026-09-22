import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useTheme } from '@/hooks/use-theme';

type ScreenPlaceholderProps = {
  title: string;
  question: string;
};

export function ScreenPlaceholder({ title, question }: ScreenPlaceholderProps) {
  const theme = useTheme();

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={[styles.content, { gap: theme.spacing.md, paddingHorizontal: theme.spacing.md }]}>
        <ThemedText variant="title">{title}</ThemedText>
        <ThemedText variant="subtitle" color="textSecondary">
          {question}
        </ThemedText>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
