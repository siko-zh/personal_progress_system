import { fireEvent, render } from '@testing-library/react-native';
import { Keyboard } from 'react-native';

import { AdaptiveTabBar } from './adaptive-tab-bar';

const mockPush = jest.fn();
let mockInsets = { top: 0, right: 0, bottom: 0, left: 0 };

jest.mock('expo-router', () => ({
  Tabs: () => null,
  useRouter: () => ({ push: mockPush }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => mockInsets,
}));

const routes = ['index', 'statistics', 'calendar', 'progress'].map((name) => ({
  key: `${name}-key`,
  name,
  params: undefined,
}));

async function renderTabBar(index = 0) {
  const emit = jest.fn(() => ({ defaultPrevented: false }));
  const navigate = jest.fn();
  const descriptors = Object.fromEntries(
    routes.map((route) => [route.key, { options: {} }]),
  );
  const props = {
    state: { index, routes },
    descriptors,
    navigation: { emit, navigate },
  } as unknown as Parameters<typeof AdaptiveTabBar>[0];

  return { ...(await render(<AdaptiveTabBar {...props} />)), emit, navigate };
}

describe('AdaptiveTabBar', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockInsets = { top: 0, right: 0, bottom: 0, left: 0 };
    jest.spyOn(Keyboard, 'isVisible').mockReturnValue(false);
  });

  afterEach(() => jest.restoreAllMocks());

  it('navigates between the four destination tabs', async () => {
    const { getByTestId, emit, navigate } = await renderTabBar();

    fireEvent.press(getByTestId('tab-statistics'));

    expect(emit).toHaveBeenCalledWith({
      type: 'tabPress',
      target: 'statistics-key',
      canPreventDefault: true,
    });
    expect(navigate).toHaveBeenCalledWith('statistics', undefined);
  });

  it('opens Quick Add without turning it into a destination tab', async () => {
    const { getByTestId } = await renderTabBar();

    fireEvent.press(getByTestId('tab-quick-add'));

    expect(mockPush).toHaveBeenCalledWith('/quick-add');
  });

  it('stays out of the way while the software keyboard is visible', async () => {
    jest.mocked(Keyboard.isVisible).mockReturnValue(true);

    const { queryByTestId } = await renderTabBar();

    expect(queryByTestId('adaptive-tab-bar')).toBeNull();
  });

  it('includes landscape and bottom safe-area insets', async () => {
    mockInsets = { top: 0, right: 28, bottom: 20, left: 32 };

    const { getByTestId } = await renderTabBar();

    expect(getByTestId('adaptive-tab-bar')).toHaveStyle({
      paddingLeft: 32,
      paddingRight: 28,
      paddingBottom: 20,
    });
  });
});
