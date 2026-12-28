import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ThemeProvider } from '../../context/ThemeContext';

/**
 * Screen-level fixes from the testing list:
 *  - password reset says what's wrong when the email is blank;
 *  - symptoms: the ?add=1 link opens the form once (after the screen has slid
 *    in) and is removed from the URL, so a refresh doesn't reopen it.
 */

const mockReset = jest.fn(async () => ({ success: true }));
jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { uid: 'u1' },
    signIn: jest.fn(),
    signInEmail: jest.fn(),
    signUpEmail: jest.fn(),
    resetPassword: mockReset,
  }),
}));
jest.mock('../../context/PregnancyContext', () => ({
  usePregnancy: () => ({
    pregnancy: { id: 'p1', dueDate: { toDate: () => new Date(Date.now() + 100 * 86400000) } },
    symptoms: [],
    loading: false,
    addSymptom: jest.fn(),
    updateSymptom: jest.fn(),
    deleteSymptom: jest.fn(),
    getCurrentWeek: () => 26,
  }),
}));

// Login and symptoms are big screens; under a full parallel run they can take a while.
jest.setTimeout(20000);

const wrap = (ui: React.ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>);

describe('password reset', () => {
  beforeEach(() => mockReset.mockClear());

  it('shows an error on the field when the email is blank, and sends nothing', async () => {
    const LoginScreen = require('../../app/(auth)/login').default;
    await wrap(<LoginScreen />);
    await fireEvent.press(screen.getByLabelText('Sign in')); // from the welcome screen
    await fireEvent.press(screen.getByText('Forgot password?'));
    await fireEvent.press(screen.getByText('Send reset link'));
    expect(screen.getByText('Enter the email you signed up with.')).toBeOnTheScreen();
    expect(mockReset).not.toHaveBeenCalled();
  });

  it('flags an address that is clearly not an email', async () => {
    const LoginScreen = require('../../app/(auth)/login').default;
    await wrap(<LoginScreen />);
    await fireEvent.press(screen.getByLabelText('Sign in')); // from the welcome screen
    await fireEvent.press(screen.getByText('Forgot password?'));
    const fields = screen.getAllByPlaceholderText('you@example.com');
    await fireEvent.changeText(fields[fields.length - 1], 'not-an-email'); // the sheet's field
    await fireEvent.press(screen.getByText('Send reset link'));
    expect(screen.getByText('Enter a valid email address.')).toBeOnTheScreen();
    expect(mockReset).not.toHaveBeenCalled();
  });
});

describe('symptoms ?add=1', () => {
  const setParams = jest.fn();
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.useFakeTimers();
    (useRouter as jest.Mock).mockReturnValue({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), setParams });
    (useLocalSearchParams as jest.Mock).mockReturnValue({ add: '1' });
  });
  afterEach(() => {
    jest.useRealTimers();
    (useLocalSearchParams as jest.Mock).mockReturnValue({});
    (useRouter as jest.Mock).mockReset();
    (useRouter as jest.Mock).mockImplementation(() => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), setParams: jest.fn() }));
  });

  it('clears the parameter and opens the form after the screen transition', async () => {
    const SymptomsScreen = require('../../app/(pregnancy)/symptoms').default;
    await wrap(<SymptomsScreen />);
    expect(setParams).toHaveBeenCalledWith({ add: undefined });
    expect(screen.queryByText('Log symptom')).toBeNull();
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    expect(screen.getAllByText(/Log symptom|Save symptom|How was it/).length).toBeGreaterThan(0);
  });
});
