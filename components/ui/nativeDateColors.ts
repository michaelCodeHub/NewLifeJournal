import type { ThemeColors } from '../../context/ThemeContext';

/**
 * Material 3 date / time picker colours (Android, @expo/ui Jetpack Compose) from theme
 * tokens. Selected states are `action` with `onAction`.
 */
export const datePickerColors = (c: ThemeColors) => ({
  containerColor: c.surface,
  titleContentColor: c.textSecondary,
  headlineContentColor: c.textPrimary,
  weekdayContentColor: c.textSecondary,
  subheadContentColor: c.textSecondary,
  navigationContentColor: c.textSecondary,
  yearContentColor: c.textPrimary,
  disabledYearContentColor: c.textMuted,
  currentYearContentColor: c.primaryDark,
  selectedYearContentColor: c.onAction,
  selectedYearContainerColor: c.action,
  dayContentColor: c.textPrimary,
  disabledDayContentColor: c.textMuted,
  selectedDayContentColor: c.onAction,
  selectedDayContainerColor: c.action,
  todayContentColor: c.primaryDark,
  todayDateBorderColor: c.primaryDark,
  dividerColor: c.border,
});

export const timePickerColors = (c: ThemeColors) => ({
  containerColor: c.surface,
  clockDialColor: c.surfaceSecondary,
  clockDialContentColor: c.textPrimary,
  clockDialSelectedContentColor: c.onAction,
  selectorColor: c.action,
  periodSelectorBorderColor: c.borderStrong,
  periodSelectorContainerColor: c.surface,
  periodSelectorContentColor: c.textSecondary,
  periodSelectorSelectedContainerColor: c.action,
  periodSelectorSelectedContentColor: c.onAction,
  timeSelectorContainerColor: c.surfaceSecondary,
  timeSelectorContentColor: c.textPrimary,
  timeSelectorSelectedContainerColor: c.action,
  timeSelectorSelectedContentColor: c.onAction,
});
