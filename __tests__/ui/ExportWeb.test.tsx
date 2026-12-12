import React from 'react';
import { Platform } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../context/ThemeContext';
import ExportScreen from '../../app/(pregnancy)/export';

/**
 * QA F-09 (web FAIL): expo-print on web printed the app page and returned
 * undefined, so Export showed "Cannot read properties of undefined (reading 'uri')".
 * Web now prints the report itself; if it can't, it says the PDF is in the app.
 * Never a raw error.
 */

const mockToast = jest.fn();
const mockPrintWeb = jest.fn();
const mockPrintToFile = jest.fn();

jest.mock('../../components/ui', () => ({ ...jest.requireActual('../../components/ui'), useToast: () => ({ show: mockToast }) }));
jest.mock('../../utils/printWeb', () => ({ printReportOnWeb: (...a: unknown[]) => mockPrintWeb(...a) }));
jest.mock('expo-print', () => ({ printToFileAsync: (...a: unknown[]) => mockPrintToFile(...a) }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: async () => false, shareAsync: jest.fn() }));
jest.mock('../../services/monitoring/analytics', () => ({ trackEvent: jest.fn(), errorCode: () => 'unknown' }));
jest.mock('../../context/SubscriptionContext', () => ({ useSubscription: () => ({ isPremium: true }) }));
jest.mock('../../context/PregnancyContext', () => {
  const { Timestamp: T } = jest.requireActual('firebase/firestore');
  const pregnancy = { motherName: 'Ann', dueDate: T.fromDate(new Date(2027, 2, 1)) };
  return {
    usePregnancy: () => ({ pregnancy, hospitalVisits: [], symptoms: [], milestones: [], loading: false, getCurrentWeek: () => 24 }),
  };
});

let restore: { restore: () => void } | undefined;
beforeEach(() => {
  mockToast.mockClear();
  mockPrintWeb.mockReset();
  mockPrintToFile.mockReset();
  restore = jest.replaceProperty(Platform, 'OS', 'web');
});
afterEach(() => restore?.restore());

const generate = async () => {
  await render(<ThemeProvider><ExportScreen /></ThemeProvider>);
  await fireEvent.press(screen.getByText('Generate PDF report'));
};

it('web prints the report itself, not via expo-print, and explains Save as PDF', async () => {
  mockPrintWeb.mockResolvedValue(true);
  await generate();
  expect(mockPrintToFile).not.toHaveBeenCalled();
  expect(mockPrintWeb).toHaveBeenCalledWith(expect.stringContaining('Ann'), expect.stringMatching(/^Bloom & Bump report/));
  expect(mockPrintWeb.mock.calls[0][1]).not.toMatch(/\.pdf$/);
  expect(mockToast).toHaveBeenCalledWith(expect.stringContaining('Save as PDF'));
  expect(screen.queryByText('Share again')).toBeNull();
});

it("web says the PDF is in the app when printing isn't possible", async () => {
  mockPrintWeb.mockResolvedValue(false);
  await generate();
  expect(mockToast).toHaveBeenCalledWith('PDF export is available in the Bloom & Bump app', 'info');
});

it('never shows a raw error', async () => {
  mockPrintWeb.mockRejectedValue(new TypeError("Cannot read properties of undefined (reading 'uri')"));
  await generate();
  expect(mockToast).toHaveBeenCalledWith('Couldn’t create the report. Please try again.', 'error');
  expect(mockToast).not.toHaveBeenCalledWith(expect.stringContaining('Cannot read'), expect.anything());
});

it('native still writes a PDF file with expo-print', async () => {
  restore?.restore();
  restore = jest.replaceProperty(Platform, 'OS', 'ios');
  mockPrintToFile.mockResolvedValue({ uri: 'file:///cache/x.pdf' });
  await generate();
  expect(mockPrintToFile).toHaveBeenCalled();
  expect(mockPrintWeb).not.toHaveBeenCalled();
});
