import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useRouter } from 'expo-router';
import TimelineScreen from '../../app/(pregnancy)/(tabs)/timeline';
import { ThemeProvider } from '../../context/ThemeContext';
import { ToastProvider } from '../../components/ui';
import { recentEntries } from '../../lib/homeFeed';

const mockIn = (days: number) => ({ toDate: () => new Date(Date.now() + days * 86400000) });
const mockData = {
  hospitalVisits: [
    { id: 'far', date: mockIn(30), week: 29, type: 'ultrasound', label: 'Growth scan' },
    { id: 'soon', date: mockIn(3), week: 25, type: 'checkup', label: 'Checkup soon' },
    { id: 'old', date: mockIn(-3), week: 25, type: 'checkup', label: 'Old checkup' },
  ],
  symptoms: [{ id: 's', date: mockIn(-2), week: 25, type: 'other', label: 'Heartburn', severity: 2 }],
  milestones: [{ id: 'm', date: mockIn(-20), week: 22, title: 'First kick' }],
  kickSessions: [
    { id: 'k1', date: mockIn(-1), week: 25, kickCount: 1, durationMinutes: 5, targetReached: false },
    { id: 'k2', date: mockIn(-21), week: 22, kickCount: 11, durationMinutes: 40, targetReached: true },
  ],
};
const mockDeleteKick = jest.fn(async () => {});
jest.mock('../../services/monitoring/analytics', () => ({ trackEvent: jest.fn() }));
jest.mock('../../context/PregnancyContext', () => ({
  usePregnancy: () => ({
    pregnancy: { id: 'p1' },
    ...mockData,
    loading: false,
    deleteKickSession: mockDeleteKick,
    getCurrentWeek: () => 25,
  }),
}));
jest.mock('../../components/MilestoneSheet', () => ({ MilestoneSheet: () => null }));

const TITLES = /^(Growth scan|Checkup soon|Old checkup|Heartburn|First kick|\d+ movements? in \d+ min|Upcoming|Week \d+.*)$/;
const shown = () => screen.getAllByText(TITLES).map((n) => [n.props.children].flat().filter(Boolean).join(''));
const show = async (index: number) => {
  const [picker] = screen.container.queryAll((n) => n.type === 'ExpoUI.Picker');
  await fireEvent(picker, 'selectionChange', index);
};

const mockPush = jest.fn();
beforeEach(async () => {
  mockPush.mockClear();
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush, setParams: jest.fn() });
  await render(
    <ThemeProvider>
      <ToastProvider>
        <TimelineScreen />
      </ToastProvider>
    </ThemeProvider>
  );
});

it('lists upcoming visits first, soonest first, then everything logged by week, newest first', () => {
  expect(shown()).toEqual([
    'Upcoming',
    'Checkup soon',
    'Growth scan',
    'Week 25 · This week',
    '1 movement in 5 min',
    'Heartburn',
    'Old checkup',
    'Week 22',
    'First kick',
    '11 movements in 40 min',
  ]);
});

it('filters to kicks, and a kick session opens the kick counter', async () => {
  await show(3);
  expect(shown()).toEqual(['Week 25 · This week', '1 movement in 5 min', 'Week 22', '11 movements in 40 min']);
  await fireEvent.press(screen.getByText('1 movement in 5 min'));
  expect(mockPush).toHaveBeenCalledWith('/(pregnancy)/kickcounter');
});

it('offers "Open kick counter" instead of Edit for a kick session, and can delete it', async () => {
  await fireEvent.press(screen.getByLabelText('Options for 1 movement in 5 min'));
  expect(screen.getByText('Open kick counter')).toBeOnTheScreen();
  expect(screen.queryByText('Edit entry')).toBeNull();
  await fireEvent.press(screen.getByText('Delete entry'));
  await waitFor(() => expect(screen.getByText('Delete this entry?')).toBeOnTheScreen());
  expect(screen.getByText('"1 movement in 5 min" will be removed from your timeline and the kick counter.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Delete'));
  await waitFor(() => expect(mockDeleteKick).toHaveBeenCalledWith('k1'));
});

it("Home's Recently logged agrees with the timeline", () => {
  const { hospitalVisits: visits, symptoms, milestones, kickSessions } = mockData as never as Record<string, never>;
  expect(recentEntries({ visits, symptoms, milestones, kickSessions }, 5).map((e) => e.title)).toEqual([
    '1 movement in 5 min',
    'Heartburn',
    'Old checkup',
    'First kick',
    '11 movements in 40 min',
  ]);
});
