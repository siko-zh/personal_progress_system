import { router, type Href } from 'expo-router';

/** Opens the screen of a tapped notification without stacking copies of what is already open. */
export function openNotification(url: string): void {
  if (url === '/') {
    // Closes the modals over the tabs, then picks the Today tab.
    router.dismissTo('/');
    router.navigate('/');
  } else if (url === '/session') {
    router.navigate('/session');
  } else {
    router.push(url as Href);
  }
}
