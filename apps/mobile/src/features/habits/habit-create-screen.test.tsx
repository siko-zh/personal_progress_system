import { fireEvent, waitFor } from '@testing-library/react-native';

import { setupTestLocalData } from '@/local-data/testing/native-mock';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
import { HabitCreateScreen } from './habit-create-screen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack }),
  useLocalSearchParams: () => ({ areaId: 'area-1' }),
}));

async function seedArea() {
  const data = await setupTestLocalData();
  data.useIds('goal-1', 'area-1');
  await data.repositories.planning.createGoal({ title: 'Java Backend' });
  await data.repositories.planning.createArea({ goalId: 'goal-1', title: 'Spring' });
  return data;
}

describe('HabitCreateScreen', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
    mockBack.mockClear();
  });

  it("suggests the person's own session lengths from onboarding", async () => {
    const data = await seedArea();
    await data.repositories.workspace.update({
      profile: { defaultSessionMinutes: 30, minimumSessionMinutes: 10 },
    });

    const { findByTestId } = await renderWithClient(<HabitCreateScreen />);

    expect(await findByTestId('habit-normal')).toHaveProp('value', '30');
    expect(await findByTestId('habit-minimum')).toHaveProp('value', '10');
    expect(await findByTestId('habit-normal')).toHaveProp('selectTextOnFocus', true);
  });

  it('creates a TIME habit with targets in the chosen area', async () => {
    const data = await seedArea();

    const { findByText, findByTestId } = await renderWithClient(<HabitCreateScreen />);

    fireEvent.changeText(await findByTestId('habit-title'), 'Study Java');
    fireEvent.press(await findByText('Create habit'));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.planning.listHabits()).toEqual([
      expect.objectContaining({
        title: 'Study Java',
        areaId: 'area-1',
        measurementType: 'TIME',
        frequencyType: 'DAILY',
        normalTarget: 60,
        minimumTarget: 20,
        targetUnit: 'MINUTES',
        active: true,
      }),
    ]);
  });

  it('rejects minimum above normal before writing', async () => {
    const data = await seedArea();

    const { findByText, findByTestId } = await renderWithClient(<HabitCreateScreen />);

    fireEvent.changeText(await findByTestId('habit-title'), 'Study Java');
    fireEvent.changeText(await findByTestId('habit-normal'), '20');
    fireEvent.changeText(await findByTestId('habit-minimum'), '60');
    fireEvent.press(await findByText('Create habit'));

    expect(await findByText('Minimum must not exceed normal')).toBeOnTheScreen();
    expect(await data.repositories.planning.listHabits()).toEqual([]);
  });
});
