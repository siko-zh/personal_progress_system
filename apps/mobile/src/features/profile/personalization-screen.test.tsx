import { fireEvent, waitFor } from '@testing-library/react-native';
import { failLocalData, setupTestLocalData } from '@/local-data/testing/native-mock';
import { renderWithClient } from '@/testing/render';
import { useLocaleStore } from '@/store/locale';
import { PersonalizationScreen } from './personalization-screen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack, push: jest.fn() }) }));

describe('personalization screen', () => {
  beforeEach(() => { useLocaleStore.setState({ locale: 'en' }); mockBack.mockClear(); });

  it('skips without saving partial answers or inventing goals', async () => {
    const data = await setupTestLocalData({ onboarded: false });
    const screen = await renderWithClient(<PersonalizationScreen initial />);
    await fireEvent.changeText(await screen.findByTestId('personalization-displayName'), 'Unsaved');
    await fireEvent.changeText(screen.getByTestId('personalization-goalTitle'), 'Unsaved goal');
    await fireEvent.press(screen.getByTestId('personalization-skip'));
    await waitFor(async () => expect((await data.repositories.workspace.get())?.onboardingCompletedAt).not.toBeNull());
    expect((await data.repositories.workspace.get())?.profile.displayName).toBeNull();
    expect(await data.repositories.planning.listGoals()).toEqual([]);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('confirms both steps locally with Russian copy', async () => {
    const data = await setupTestLocalData({ onboarded: false });
    const screen = await renderWithClient(<PersonalizationScreen initial />);
    await fireEvent.press(await screen.findByTestId('personalization-language-ru'));
    expect(await screen.findByText('Что для вас важно сейчас?')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId('personalization-displayName'), 'Серик');
    await fireEvent.changeText(screen.getByTestId('personalization-goalTitle'), 'Изучить Java');
    await fireEvent.press(screen.getByTestId('personalization-submit'));
    await fireEvent.changeText(await screen.findByTestId('personalization-defaultSessionMinutes'), '30');
    await fireEvent.changeText(screen.getByTestId('personalization-minimumSessionMinutes'), '5');
    // Settings that change nothing yet are not asked (UXB012).
    expect(screen.queryByText('Режим планирования')).toBeNull();
    expect(screen.queryByText('Стиль обратной связи')).toBeNull();
    await fireEvent.press(screen.getByTestId('personalization-submit'));
    await waitFor(async () => expect((await data.repositories.workspace.get())?.onboardingCompletedAt).not.toBeNull());
    expect((await data.repositories.workspace.get())).toMatchObject({ locale: 'ru', profile: { displayName: 'Серик', defaultSessionMinutes: 30 } });
    expect((await data.repositories.planning.listGoals())[0].title).toBe('Изучить Java');
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('shows the step, keeps hidden answers and picks the timezone from a searchable list', async () => {
    const data = await setupTestLocalData({ onboarded: false, timezone: 'UTC' });
    await data.repositories.workspace.update({ profile: { preferredFeedbackStyle: 'DIRECT' } });
    const screen = await renderWithClient(<PersonalizationScreen initial />);
    expect(await screen.findByTestId('personalization-step')).toHaveTextContent('Step 1 of 2');
    await fireEvent.press(screen.getByTestId('personalization-submit'));
    expect(await screen.findByTestId('personalization-step')).toHaveTextContent('Step 2 of 2');

    expect(screen.getByTestId('personalization-timezone')).toHaveTextContent('UTC');
    await fireEvent.press(screen.getByTestId('personalization-timezone-change'));
    await fireEvent.changeText(await screen.findByTestId('personalization-timezone-search'), 'tashk');
    await fireEvent.press(await screen.findByTestId('timezone-option-Asia/Tashkent'));
    expect(await screen.findByTestId('personalization-timezone')).toHaveTextContent('Tashkent');
    await fireEvent.press(screen.getByTestId('personalization-submit'));

    await waitFor(async () => expect((await data.repositories.workspace.get())?.onboardingCompletedAt).not.toBeNull());
    expect(await data.repositories.workspace.get()).toMatchObject({
      timezone: 'Asia/Tashkent',
      profile: { preferredFeedbackStyle: 'DIRECT' },
    });
  });

  it('validates minimum, then edits without restarting onboarding or reseeding goals', async () => {
    const data = await setupTestLocalData();
    const completedAt = (await data.repositories.workspace.get())?.onboardingCompletedAt;
    const screen = await renderWithClient(<PersonalizationScreen />);
    await fireEvent.changeText(await screen.findByTestId('personalization-defaultSessionMinutes'), '10');
    await fireEvent.changeText(screen.getByTestId('personalization-minimumSessionMinutes'), '20');
    await fireEvent.press(screen.getByTestId('personalization-submit'));
    expect(await screen.findByText('Minimum time must not exceed usual time')).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByTestId('personalization-minimumSessionMinutes'), '5');
    await fireEvent.press(screen.getByTestId('personalization-submit'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect((await data.repositories.workspace.get())?.onboardingCompletedAt).toBe(completedAt);
    expect(await data.repositories.planning.listGoals()).toEqual([]);
  });

  it('shows retry without resetting unavailable local data', async () => {
    failLocalData();
    const screen = await renderWithClient(<PersonalizationScreen initial />);
    expect(await screen.findByText('Could not open local data. Your data has not been reset.')).toBeOnTheScreen();
    expect(screen.getByText('Try again')).toBeOnTheScreen();
  });
});
