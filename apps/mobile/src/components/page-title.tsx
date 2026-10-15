import Head from 'expo-router/head';
import { Platform } from 'react-native';

const APP_NAME = 'Personal Progress';

/** Browser tab title on web ("Today · Personal Progress"); native screens show their own headers. */
export function PageTitle({ title }: { title?: string }) {
  if (Platform.OS !== 'web') return null;
  return (
    <Head>
      <title>{title ? `${title} · ${APP_NAME}` : APP_NAME}</title>
    </Head>
  );
}
