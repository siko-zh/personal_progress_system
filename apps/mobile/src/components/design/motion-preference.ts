/**
 * The «Reduce motion» switch of the result animations. jest/setup.js mocks it to
 * `true`, so tests see final states; motion tests turn it back off.
 */
export { useReducedMotion as useMotionReduced } from 'react-native-reanimated';
