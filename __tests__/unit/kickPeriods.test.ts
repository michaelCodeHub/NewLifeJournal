import path from 'path';
import { execFileSync } from 'child_process';
import { transformFileSync } from '@babel/core';
import { kickPeriod } from '../../lib/kickPeriods';

const NOW = new Date(2026, 11, 23, 15); // Wed Dec 23 2026
const at = (y: number, m: number, d: number, value: number, h = 10, min = 0) => ({ date: new Date(y, m, d, h, min), value });
const values = (p: ReturnType<typeof kickPeriod>) => p.days.map((d) => d.value);

describe('kick counter week', () => {
  it('runs Monday to Sunday, adds up sessions per day and leaves days to come empty', () => {
    const p = kickPeriod([at(2026, 11, 21, 10, 0, 0), at(2026, 11, 23, 4), at(2026, 11, 23, 8, 14), at(2026, 11, 20, 99, 23, 59)], 'week', 0, NOW);
    expect(p.title).toBe('Dec 21 – 27');
    expect(values(p)).toEqual([10, 0, 12, null, null, null, null]);
    expect(p.total).toBe(22);
  });

  it('steps back a week, including its last minute', () => {
    const p = kickPeriod([at(2026, 11, 14, 7, 0, 0), at(2026, 11, 20, 9, 23, 59), at(2026, 11, 21, 50, 0, 0)], 'week', -1, NOW);
    expect(p.title).toBe('Dec 14 – 20');
    expect(values(p)).toEqual([7, 0, 0, 0, 0, 0, 9]);
  });

  it('counts Sunday as the end of its week, not the start of the next', () => {
    expect(kickPeriod([], 'week', 0, new Date(2026, 11, 20, 9)).title).toBe('Dec 14 – 20');
    expect(kickPeriod([], 'week', 0, new Date(2026, 11, 21, 0, 0)).title).toBe('Dec 21 – 27');
  });

  it('crosses months and years', () => {
    expect(kickPeriod([], 'week', -3, NOW).title).toBe('Nov 30 – Dec 6');
    const p = kickPeriod([at(2026, 11, 31, 5), at(2027, 0, 1, 6)], 'week', 0, new Date(2027, 0, 2, 9));
    expect(p.title).toBe('Dec 28, 2026 – Jan 3, 2027');
    expect(values(p)).toEqual([0, 0, 0, 5, 6, 0, null]);
    expect(kickPeriod([], 'week', -1, new Date(2027, 0, 6)).title).toBe('Dec 28, 2026 – Jan 3, 2027');
    expect(kickPeriod([], 'week', -2, new Date(2027, 0, 6)).title).toBe('Dec 21 – Dec 27, 2026');
  });
});

describe('kick counter month', () => {
  it('has every day of the month, with a label every seventh day', () => {
    const p = kickPeriod([at(2026, 11, 1, 3), at(2026, 10, 30, 50), at(2026, 11, 23, 11)], 'month', 0, NOW);
    expect(p.title).toBe('December 2026');
    expect(p.days).toHaveLength(31);
    expect(p.days.filter((d) => d.label).map((d) => d.label)).toEqual(['1', '8', '15', '22', '29']);
    expect([p.days[0].value, p.days[22].value, p.days[23].value]).toEqual([3, 11, null]);
    expect(p.total).toBe(14);
  });

  it('crosses the year and knows February, from the 31st too', () => {
    const jan31 = new Date(2028, 0, 31, 12);
    expect(kickPeriod([], 'month', -1, jan31).title).toBe('December 2027');
    expect(kickPeriod([], 'month', -1, new Date(2027, 2, 31)).days).toHaveLength(28);
    expect(kickPeriod([], 'month', -1, new Date(2028, 2, 31)).days).toHaveLength(29);
  });

  it('is empty, not broken, without sessions', () => {
    const p = kickPeriod([], 'month', -5, NOW);
    expect(p.title).toBe('July 2026');
    expect(p.total).toBe(0);
  });
});

// Jest can't change its own timezone, so each zone runs the real file in its own Node process (as in dateValue.test.ts).
describe('when the clocks change', () => {
  const code = transformFileSync(path.join(__dirname, '../../lib/kickPeriods.ts'), {
    babelrc: false,
    configFile: false,
    presets: [require.resolve('@babel/preset-typescript')],
    plugins: [require.resolve('@babel/plugin-transform-modules-commonjs')],
  })!.code!;

  it.each([
    ['America/Toronto', 2026, 2, 8], // 23-hour Sunday
    ['America/Toronto', 2026, 10, 1], // 25-hour Sunday
    ['Europe/London', 2026, 2, 29],
    ['Europe/London', 2026, 9, 25],
    ['America/Santiago', 2026, 8, 6], // midnight doesn't exist that day
  ])('%s %i-%i-%i: every session stays on its own day', (tz, y, m, d) => {
    const script = `
      const module = { exports: {} };
      ((module, exports, require) => { ${code} })(module, module.exports, () => ({ shortDate: (x) => x.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) }));
      const { kickPeriod } = module.exports;
      const now = new Date(${y}, ${m} + 1, 20, 12);
      const out = {};
      for (const mode of ['week', 'month']) {
        // One session late in the evening and one early in the morning of each day around the change.
        const sessions = [];
        for (let i = -3; i <= 3; i++) {
          sessions.push({ date: new Date(${y}, ${m}, ${d} + i, 23, 30), value: 1 }, { date: new Date(${y}, ${m}, ${d} + i, 3, 30), value: 1 });
        }
        const dates = [];
        const seen = [];
        for (let offset = -10; offset <= 0; offset++) {
          for (const day of kickPeriod(sessions, mode, offset, now).days) {
            dates.push(day.date.getFullYear() * 10000 + day.date.getMonth() * 100 + day.date.getDate());
            if (day.value) seen.push([day.date.getMonth(), day.date.getDate(), day.value]);
          }
        }
        out[mode] = { seen, unique: new Set(dates).size === dates.length };
      }
      process.stdout.write(JSON.stringify(out));`;
    const out = JSON.parse(execFileSync(process.execPath, ['-e', script], { env: { ...process.env, TZ: tz } }).toString());
    const expected = Array.from({ length: 7 }, (_, i) => new Date(y, m, d - 3 + i, 12)).map((x) => [x.getMonth(), x.getDate(), 2]);
    for (const mode of ['week', 'month']) {
      expect(out[mode].seen).toEqual(expected);
      expect(out[mode].unique).toBe(true); // no day repeated between periods
    }
  });
});
