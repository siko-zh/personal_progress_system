import { useLocaleStore } from '@/store/locale';
import { habitAmount, habitTargetMeta } from './target-label';

describe('habit target labels', () => {
  afterEach(() => useLocaleStore.setState({ locale: 'en' }));

  it('names amounts in the habit unit instead of assuming minutes', () => {
    useLocaleStore.setState({ locale: 'ru' });
    expect(habitAmount(60, 'MINUTES')).toBe('60 мин');
    expect(habitAmount(3, 'TIMES')).toBe('3 раз');
    expect(habitAmount(2, null)).toBe('2');
  });

  it('summarizes normal and minimum targets, and nothing for yes/no habits', () => {
    useLocaleStore.setState({ locale: 'ru' });
    expect(habitTargetMeta({ normalTarget: 60, minimumTarget: 20, targetUnit: 'MINUTES' })).toBe(
      '60 мин · минимум 20 мин',
    );
    expect(habitTargetMeta({ normalTarget: 3, minimumTarget: 1, targetUnit: 'TIMES' }, 'usually')).toBe(
      'Обычно 3 раз · минимум 1 раз',
    );
    expect(habitTargetMeta({ normalTarget: null, minimumTarget: null, targetUnit: null })).toBeNull();
  });
});
