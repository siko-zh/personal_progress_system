import { Stack } from 'expo-router';

export default function ModalsLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        presentation: 'modal',
      }}
    >
      <Stack.Screen
        name="quick-add"
        options={{
          presentation: 'formSheet',
          sheetAllowedDetents: [0.72, 1],
          sheetInitialDetentIndex: 0,
          sheetGrabberVisible: true,
        }}
      />
      <Stack.Screen
        name="tasks/new"
        options={{
          presentation: 'formSheet',
          sheetAllowedDetents: [0.62, 1],
          sheetInitialDetentIndex: 0,
          sheetGrabberVisible: true,
        }}
      />
      <Stack.Screen
        name="focus/new"
        options={{
          presentation: 'formSheet',
          sheetAllowedDetents: [0.82, 1],
          sheetInitialDetentIndex: 0,
          sheetGrabberVisible: true,
        }}
      />
    </Stack>
  );
}
