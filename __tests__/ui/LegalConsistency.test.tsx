import React from 'react';
import fs from 'fs';
import path from 'path';
import { fireEvent, render, screen } from '@testing-library/react-native';
import * as WebBrowser from 'expo-web-browser';
import { ThemeProvider } from '../../context/ThemeContext';
import { Card, Text } from '../../components/ui';
import { LegalLink, LegalRow } from '../../components/shared/LegalLinks';

/**
 * QA F-06b: sign-in, AI consent, the paywall and Profile all name the Terms and
 * the Privacy Policy the same way, from the same source (constants/legal.ts).
 */

jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(async () => ({})) }));
const mockLegal: { termsUrl?: string; privacyUrl?: string } = {};
jest.mock('../../constants/legal', () => ({
  get LEGAL() {
    return mockLegal;
  },
}));

const wrap = (el: React.ReactElement) => render(<ThemeProvider>{el}</ThemeProvider>);

beforeEach(() => {
  (WebBrowser.openBrowserAsync as jest.Mock).mockClear();
  mockLegal.termsUrl = 'https://legal.test/terms';
  mockLegal.privacyUrl = 'https://legal.test/privacy';
});

describe('LegalLink (paywall caption)', () => {
  const caption = (
    <Text>
      Renews automatically. See our <LegalLink doc="terms" /> and <LegalLink doc="privacy" />.
    </Text>
  );

  it('links both documents when configured', async () => {
    await wrap(caption);
    await fireEvent.press(screen.getByRole('link', { name: 'Terms' }));
    expect(WebBrowser.openBrowserAsync).toHaveBeenLastCalledWith('https://legal.test/terms');
    await fireEvent.press(screen.getByRole('link', { name: 'Privacy Policy' }));
    expect(WebBrowser.openBrowserAsync).toHaveBeenLastCalledWith('https://legal.test/privacy');
  });

  it('still names both when neither URL is set, as plain text', async () => {
    mockLegal.termsUrl = undefined;
    mockLegal.privacyUrl = undefined;
    await wrap(caption);
    expect(screen.getByText(/See our Terms and Privacy Policy\./)).toBeOnTheScreen();
    expect(screen.queryAllByRole('link')).toHaveLength(0);
  });
});

describe('LegalRow (Profile)', () => {
  const rows = (
    <Card padded={false}>
      <LegalRow doc="privacy" />
      <LegalRow doc="terms" last />
    </Card>
  );

  it('opens each document', async () => {
    await wrap(rows);
    await fireEvent.press(screen.getByText('Terms of service'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenLastCalledWith('https://legal.test/terms');
    await fireEvent.press(screen.getByText('Privacy policy'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenLastCalledWith('https://legal.test/privacy');
  });

  // QA 2026-12-13: a row that does nothing reads as broken, so it's hidden.
  it('hides a row whose URL is not set, keeps the other', async () => {
    mockLegal.termsUrl = undefined;
    await wrap(rows);
    expect(screen.queryByText('Terms of service')).toBeNull();
    expect(screen.getByText('Privacy policy')).toBeOnTheScreen();
  });

  it('hides both rows when neither URL is set', async () => {
    mockLegal.termsUrl = undefined;
    mockLegal.privacyUrl = undefined;
    await wrap(rows);
    expect(screen.queryByText('Terms of service')).toBeNull();
    expect(screen.queryByText('Privacy policy')).toBeNull();
  });
});

it('reads the Terms / Privacy URLs only through components/shared/LegalLinks.tsx', () => {
  const root = path.join(__dirname, '../..');
  const offenders: string[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.tsx?$/.test(e.name) && /LEGAL\.(termsUrl|privacyUrl)/.test(fs.readFileSync(p, 'utf8'))) {
        offenders.push(path.relative(root, p));
      }
    }
  };
  for (const dir of ['app', 'components', 'context', 'lib', 'services']) walk(path.join(root, dir));
  expect(offenders).toEqual([path.join('components', 'shared', 'LegalLinks.tsx')]);
});
