import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import * as WebBrowser from 'expo-web-browser';
import { ThemeProvider } from '../../context/ThemeContext';
import { AiConsent } from '../../components/chat/AiConsent';

/** QA F-06: the AI consent screen links to the Terms and the Privacy Policy, like sign-in. */

jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(async () => ({})) }));

const mockLegal: { termsUrl?: string; privacyUrl?: string } = {};
// A getter: the factory runs before mockLegal is initialised; LEGAL is read at render.
jest.mock('../../constants/legal', () => ({
  get LEGAL() {
    return mockLegal;
  },
}));

const renderConsent = () =>
  render(
    <ThemeProvider>
      <AiConsent onAgree={jest.fn()} />
    </ThemeProvider>
  );

beforeEach(() => {
  (WebBrowser.openBrowserAsync as jest.Mock).mockClear();
  mockLegal.termsUrl = 'https://legal.test/terms';
  mockLegal.privacyUrl = 'https://legal.test/privacy';
});

it('offers both links next to "Agree and continue" and opens each one', async () => {
  await renderConsent();
  expect(screen.getByText('Agree and continue')).toBeOnTheScreen();
  const links = screen.getAllByRole('link');
  expect(links.map((l) => l.props.children)).toEqual(['Terms', 'Privacy Policy']);

  await fireEvent.press(screen.getByRole('link', { name: 'Terms' }));
  expect(WebBrowser.openBrowserAsync).toHaveBeenLastCalledWith('https://legal.test/terms');
  await fireEvent.press(screen.getByRole('link', { name: 'Privacy Policy' }));
  expect(WebBrowser.openBrowserAsync).toHaveBeenLastCalledWith('https://legal.test/privacy');
});

it('names both documents even when a URL is not configured, without a dead link', async () => {
  mockLegal.termsUrl = undefined;
  await renderConsent();
  expect(screen.getByText(/our Terms and/)).toBeOnTheScreen();
  expect(screen.getAllByRole('link').map((l) => l.props.children)).toEqual(['Privacy Policy']);
});
