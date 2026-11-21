import { act, renderHook } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { useNowMs } from './now';

const ANCHOR = '2026-09-22T09:30:00.000Z';
const ANCHOR_MS = Date.parse(ANCHOR);

describe('useNowMs', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2030-01-01T00:00:00.000Z') });
    jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove: jest.fn() });
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('starts at the anchor and moves with the clock every minute', async () => {
    const readAt = Date.now();
    const { result } = await renderHook(() => useNowMs(ANCHOR, readAt));
    expect(result.current).toBe(ANCHOR_MS);
    await act(async () => {
      jest.advanceTimersByTime(60_000);
    });
    expect(result.current).toBe(ANCHOR_MS + 60_000);
    await act(async () => {
      jest.advanceTimersByTime(120_000);
    });
    expect(result.current).toBe(ANCHOR_MS + 180_000);
  });

  it('ticks on minute boundaries, not a minute after mount', async () => {
    jest.setSystemTime(new Date('2030-01-01T00:00:40.000Z'));
    const readAt = Date.now();
    const { result } = await renderHook(() => useNowMs(ANCHOR, readAt));
    await act(async () => {
      jest.advanceTimersByTime(19_000);
    });
    expect(result.current).toBe(ANCHOR_MS);
    await act(async () => {
      jest.advanceTimersByTime(1_000); // 00:01:00
    });
    expect(result.current).toBe(ANCHOR_MS + 20_000);
    await act(async () => {
      jest.advanceTimersByTime(60_000); // 00:02:00
    });
    expect(result.current).toBe(ANCHOR_MS + 80_000);
  });

  it('resyncs when the app becomes active', async () => {
    let listener: (state: string) => void = () => {};
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, cb: (s: string) => void) => {
      listener = cb;
      return { remove: jest.fn() };
    }) as never);
    const readAt = Date.now();
    const { result } = await renderHook(() => useNowMs(ANCHOR, readAt, 3_600_000));
    jest.setSystemTime(new Date('2030-01-01T00:20:00.000Z'));
    await act(async () => listener('active'));
    expect(result.current).toBe(ANCHOR_MS + 20 * 60_000);
  });

  it('re-anchors when fresh data arrives', async () => {
    const { result, rerender } = await renderHook(
      (props: { iso: string; readAt: number }) => useNowMs(props.iso, props.readAt),
      { initialProps: { iso: ANCHOR, readAt: Date.now() } },
    );
    await act(async () => rerender({ iso: '2026-09-22T11:00:00.000Z', readAt: Date.now() }));
    expect(result.current).toBe(Date.parse('2026-09-22T11:00:00.000Z'));
  });
});
