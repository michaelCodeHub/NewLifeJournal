import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { BrandLogo } from '../../components/ui';
import { ThemeProvider } from '../../context/ThemeContext';

/** The logo on login and You shows the Zamevi name as text, not the old name baked into an image. */
it('shows the mark next to the name Zamevi', async () => {
  await render(
    <ThemeProvider>
      <BrandLogo height={40} tone="white" />
    </ThemeProvider>
  );
  expect(screen.getByText('Zamevi')).toBeOnTheScreen();
  expect(screen.getAllByRole('image', { name: 'Zamevi' }).length).toBeGreaterThan(0);
});
