import { useLocaleStore } from '@/store/locale';
import { formatCountdown, formatElapsed, formatElapsedAsDuration } from './elapsed';

describe('elapsed formatting', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
  });

  it('formats seconds as HH:MM:SS', () => {
    expect(formatElapsed(0)).toBe('00:00:00');
    expect(formatElapsed(37 * 60 + 24)).toBe('00:37:24');
    expect(formatElapsed(3600 + 65)).toBe('01:01:05');
  });

  it('clamps negative elapsed', () => {
    expect(formatElapsed(-10)).toBe('00:00:00');
  });

  it('formats a Pomodoro countdown without going below zero', () => {
    expect(formatCountdown(25 * 60)).toBe('25:00');
    expect(formatCountdown(61)).toBe('01:01');
    expect(formatCountdown(-1)).toBe('00:00');
  });

  it('formats duration labels for completion', () => {
    expect(formatElapsedAsDuration(52 * 60)).toBe('52 min');
    expect(formatElapsedAsDuration(30)).toBe('1 min');
    expect(formatElapsedAsDuration(90 * 60)).toBe('1 h 30 min');
  });
});
