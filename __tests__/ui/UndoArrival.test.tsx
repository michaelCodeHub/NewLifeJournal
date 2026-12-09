import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useRouter } from 'expo-router';
import BabyProfileScreen from '../../app/baby/(tabs)/profile';
import PregnancyProfileScreen from '../../app/(pregnancy)/(tabs)/profile';
import EditBabyScreen from '../../app/baby/editbaby';
import { ThemeProvider } from '../../context/ThemeContext';
import { PROFILE_TAB_NAME } from '../../lib/arrival';

/**
 * QA F-01: "Undo 'Baby has arrived'" is offered from baby-mode You (next to
 * "Before you were born") as well as pregnancy-mode You, only while no other
 * pregnancy is active, and both unlink the same babies with the same copy.
 * The copy names an on-screen path; the label-drift tests below fail if a
 * label it relies on changes.
 */

const ts = (ms: number) => ({ toDate: () => new Date(ms), toMillis: () => ms });
const DAY = 86400000;
const aria = { id: 'b1', name: 'Aria', birthDate: ts(Date.now() - 10 * DAY), fromPregnancyId: 'p1' };
const completed = {
  id: 'p1',
  status: 'completed',
  dueDate: ts(Date.now()),
  birthDate: ts(Date.now() - 10 * DAY),
  completedAt: ts(Date.now() - 10 * DAY),
  transitionedToBabyId: 'b1',
};

const mockUndo = jest.fn(async () => {});
const mockSetMode = jest.fn(async () => {});
let mockPregnancies: object[] = [];
let mockBabies: object[] = [];

jest.mock('../../context/PregnancyContext', () => ({
  usePregnancy: () => ({
    pregnancy: mockPregnancies.find((p: any) => p.status === 'active') ?? mockPregnancies[0] ?? null,
    pregnancies: mockPregnancies,
    isCompleted: !mockPregnancies.some((p: any) => p.status === 'active'),
    getCurrentWeek: () => 40,
    getDaysUntilDue: () => 0,
    undoBabyArrived: mockUndo,
  }),
}));
jest.mock('../../context/BabyContext', () => ({
  useBaby: () => ({
    baby: mockBabies[0] ?? null,
    babies: mockBabies,
    selectBaby: jest.fn(),
    updateBaby: jest.fn(),
    deleteBaby: jest.fn(),
  }),
}));
jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { uid: 'u1' }, userProfile: null, setCurrentMode: mockSetMode }),
}));
// Header, account sections and the Ask button need contexts these tests don't cover.
jest.mock('../../components/profile/ProfileParts', () => ({
  ProfileHeader: () => null,
  AccountSections: () => null,
  PastPregnancies: () => null,
}));
jest.mock('../../components/chat/AskEntry', () => ({ AskButton: () => null }));

const UNDO = 'Undo “Baby has arrived”';
const wrap = (el: React.ReactElement) => render(<ThemeProvider>{el}</ThemeProvider>);
let router: { replace: jest.Mock; push: jest.Mock };

beforeEach(() => {
  mockUndo.mockClear();
  mockSetMode.mockClear();
  mockPregnancies = [completed];
  mockBabies = [aria];
  router = { replace: jest.fn(), push: jest.fn() };
  (useRouter as jest.Mock).mockReturnValue({ ...router, back: jest.fn(), setParams: jest.fn() });
});

describe('baby-mode You', () => {
  it('offers the undo next to "Before you were born" for a completed linked pregnancy', async () => {
    await wrap(<BabyProfileScreen />);
    expect(screen.getByText('Before you were born')).toBeOnTheScreen();
    expect(screen.getByText(UNDO)).toBeOnTheScreen();
  });

  it('hides it while another pregnancy is active', async () => {
    mockPregnancies = [completed, { ...completed, id: 'p2', status: 'active', transitionedToBabyId: undefined }];
    await wrap(<BabyProfileScreen />);
    expect(screen.queryByText(UNDO)).toBeNull();
  });

  it('hides it for a baby with no birth pregnancy', async () => {
    mockBabies = [{ ...aria, fromPregnancyId: undefined }];
    await wrap(<BabyProfileScreen />);
    expect(screen.queryByText(UNDO)).toBeNull();
  });

  it('confirming names the kept baby, unlinks it, then switches to the pregnancy journal', async () => {
    await wrap(<BabyProfileScreen />);
    await fireEvent.press(screen.getByText(UNDO));
    expect(
      screen.getByText(/^Aria's profile is kept\. To remove it, open Profile and tap Aria, then go to Profile → Edit → Remove this baby profile\./)
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Undo'));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/(pregnancy)/(tabs)/home'));
    expect(mockUndo).toHaveBeenCalledWith('p1', ['b1']);
    expect(mockSetMode).toHaveBeenCalledWith('pregnancy');
  });
});

describe('pregnancy-mode You', () => {
  it('uses the same unlink and copy, and stays in pregnancy mode', async () => {
    mockBabies = [aria, { ...aria, id: 'b2', name: 'Leo' }];
    await wrap(<PregnancyProfileScreen />);
    await fireEvent.press(screen.getByText(UNDO));
    expect(screen.getByText(/^Aria and Leo's profiles are kept\. To remove one, open Profile and tap its name/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Undo'));
    await waitFor(() => expect(mockUndo).toHaveBeenCalledWith('p1', ['b1', 'b2']));
    expect(mockSetMode).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe('label drift: every label the copy names is still on screen', () => {
  it('"open Profile and tap [Name]": pregnancy mode\'s profile screen is headed "Profile" and lists the baby', async () => {
    mockPregnancies = [{ ...completed, status: 'active' }]; // where the user lands after the undo
    await wrap(<PregnancyProfileScreen />);
    expect(screen.getByText(PROFILE_TAB_NAME)).toBeOnTheScreen();
    expect(screen.getByText('Aria')).toBeOnTheScreen();
  });

  it('"Profile → Edit → Remove this baby profile": baby mode\'s profile screen, its Edit, and the remove row', async () => {
    await wrap(<BabyProfileScreen />);
    expect(screen.getByText(PROFILE_TAB_NAME)).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Edit'));
    expect(router.push).toHaveBeenCalledWith('/baby/editbaby');

    await wrap(<EditBabyScreen />);
    expect(screen.getByText('Remove this baby profile')).toBeOnTheScreen();
  });
});
