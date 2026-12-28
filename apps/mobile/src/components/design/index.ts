/**
 * PPS design primitives — one visual language for progress, action, reward.
 * Screens import from here; feature folders must not invent parallel styles.
 */
export { Chip, type ChipProps, type ChipTone } from './chip';
export { TrackTag, type TrackTagProps } from './track-tag';
export { TrackColorPicker, type TrackColorPickerProps } from './track-color-picker';
export { TrackBreakdown, type TrackBreakdownProps } from './track-breakdown';
export { FlameIcon, SnowflakeIcon } from './streak-icons';
export { WeeklyNormPicker, type WeeklyNormPickerProps } from './weekly-norm-picker';
export { StreakBadge, type StreakBadgeProps } from './streak-badge';
export { StreakPanel, type StreakPanelProps } from './streak-panel';
export { StreakHint, type StreakHintProps } from './streak-hint';
export { SectionHeader, type SectionHeaderProps } from './section-header';
export { EmptyState, type EmptyStateProps } from './empty-state';
export { ProgressRail, type ProgressRailProps } from './progress-rail';
export { MomentumCard, type MomentumCardProps } from './momentum-card';
export { GoalCard, type GoalCardProps } from './goal-card';
export { HabitTile, type HabitTileProps } from './habit-tile';
export { HabitRow, type HabitRowProps, type HabitRowStatus } from './habit-row';
export {
  NowCard,
  CurrentActionCard,
  type NowCardProps,
  type CurrentActionCardProps,
} from './current-action-card';
export { PlanRow, type PlanRowProps, type PlanRowState } from './plan-row';
export { RecoveryCard, type RecoveryCardProps, type RecoveryStep } from './recovery-card';
export { SessionTimer, type SessionTimerProps } from './session-timer';
export {
  CompletionMoment,
  type CompletionMomentProps,
} from './completion-moment';
export {
  AIProposalCard,
  type AIProposalCardProps,
  type AIProposalField,
} from './ai-proposal-card';
export { useAnimatedRailStyle, useGrowStyle, usePopStyle } from './motion';
export { CountUp, type CountUpProps } from './count-up';
export { ParticleBurst, type ParticleBurstProps } from './particle-burst';
export { DayBar, type DayBarProps } from './day-bar';
