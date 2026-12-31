import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { MilestoneSheet } from '../../components/MilestoneSheet';
import { HealthSheet } from '../../components/baby/HealthSheet';
import { GrowthSheet } from '../../components/baby/GrowthSheet';
import { Button, ToastProvider } from '../../components/ui';
import { DARK_COLORS, LIGHT_COLORS, ThemeProvider } from '../../context/ThemeContext';

/** iPhone feedback, item 2: saving an empty form says what's missing instead of doing nothing. */

const mockAdd = jest.fn(async (..._args: unknown[]) => {});
jest.mock('../../context/PregnancyContext', () => ({ usePregnancy: () => ({ addMilestone: mockAdd, updateMilestone: jest.fn() }) }));
jest.mock('../../context/BabyContext', () => ({
  useBaby: () => ({ baby: null, addHealth: mockAdd, updateHealth: jest.fn(), addGrowth: mockAdd, updateGrowth: jest.fn() }),
}));
let mockScheme: 'light' | 'dark' = 'light';
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => mockScheme }));

const wrap = (ui: React.ReactElement) =>
  render(
    <ThemeProvider>
      <ToastProvider>{ui}</ToastProvider>
    </ThemeProvider>
  );

beforeEach(() => mockAdd.mockClear());

it.each([
  ['milestone', <MilestoneSheet key="m" visible onClose={jest.fn()} />, 'Save milestone', 'Add what happened', 'First kick, baby shower…', 'First kick'],
  ['health entry', <HealthSheet key="h" visible onClose={jest.fn()} />, 'Save', 'Add what it was', '6-in-1, rotavirus…', '6-in-1'],
  ['measurement', <GrowthSheet key="g" visible onClose={jest.fn()} />, 'Save', 'Enter at least one measurement', '4.2', '5'],
])('%s: an empty save shows an error that clears on typing, then saves', async (_name, sheet, save, error, placeholder, text) => {
  await wrap(sheet);
  expect(screen.queryByText(error)).toBeNull();
  expect(screen.getByLabelText(save)).toBeEnabled();
  await fireEvent.press(screen.getByLabelText(save));
  expect(screen.getByText(error)).toBeOnTheScreen();
  expect(mockAdd).not.toHaveBeenCalled();

  await fireEvent.changeText(screen.getByPlaceholderText(placeholder), text);
  expect(screen.queryByText(error)).toBeNull();
  await fireEvent.press(screen.getByLabelText(save));
  await waitFor(() => expect(mockAdd).toHaveBeenCalledTimes(1));
});

it('a measurement out of range still refuses to save', async () => {
  await wrap(<GrowthSheet visible onClose={jest.fn()} />);
  await fireEvent.changeText(screen.getByPlaceholderText('4.2'), '75');
  await fireEvent.press(screen.getByLabelText('Save'));
  expect(screen.getByText('Check the weight (kg)')).toBeOnTheScreen();
  expect(mockAdd).not.toHaveBeenCalled();
});

it.each(['light', 'dark'] as const)('%s: a disabled button is grey; a loading one keeps its colour', async (scheme) => {
  mockScheme = scheme;
  const colors = scheme === 'dark' ? DARK_COLORS : LIGHT_COLORS;
  await wrap(
    <>
      <Button title="Off" disabled />
      <Button title="Busy" disabled loading />
      <Button title="Delete off" variant="danger" disabled />
    </>
  );
  expect(screen.getByLabelText('Off')).toHaveStyle({ backgroundColor: colors.surfaceTertiary });
  expect(screen.getByText('Off')).toHaveStyle({ color: colors.textMuted });
  expect(screen.getByLabelText('Delete off')).toHaveStyle({ backgroundColor: colors.surfaceTertiary });
  expect(screen.getByLabelText('Busy')).toHaveStyle({ backgroundColor: colors.primaryDark });
  expect(screen.getByLabelText('Busy')).toBeDisabled();
  mockScheme = 'light';
});
