import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../context/ThemeContext';
import type { SegmentedControlProps } from '../../components/ui/SegmentedControl.types';

type Seg = <T extends string>(props: SegmentedControlProps<T>) => React.ReactElement;
const { SegmentedControl: KitSeg } = require('../../components/ui') as { SegmentedControl: Seg };

jest.mock('../../lib/haptics', () => ({ haptics: { selection: jest.fn() } }));

type Filter = 'all' | 'visits' | 'symptoms';
const OPTIONS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'visits', label: 'Visits' },
  { value: 'symptoms', label: 'Symptoms' },
];

const renderThemed = (ui: React.ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>);

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('SegmentedControl (the same drawing on every platform)', () => {
  it('renders tabs with the selected state and reports presses', async () => {
    const onChange = jest.fn();
    await renderThemed(<KitSeg value="all" onChange={onChange} options={OPTIONS} />);
    expect(screen.getByRole('tab', { name: 'All' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Visits' })).not.toBeSelected();
    await fireEvent.press(screen.getByRole('tab', { name: 'Symptoms' }));
    expect(onChange).toHaveBeenCalledWith('symptoms');
  });

  it('does not call onChange when the selected segment is tapped again', async () => {
    const onChange = jest.fn();
    await renderThemed(<KitSeg value="all" onChange={onChange} options={OPTIONS} />);
    await fireEvent.press(screen.getByRole('tab', { name: 'All' }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('still selects the first segment when the value is not an option', async () => {
    const onChange = jest.fn();
    await renderThemed(<KitSeg value={'unknown' as Filter} onChange={onChange} options={OPTIONS} />);
    await fireEvent.press(screen.getByRole('tab', { name: 'All' }));
    expect(onChange).toHaveBeenCalledWith('all');
  });
});
