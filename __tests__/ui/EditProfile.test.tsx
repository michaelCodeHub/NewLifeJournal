import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../context/ThemeContext';

/**
 * Edit profile: first / last name, verified email status and the email change
 * (current password + a verification link to the new address).
 */

const mockApply = jest.fn();
const mockRefresh = jest.fn(async () => {});
let mockVerified = false;
jest.mock('../../context/AuthContext', () => {
  const auth = () => ({
    user: { uid: 'u1', email: 'old@example.com', displayName: 'Ann Smith', photoURL: null, emailVerified: mockVerified },
    userProfile: { name: 'Ann Smith', email: 'old@example.com' },
    applyProfileChanges: mockApply,
    refreshAccount: mockRefresh,
  });
  return { useAuth: auth, useOptionalAuth: auth };
});
jest.mock('../../config/firebase', () => ({
  db: {},
  storage: {},
  auth: { currentUser: { providerData: [{ providerId: 'password' }] } },
}));

const mockSaveNames = jest.fn(async (_uid: string, f: string, l: string) => `${f.trim()} ${l.trim()}`.trim());
const mockRequestEmailChange = jest.fn();
const mockResend = jest.fn(async () => true);
jest.mock('../../services/firebase/profileService', () => ({
  ...jest.requireActual('../../services/firebase/profileService'),
  saveNames: (...a: [string, string, string]) => mockSaveNames(...a),
  requestEmailChange: (...a: unknown[]) => mockRequestEmailChange(...a),
  resendEmailVerification: () => mockResend(),
  uploadProfilePhoto: jest.fn(),
  removeProfilePhoto: jest.fn(),
}));

const EditProfileScreen = require('../../app/(pregnancy)/editprofile').default;
const renderScreen = () => render(<ThemeProvider><EditProfileScreen /></ThemeProvider>);

jest.setTimeout(20000);
beforeEach(() => {
  jest.clearAllMocks();
  mockVerified = false;
});

it('starts from the current name split into first and last', async () => {
  await renderScreen();
  expect(screen.getByDisplayValue('Ann')).toBeOnTheScreen();
  expect(screen.getByDisplayValue('Smith')).toBeOnTheScreen();
});

it('saves a new name and shows it everywhere', async () => {
  await renderScreen();
  await fireEvent.changeText(screen.getByDisplayValue('Ann'), 'Anna');
  await fireEvent.press(screen.getByText('Save'));
  await waitFor(() => expect(mockSaveNames).toHaveBeenCalledWith('u1', 'Anna', 'Smith'));
  expect(mockApply).toHaveBeenCalledWith({ firstName: 'Anna', lastName: 'Smith', name: 'Anna Smith' });
});

it('needs a first name', async () => {
  await renderScreen();
  await fireEvent.changeText(screen.getByDisplayValue('Ann'), '');
  await fireEvent.press(screen.getByText('Save'));
  expect(screen.getByText('Enter your first name')).toBeOnTheScreen();
  expect(mockSaveNames).not.toHaveBeenCalled();
});

it('shows whether the email is verified, and can resend the link', async () => {
  await renderScreen();
  expect(screen.getByText('Not verified')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Resend verification link'));
  await waitFor(() => expect(mockResend).toHaveBeenCalled());
});

it('a verified email says so and offers no resend', async () => {
  mockVerified = true;
  await renderScreen();
  expect(screen.getByText('Verified')).toBeOnTheScreen();
  expect(screen.queryByText('Resend verification link')).toBeNull();
});

it('changing email asks for the current password and sends a link to the new address', async () => {
  mockRequestEmailChange.mockResolvedValueOnce({ ok: true });
  await renderScreen();
  await fireEvent.press(screen.getByText('Change email'));
  await fireEvent.press(screen.getByText('Send verification link'));
  expect(screen.getByText('Enter your new email address.')).toBeOnTheScreen();

  await fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), 'new@example.com');
  await fireEvent.press(screen.getByText('Send verification link'));
  expect(screen.getByText('Enter your current password.')).toBeOnTheScreen();

  await fireEvent.changeText(screen.getByPlaceholderText('Your password'), 'secret');
  await fireEvent.press(screen.getByText('Send verification link'));
  await waitFor(() => expect(mockRequestEmailChange).toHaveBeenCalledWith('new@example.com', 'secret'));
  expect(await screen.findByText(/Open the link we sent to new@example.com/)).toBeOnTheScreen();
});

it('a wrong password is shown on the password field', async () => {
  mockRequestEmailChange.mockResolvedValueOnce({ ok: false, error: 'wrong-password' });
  await renderScreen();
  await fireEvent.press(screen.getByText('Change email'));
  await fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), 'new@example.com');
  await fireEvent.changeText(screen.getByPlaceholderText('Your password'), 'nope');
  await fireEvent.press(screen.getByText('Send verification link'));
  expect(await screen.findByText("That password isn't right.")).toBeOnTheScreen();
});
