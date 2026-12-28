import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { BrandLogo } from '../../components/ui';
import { ThemeProvider } from '../../context/ThemeContext';

/** The logo on login and You is one drawing, read out as Zamevi. */
it('is read out as Zamevi, once', async () => {
  await render(
    <ThemeProvider>
      <BrandLogo height={40} tone="white" />
    </ThemeProvider>
  );
  expect(screen.getAllByRole('image', { name: 'Zamevi' })).toHaveLength(1);
});
