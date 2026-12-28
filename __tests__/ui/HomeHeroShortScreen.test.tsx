/** Short screens (iPhone SE 375×667): a smaller picture and tighter gaps keep the week and days to go in the first screen. */
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react-native';
import PregnancyHomeScreen from '../../app/(pregnancy)/(tabs)/home';
import { ThemeProvider, SPACE } from '../../context/ThemeContext';

const mockDims = { width: 375, height: 667, scale: 2, fontScale: 1 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => mockDims,
}));
jest.mock('../../context/PregnancyContext', () => ({ useOptionalPregnancy: () => null,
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
  [667, 1, 220, SPACE.md],
  [852, 1, 268, SPACE.lg],
  [852, 1.3, 232, SPACE.lg],
  [667, 1.3, 196, SPACE.sm],
  [640, 1.3, 196, SPACE.sm], // Rosa: 360×640 dp Android at font 1.3 cut off the hero
  [640, 1, 220, SPACE.md],
])('window %i pt, text ×%f: ring %i, gap %i', async (height, fontScale, ring, gap) => {
  Object.assign(mockDims, { height, fontScale });
  await home();
  await waitFor(() => expect(screen.getByText('As big as', hidden)).toBeOnTheScreen());
  // The art box is 80% of its ring.
  expect(flat(screen.getByTestId('week-picture', hidden).props.style).width).toBe(Math.round(ring * 0.8));
  expect(flat(screen.getByTestId('week-hero-pictures', hidden).parent!.props.style).gap).toBe(gap);
  // Centred in the hero (Rosa: it sat at the left edge on the SE).
  expect(flat(screen.getByTestId('week-picture-ring', hidden).props.style)).toMatchObject({ alignSelf: 'center', width: ring });
});
