/** QA 2026-12-13: Ask in baby mode must not talk about the pregnancy. */
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../context/ThemeContext';
import { AiConsent } from '../../components/chat/AiConsent';
import { Composer } from '../../components/chat/Composer';

jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn() }));

const wrap = (ui: React.ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>);
const composer = (kind?: 'pregnancies' | 'babies') => (
  <Composer
    value=""
    onChangeText={() => undefined}
    onSend={() => undefined}
    onAttach={() => undefined}
    onRemoveAttachment={() => undefined}
    attachments={[]}
    sending={false}
    canSend={false}
    kind={kind}
  />
);

it('baby chat: the consent screen speaks about the baby', async () => {
  await wrap(<AiConsent kind="babies" onAgree={() => undefined} />);
  expect(screen.getByText('Your baby care assistant')).toBeOnTheScreen();
  expect(screen.queryByText(/pregnancy/i)).toBeNull();
});

it('baby chat: the composer asks about the baby', async () => {
  await wrap(composer('babies'));
  expect(screen.getByPlaceholderText('Ask about your baby…')).toBeOnTheScreen();
});

it('pregnancy chat keeps its consent wording (the default)', async () => {
  await wrap(<AiConsent onAgree={() => undefined} />);
  expect(screen.getByText('Your pregnancy assistant')).toBeOnTheScreen();
});

it('pregnancy chat keeps its placeholder (the default)', async () => {
  await wrap(composer());
  expect(screen.getByPlaceholderText('Ask about your pregnancy…')).toBeOnTheScreen();
});
