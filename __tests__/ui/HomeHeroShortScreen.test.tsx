/** Short screens (iPhone SE 375×667): a smaller picture and tighter gaps keep Length/Weight above the tab bar. */
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react-native';
import PregnancyHomeScreen from '../../app/(pregnancy)/(tabs)/home';
import { ThemeProvider, SPACE } from '../../context/ThemeContext';

const mockDims = { width: 375, height: 667, scale: 2, fontScale: 1 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => mockDims,
}));
jest.mock('../../context/PregnancyContext', () => ({
  usePregnancy: () => ({
    hospitalVisits: [],
    symptoms: [],
    milestones: [],
    pregnancy: { id: 'p', dueDate: { toDate: () => new Date(Date.now() + 140 * 864e5) }, status: 'active' },
    loading: false,
    error: null,
    isCompleted: false,
    getCurrentWeek: () => 20,
    getDaysUntilDue: () => 140,
  }),
}));
const mockBabies: { id: string; name: string }[] = [];
jest.mock('../../context/BabyContext', () => ({ useBaby: () => ({ babies: mockBabies }) }));
jest.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u' } }), useOptionalAuth: () => null }));
jest.mock('../../services/firebase/weekInfoService', () => ({
  getWeekInfo: jest.fn(async () => ({ week: 20, babySize: 'Banana', babyLength: '6.5 inches', babyWeight: '10.6 ounces', babyDevelopment: [], motherChanges: [], tips: [] })),
  peekWeekInfo: () => null,
}));
jest.mock('../../constants/sizeComparisonImages', () => ({ getSizeComparisonImage: () => 1 }));
jest.mock('../../components/WeekDetailModal', () => () => null);

const flat = (style: unknown) => Object.assign({}, ...([] as unknown[]).concat(style as never).flat(Infinity).filter(Boolean));
const hidden = { includeHiddenElements: true };
const home = () =>
  render(
    <ThemeProvider>
      <PregnancyHomeScreen />
    </ThemeProvider>
  );

it.each([
  [667, 1, 136, SPACE.md],
  [852, 1, 168, SPACE.lg],
  [852, 1.3, 128, SPACE.lg],
  [667, 1.3, 112, SPACE.sm],
  [640, 1.3, 112, SPACE.sm], // Rosa: 360×640 dp Android at font 1.3 cut off Length/Weight
  [640, 1, 136, SPACE.md],
])('window %i pt, text ×%f: disc %i, gap %i', async (height, fontScale, disc, gap) => {
  Object.assign(mockDims, { height, fontScale });
  await home();
  await waitFor(() => expect(screen.getByText('Length', hidden)).toBeOnTheScreen());
  // The art box is 80% of its disc.
  expect(flat(screen.getByTestId('week-picture', hidden).props.style).width).toBe(Math.round(disc * 0.8));
  expect(flat(screen.getByTestId('week-hero-details', hidden).props.style).gap).toBe(gap);
  // Centred in the hero (Rosa: it sat at the left edge on the SE).
  expect(flat(screen.getByTestId('week-picture-disc', hidden).props.style)).toMatchObject({ alignSelf: 'center', width: disc });
});
