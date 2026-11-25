import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';

const FLAME_OUTER_PATH =
  'M12 1.8c.9 4 6 6.3 6 11.8a6 6 0 0 1-12 0c0-2.9 1.7-4.9 2.9-6 .1 2.4 1.2 3.7 2.7 4.2-.7-3.1-.6-6.6.4-10z';
const FLAME_CORE_PATH =
  'M12.4 11.2c.4 2 3 3.1 3 5.8a3.4 3.4 0 0 1-6.8 0c0-1.5.8-2.5 1.6-3.2.1 1.1.6 1.7 1.3 2-.2-1.5-.1-3 .9-4.6z';

/** Pre-rotated 6-branch snowflake paths around (12, 12) so native, web and Jest render identically. */
function buildSnowflakePaths(): string[] {
  const cx = 12;
  const cy = 12;
  const rotate = (x: number, y: number, degrees: number): [string, string] => {
    const rad = (degrees * Math.PI) / 180;
    const dx = x - cx;
    const dy = y - cy;
    const rx = cx + dx * Math.cos(rad) - dy * Math.sin(rad);
    const ry = cy + dx * Math.sin(rad) + dy * Math.cos(rad);
    return [rx.toFixed(2), ry.toFixed(2)];
  };
  return [0, 60, 120, 180, 240, 300].map((angle) => {
    const [tipX, tipY] = rotate(12, 2.6, angle);
    const [leftX, leftY] = rotate(9.6, 4.8, angle);
    const [midX, midY] = rotate(12, 7.2, angle);
    const [rightX, rightY] = rotate(14.4, 4.8, angle);
    return `M12 12 L${tipX} ${tipY} M${leftX} ${leftY} L${midX} ${midY} L${rightX} ${rightY}`;
  });
}

const SNOWFLAKE_PATHS = buildSnowflakePaths();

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
