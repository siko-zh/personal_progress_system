import { Screen } from '@/components/ui/screen';
import { EmptyView } from '@/components/ui/states';

type ScreenPlaceholderProps = {
  title: string;
  question: string;
};

export function ScreenPlaceholder({ title, question }: ScreenPlaceholderProps) {
  return (
    <Screen>
      <EmptyView title={title} hint={question} />
    </Screen>
  );
}
