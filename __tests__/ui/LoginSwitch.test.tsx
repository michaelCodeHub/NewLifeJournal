import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import LoginScreen from '../../app/(auth)/login';
import { ThemeProvider } from '../../context/ThemeContext';

// Get started first, then one sheet with a "Sign in | Create account" switch.

jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ signIn: jest.fn(), signInEmail: jest.fn(), signUpEmail: jest.fn(), resetPassword: jest.fn() }),
}));

async function renderLogin() {
  await render(
    <ThemeProvider>
      <LoginScreen />
    </ThemeProvider>
  );
}

it('opens on the welcome screen: no form until you choose', async () => {
  await renderLogin();
  expect(screen.getByRole('button', { name: 'Get started' })).toBeOnTheScreen();
  expect(screen.queryByPlaceholderText('you@example.com')).toBeNull();
});

it('"Get started" opens create account, and "Sign in" opens sign in', async () => {
  await renderLogin();
  await fireEvent.press(screen.getByRole('button', { name: 'Get started' }));
  expect(screen.getByRole('tab', { name: 'Create account' })).toBeSelected();
  expect(screen.getByText('Confirm password')).toBeOnTheScreen();

  await fireEvent.press(screen.getByLabelText('Back'));
  await fireEvent.press(screen.getByLabelText('Sign in'));
  expect(screen.getByRole('tab', { name: 'Sign in' })).toBeSelected();
  expect(screen.getByLabelText('Welcome back')).toBeOnTheScreen();
});

it('the switch changes between the two forms', async () => {
  await renderLogin();
  await fireEvent.press(screen.getByRole('button', { name: 'Get started' }));
  await fireEvent.press(screen.getByRole('tab', { name: 'Sign in' }));
  expect(screen.queryByText('Confirm password')).toBeNull();
  expect(screen.getByText('Forgot password?')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('tab', { name: 'Create account' }));
  expect(screen.getByText('Confirm password')).toBeOnTheScreen();
  expect(screen.queryByText('Forgot password?')).toBeNull();
});
