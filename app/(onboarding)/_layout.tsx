import { Stack } from 'expo-router';
import { backGesture, pushAnimation } from '../../constants/navigation';
import { useTheme } from '../../context/ThemeContext';

export default function OnboardingLayout() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: pushAnimation(),
        ...backGesture(),
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
