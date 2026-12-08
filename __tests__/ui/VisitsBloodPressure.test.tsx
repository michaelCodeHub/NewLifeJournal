import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';
import VisitsScreen from '../../app/(pregnancy)/visits';
import { ThemeProvider } from '../../context/ThemeContext';

/** QA F-03: an implausible blood pressure is refused with an error under the field, like weight. */

const mockAdd = jest.fn(async () => {});
jest.mock('../../context/PregnancyContext', () => ({
  usePregnancy: () => ({
    pregnancy: { id: 'p1', dueDate: { toDate: () => new Date(Date.now() + 100 * 86400000) } },
    hospitalVisits: [],
    loading: false,
    addHospitalVisit: mockAdd,
    updateHospitalVisit: jest.fn(),
    deleteHospitalVisit: jest.fn(),
  }),
}));
jest.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1' } }) }));

beforeEach(async () => {
  await AsyncStorage.clear();
  mockAdd.mockClear();
  (useLocalSearchParams as jest.Mock).mockReturnValue({ add: '1' }); // open the add form
});
afterEach(() => (useLocalSearchParams as jest.Mock).mockReturnValue({}));

async function saveWithBp(value: string) {
  await render(
    <ThemeProvider>
      <VisitsScreen />
    </ThemeProvider>
  );
  await waitFor(() => expect(screen.getByPlaceholderText('120/80')).toBeOnTheScreen());
  await fireEvent.changeText(screen.getByPlaceholderText('120/80'), value);
  await fireEvent.press(screen.getByText('Save visit'));
}

it('refuses 400/20 (QA VIS-03) and saves nothing', async () => {
  await saveWithBp('400/20');
  expect(await screen.findByText('Top number should be 60–250')).toBeOnTheScreen();
  expect(mockAdd).not.toHaveBeenCalled();
});

it('refuses a reading whose top number is not higher than the bottom one', async () => {
  await saveWithBp('80/90');
  expect(await screen.findByText('Top number should be higher than the bottom one')).toBeOnTheScreen();
  expect(mockAdd).not.toHaveBeenCalled();
});

it('saves a normal reading', async () => {
  await saveWithBp('118 / 76');
  await waitFor(() => expect(mockAdd).toHaveBeenCalledTimes(1));
  expect(mockAdd).toHaveBeenCalledWith(expect.objectContaining({ bloodPressure: '118/76' }));
});
