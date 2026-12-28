import { tactileStyle } from './tactile';

const base = { edgeColor: '#D9A000', depth: 4 };

it('rests on its edge, sinks when pressed, and only dims with reduced motion', () => {
  expect(tactileStyle({ ...base, pressed: false, reducedMotion: false })).toEqual({
    boxShadow: '0 4px 0 0 #D9A000',
  });
  expect(tactileStyle({ ...base, pressed: true, reducedMotion: false })).toEqual({
    boxShadow: '0 1px 0 0 #D9A000',
    transform: [{ translateY: 3 }],
  });
  expect(tactileStyle({ ...base, pressed: true, reducedMotion: true })).toEqual({
    boxShadow: '0 4px 0 0 #D9A000',
    opacity: 0.85,
  });
});
