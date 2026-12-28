/**
 * Every tool shows its icon in a coloured tile (QA, 2026-12-20: rows that passed `tone`
 * without `tile` rendered plain grey). The rest of the file guards the app-wide rule that
 * came out of it.
 */
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { LIGHT_COLORS, ThemeProvider } from '../../context/ThemeContext';
import { TONES } from '../../components/ui/Surfaces';
import type { Tone } from '../../components/ui';
import { ListRow } from '../../components/ui';
import { ENTRY_TONE } from '../../lib/homeFeed';
import { BABY_LOOK } from '../../lib/baby';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), navigate: jest.fn() }) }));
jest.mock('../../components/profile/ProfileButton', () => ({ ProfileButton: () => null }));
jest.mock('../../components/tools/ViewsSection', () => ({ ViewsSection: () => null }));
jest.mock('../../context/SubscriptionContext', () => ({ useSubscription: () => ({ isPremium: true }) }));
jest.mock('../../context/BabyContext', () => ({ useBaby: () => ({ baby: { id: 'b', fromPregnancyId: 'p' } }) }));

import PregnancyTools from '../../app/(pregnancy)/(tabs)/tools';
import BabyTools from '../../app/baby/(tabs)/tools';

const flat = (style: unknown) => Object.assign({}, ...([] as unknown[]).concat(style as never).flat(Infinity).filter(Boolean));

/** The tint of every tool's icon tile on screen (50 pt squares), top to bottom. */
const tileTints = () =>
  screen.container
    .queryAll((n: { props: { style?: unknown } }) => {
      const st = flat(n.props.style);
      return st.width === 50 && st.height === 50 && typeof st.backgroundColor === 'string';
    })
    .map((n: { props: { style?: unknown } }) => flat(n.props.style).backgroundColor);
const tint = (tone: Tone) => LIGHT_COLORS[TONES[tone].bg];

const ui = (C: React.ComponentType) => (
  <ThemeProvider>
    <C />
  </ThemeProvider>
);

it('pregnancy Tools: every tool has its coloured tile, in order', async () => {
  await render(ui(PregnancyTools));
  const tones: Tone[] = ['orange', 'blue', 'green', 'gold', 'rose', 'plum', 'blue', 'green'];
  expect(tileTints()).toEqual(tones.map(tint));
  // The two timers are the large tiles above them.
  for (const name of [/^Kick counter/, /^Contractions/]) expect(screen.getByRole('button', { name })).toBeOnTheScreen();
});

it('baby Tools: growth and health use the colours of their entries', async () => {
  await render(ui(BabyTools));
  for (const name of [/^Growth/, /^Health/]) expect(screen.getByRole('button', { name })).toBeOnTheScreen();
  const src: string = require('fs').readFileSync('app/baby/(tabs)/tools.tsx', 'utf8');
  for (const kind of ['growth', 'health']) expect(src).toMatch(new RegExp(`icon=\\{BABY_LOOK\\.${kind}\\.icon\\}\\s+tone=\\{BABY_LOOK\\.${kind}\\.tone\\}`));
});

/* ---- Priya's rule (2026-12-20): colour only on rows naming a kind of entry the user logs,
 * the same colour for that kind everywhere; every other row is plain. */

const fs = require('fs');
const path = require('path');
const sourceFiles = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((d: { name: string; isDirectory: () => boolean }) =>
    d.isDirectory() ? sourceFiles(path.join(dir, d.name)) : d.name.endsWith('.tsx') ? [path.join(dir, d.name)] : []
  );
const rowsIn = (file: string): string[] => (fs.readFileSync(file, 'utf8') as string).match(/<ListRow\b[\s\S]*?\/>/g) ?? [];

it('no ListRow passes tone without tile (the tone would be silently dropped)', () => {
  const offenders = [...sourceFiles('app'), ...sourceFiles('components')].flatMap((f) =>
    rowsIn(f)
      .filter((r) => /\btone=/.test(r) && !/\btile\b/.test(r))
      .map((r) => `${f}: ${r.slice(0, 80).replace(/\s+/g, ' ')}`)
  );
  expect(offenders).toEqual([]);
});

it('"Add to your journal" uses the entry colours shared with the journal and Home', () => {
  expect(ENTRY_TONE).toEqual({ symptom: 'orange', visit: 'blue', milestone: 'gold' });
  const add: string = fs.readFileSync('components/AddSheet.tsx', 'utf8');
  for (const [kind, label] of [['symptom', 'Symptom'], ['visit', 'Visit'], ['milestone', 'Milestone']])
    expect(add).toMatch(new RegExp(`label: '${label}', icon: '[a-z-]+', tone: ENTRY_TONE\\.${kind}`));
  for (const kind of Object.keys(BABY_LOOK)) expect(add).toMatch(new RegExp(`\\.\\.\\.BABY_LOOK\\.${kind}, open`));
  for (const file of ['app/(pregnancy)/(tabs)/timeline.tsx', 'components/home/PregnancyHomeSections.tsx'])
    expect([file, /KIND_TONE\b.*= ENTRY_TONE;/.test(fs.readFileSync(file, 'utf8'))]).toEqual([file, true]);
});

it('ListRow warns in dev when tone is passed without tile, and not with it', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  await render(ui(() => <ListRow icon="star-outline" tone="gold" title="Plain" />));
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('ListRow "Plain"'));
  warn.mockClear();
  await render(ui(() => <ListRow icon="star-outline" tone="gold" tile title="Tiled" />));
  await render(ui(() => <ListRow icon="star-outline" title="No tone" />));
  expect(warn).not.toHaveBeenCalled();
  warn.mockRestore();
});
