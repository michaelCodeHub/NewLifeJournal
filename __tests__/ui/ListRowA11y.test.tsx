import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { ListRow } from '../../components/ui';
import { rowA11yLabel } from '../../components/ui/Surfaces';
import { ThemeProvider } from '../../context/ThemeContext';

const wrap = async (ui: React.ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>);

describe('ListRow spoken label (QA F-20)', () => {
  it('joins title, value and subtitle in that order, skipping what is not set', () => {
    expect(rowA11yLabel('Charts', 'Plus')).toBe('Charts, Plus');
    expect(rowA11yLabel('Bottom bar', 'Plus', 'Choose your second and third tabs')).toBe(
      'Bottom bar, Plus, Choose your second and third tabs'
    );
    expect(rowA11yLabel('Theme', 'Dark')).toBe('Theme, Dark');
    expect(rowA11yLabel('Export')).toBe('Export');
  });

  it('a pressable row reads its value and subtitle', async () => {
    await wrap(<ListRow title="Charts" value="Plus" subtitle="Weight and symptoms over time" onPress={() => {}} />);
    expect(screen.getByLabelText('Charts, Plus, Weight and symptoms over time')).toBeTruthy();
  });

  it('an explicit accessibilityLabel still wins', async () => {
    await wrap(<ListRow title="Second tab" value="Symptoms" accessibilityLabel="Second tab: Symptoms" onPress={() => {}} />);
    expect(screen.getByLabelText('Second tab: Symptoms')).toBeTruthy();
  });
});
