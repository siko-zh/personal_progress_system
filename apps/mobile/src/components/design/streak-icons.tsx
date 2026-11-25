import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';
import { FLAME_CORE_PATH, FLAME_OUTER_PATH, SNOWFLAKE_PATHS } from './streak-icon-paths';

/** Two-tone custom SVG flame icon (PP2: streakFlame tongue + streakFlameCore center). */
export function FlameIcon({ size = 16, testID }: { size?: number; testID?: string }) {
  const theme = useTheme();
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={testID}>
      <Path d={FLAME_OUTER_PATH} fill={theme.colors.streakFlame} />
      <Path d={FLAME_CORE_PATH} fill={theme.colors.streakFlameCore} />
    </Svg>
  );
}

/** Six-branch ice-blue SVG snowflake icon (PP2: streakFreeze). */
export function SnowflakeIcon({
  size = 16,
  strokeWidth = 2,
  testID,
}: {
  size?: number;
  strokeWidth?: number;
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={testID}>
      {SNOWFLAKE_PATHS.map((d, index) => (
        <Path
          key={index}
          d={d}
          stroke={theme.colors.streakFreeze}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}
