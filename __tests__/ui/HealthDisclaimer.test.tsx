import React from 'react';
import { render, screen } from '@testing-library/react-native';
import SymptomsScreen from '../../app/(pregnancy)/symptoms';
import ChartsScreen from '../../app/(pregnancy)/charts';
import { ThemeProvider } from '../../context/ThemeContext';
import { HEALTH_DISCLAIMER } from '../../constants/legal';

/** Health logs carry the same "not medical advice" stance as Ask (tracker: P0 decision). */

jest.mock('../../context/PregnancyContext', () => ({
  usePregnancy: () => ({
    pregnancy: { id: 'p1', dueDate: { toDate: () => new Date(Date.now() + 100 * 86400000) } },
    symptoms: [],
    hospitalVisits: [],
    loading: false,
    addSymptom: jest.fn(),
    updateSymptom: jest.fn(),
    deleteSymptom: jest.fn(),
    getCurrentWeek: () => 20,
  }),
}));
jest.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1' } }) }));
jest.mock('../../context/SubscriptionContext', () => ({ useSubscription: () => ({ isPremium: true }) }));

const wrap = (el: React.ReactElement) => render(<ThemeProvider>{el}</ThemeProvider>);

it('says "not medical advice" on the symptoms screen', async () => {
  await wrap(<SymptomsScreen />);
  expect(screen.getByText(HEALTH_DISCLAIMER)).toBeOnTheScreen();
});

it('says "not medical advice" on the health charts (blood pressure) screen', async () => {
  await wrap(<ChartsScreen />);
  expect(screen.getByText(/not medical advice/)).toBeOnTheScreen();
});

it('points people to their midwife or doctor', () => {
  expect(HEALTH_DISCLAIMER).toMatch(/not medical advice/);
  expect(HEALTH_DISCLAIMER).toMatch(/midwife or doctor/);
});
