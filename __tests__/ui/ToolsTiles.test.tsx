/**
 * Tools rows show their icon in a coloured tile (QA, 2026-12-20): they passed `tone`
 * without `tile`, so every icon rendered plain grey and blue never appeared. The rest of the
 * file guards the app-wide rule that came out of it.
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
jest.mock('../../components/chat/AskEntry', () => ({ AskButton: () => null }));
jest.mock('../../components/tools/ViewsSection', () => ({ ViewsSection: () => null }));
jest.mock('../../context/SubscriptionContext', () => ({ useSubscription: () => ({ isPremium: true }) }));
jest.mock('../../context/BabyContext', () => ({ useBaby: () => ({ baby: { id: 'b', fromPregnancyId: 'p' } }) }));

import PregnancyTools from '../../app/(pregnancy)/(tabs)/tools';
import BabyTools from '../../app/baby/(tabs)/tools';

const flat = (style: unknown) => Object.assign({}, ...([] as unknown[]).concat(style as never).flat(Infinity).filter(Boolean));

/** The tint of every row tile on screen (30 pt squares, ListRow's IconTile), top to bottom. */
const tileTints = () =>
  screen.container
    .queryAll((n: { props: { style?: unknown } }) => {
      const st = flat(n.props.style);
      return st.width === 30 && st.height === 30 && typeof st.backgroundColor === 'string';
    })
    .map((n: { props: { style?: unknown } }) => flat(n.props.style).backgroundColor);
const tint = (tone: Tone) => LIGHT_COLORS[TONES[tone].bg];

const ui = (C: React.ComponentType) => (
  <ThemeProvider>
    <C />
  </ThemeProvider>
);

it('pregnancy Tools: every row has its coloured tile, in order', async () => {
  await render(ui(PregnancyTools));
  const tones: Tone[] = ['orange', 'green', 'plum', 'red', 'blue', 'teal', 'gold', 'neutral', 'blue', 'plum'];
  expect(tileTints()).toEqual(tones.map(tint));
  expect(tileTints()).toContain(LIGHT_COLORS.blueTint); // Charts and Export
});

it('baby Tools: every row has its coloured tile, in order', async () => {
  await render(ui(BabyTools));
  expect(tileTints()).toEqual((['green', 'red', 'gold'] as Tone[]).map(tint));
});

it('Views rows (Timeline, Community) get tiles too', () => {
  const src: string = require('fs').readFileSync('components/tools/ViewsSection.tsx', 'utf8');
  expect(src).toMatch(/tone=\{TONE\[v\.id\] \?\? 'neutral'\}\s+tile/);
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

it('pregnancy Timeline add rows use the entry colours shared with the timeline and Home', () => {
  expect(ENTRY_TONE).toEqual({ symptom: 'orange', visit: 'green', milestone: 'gold', kick: 'plum' });
  const tl: string = fs.readFileSync('app/(pregnancy)/(tabs)/timeline.tsx', 'utf8');
  expect(tl).toMatch(/const KIND_TONE: Record<Kind, Tone> = ENTRY_TONE;/);
  for (const [kind, title] of [['symptom', 'Log a symptom'], ['visit', 'Add a hospital visit'], ['milestone', 'Add a milestone']])
    expect(tl).toMatch(new RegExp(`tile\\s+tone=\\{KIND_TONE\\.${kind}\\}\\s+title="${title}"`));
  expect(fs.readFileSync('components/home/PregnancyHomeSections.tsx', 'utf8')).toMatch(/const KIND_TONE = ENTRY_TONE;/);
});

it('baby Timeline add rows use each kind\'s BABY_LOOK, like its entries', () => {
  const tl: string = fs.readFileSync('app/baby/(tabs)/timeline.tsx', 'utf8');
  for (const kind of Object.keys(BABY_LOOK))
    expect(tl).toMatch(new RegExp(`icon=\\{BABY_LOOK\\.${kind}\\.icon\\}\\s+tile\\s+tone=\\{BABY_LOOK\\.${kind}\\.tone\\}`));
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
