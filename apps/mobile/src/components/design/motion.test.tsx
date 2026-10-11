import { ReduceMotion } from 'react-native-reanimated';

import { railTimingConfig } from './motion';

describe('design motion', () => {
  it('uses the system reduced-motion setting for progress fills', () => {
    expect(railTimingConfig).toEqual(expect.objectContaining({
      reduceMotion: ReduceMotion.System,
    }));
  });
});
