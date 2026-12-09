import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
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

describe('ListRow action (QA a11y: contraction History nested Delete inside Share)', () => {
  const { IconButton } = jest.requireActual('../../components/ui');
  const isInside = (child: any, parent: any) => {
    for (let n = child.parent; n; n = n.parent) if (n === parent) return true;
    return false;
  };

  it('on a pressable row, the action is a sibling of the row button, not inside it', async () => {
    const onPress = jest.fn();
    const onDelete = jest.fn();
    await wrap(
      <ListRow
        title="3 contractions · 12 min"
        accessibilityLabel="Share the session"
        onPress={onPress}
        action={<IconButton name="trash-outline" onPress={onDelete} accessibilityLabel="Delete session" />}
      />
    );
    const share = screen.getByLabelText('Share the session');
    const del = screen.getByLabelText('Delete session');
    expect(isInside(del, share)).toBe(false);
    expect(isInside(share, del)).toBe(false);
    await fireEvent.press(del);
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('on a plain row, the action sits at the end of the row', async () => {
    await wrap(<ListRow title="Kicks" action={<IconButton name="trash-outline" onPress={() => {}} accessibilityLabel="Delete" />} />);
    expect(screen.getByLabelText('Delete')).toBeTruthy();
  });
});
