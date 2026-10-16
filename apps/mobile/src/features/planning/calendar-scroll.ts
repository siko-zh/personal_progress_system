import { createContext, useContext } from 'react';
import type { View } from 'react-native';

/** Lets the day axis bring a point of the Calendar into view, e.g. the current time on open. */
export type CalendarScroll = { reveal: (target: View | null) => void };

export const CalendarScrollContext = createContext<CalendarScroll | null>(null);

export function useCalendarScroll(): CalendarScroll | null {
  return useContext(CalendarScrollContext);
}
