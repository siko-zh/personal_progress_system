import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { useLocaleStore } from '@/store/locale';

/** Also available before sign-in, so language never depends on account access. */
export function LanguageSwitch() {
  const locale = useLocaleStore(state => state.locale);
  const setLocale = useLocaleStore(state => state.setLocale);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      <Button title="Русский" size="sm" variant={locale === 'ru' ? 'secondary' : 'ghost'} onPress={() => void setLocale('ru')} testID="language-ru" />
      <Button title="English" size="sm" variant={locale === 'en' ? 'secondary' : 'ghost'} onPress={() => void setLocale('en')} testID="language-en" />
    </View>
  );
}
