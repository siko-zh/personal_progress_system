import { router, Stack, Tabs } from 'expo-router';
import { act, renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

import { openNotification } from './open-notification';

// The first case on a cold cache is close to the default 5 s.
jest.setTimeout(20_000);

const page = (name: string) =>
  function Page() {
    return <Text>{name}</Text>;
  };

const APP = {
  _layout: () => <Stack />,
  '(tabs)/_layout': () => <Tabs />,
  '(tabs)/index': page('today page'),
  '(tabs)/profile': page('profile page'),
  '(modals)/_layout': () => <Stack screenOptions={{ presentation: 'modal' }} />,
  '(modals)/session': page('session page'),
  '(modals)/notification-settings': page('settings page'),
  '(modals)/focus/new': page('focus page'),
};

type State = { routes: { name: string; state?: State }[] } | undefined;

function routeNames(state: State): string[] {
  return state?.routes.flatMap((route) => [route.name, ...routeNames(route.state)]) ?? [];
}

/** The router's getters sit on the render result itself, so it travels wrapped. */
async function open(path: string, then: () => void = () => {}) {
  const app = renderRouter(APP);
  await app;
  await act(async () => router.push(path as never));
  await act(async () => then());
  return { app };
}

const copies = (state: unknown, name: string) => routeNames(state as State).filter((route) => route === name).length;

describe('openNotification', () => {
  it('does not stack a second session screen', async () => {
    const { app } = await open('/session', () => openNotification('/session'));
    expect(app.getPathname()).toBe('/session');
    expect(copies(app.getRouterState(), 'session')).toBe(1);
  });

  it.each(['/notification-settings', '/profile'])('returns from %s to one Today', async (from) => {
    const { app } = await open(from, () => openNotification('/'));
    expect(app.getPathname()).toBe('/');
    expect(screen.getByText('today page')).toBeOnTheScreen();
    expect(copies(app.getRouterState(), '(tabs)')).toBe(1);
    expect(copies(app.getRouterState(), '(modals)')).toBe(0);
  });

  it('opens the focus screen of an action on top', async () => {
    const { app } = await open('/profile', () => openNotification('/focus/new?taskId=t1'));
    expect(app.getPathname()).toBe('/focus/new');
    expect(app.getSearchParams()).toMatchObject({ taskId: 't1' });
  });
});
