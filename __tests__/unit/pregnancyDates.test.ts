import path from 'path';
import { execFileSync } from 'child_process';
import { transformFileSync } from '@babel/core';
import { calendarDaysBetween, daysToGo, pregnancyStart, rawWeekOn, weekOn, weekStartDay } from '../../lib/pregnancyDates';
import { upcomingWeekStarts } from '../../services/notificationService';

jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));

const at = (y: number, m: number, d: number, h = 0, min = 0, s = 0) => new Date(y, m - 1, d, h, min, s);
/** However the due date was stored: noon, noon across a clock change, or a sign-up time. */
const STORED: [string, number, number][] = [
  ['noon', 12, 0],
  ['11:00', 11, 0],
  ['13:00', 13, 0],
  ['a sign-up at 21:47', 21, 47],
  ['a sign-up at 00:05', 0, 5],
];
const TIMES = [[0, 0], [8, 59], [11, 59], [12, 0], [15, 0], [23, 59]] as const;

describe.each(STORED)('due Mar 3 2027, stored at %s', (_name, h, min) => {
  const due = at(2027, 3, 3, h, min); // a Wednesday

  it('is 62 days away all day on Dec 31, in week 31', () => {
    for (const [hh, mm] of TIMES) {
      expect(daysToGo(due, at(2026, 12, 31, hh, mm))).toBe(62);
      expect(weekOn(due, at(2026, 12, 31, hh, mm))).toBe(31);
    }
  });

  it('changes week at midnight on the due weekday, not at noon', () => {
    expect(weekOn(due, at(2026, 12, 29, 23, 59, 59))).toBe(30);
    for (const [hh, mm] of TIMES) expect(weekOn(due, at(2026, 12, 30, hh, mm))).toBe(31);
    expect(weekOn(due, at(2027, 1, 5, 23, 59, 59))).toBe(31);
    expect(weekOn(due, at(2027, 1, 6))).toBe(32);
  });

  it('is week 40 with 0 days to go on the due date, then counts on to 42', () => {
    for (const [hh, mm] of TIMES) {
      expect(daysToGo(due, at(2027, 3, 3, hh, mm))).toBe(0);
      expect(weekOn(due, at(2027, 3, 3, hh, mm))).toBe(40);
    }
    expect(daysToGo(due, at(2027, 3, 2, 23, 59))).toBe(1);
    expect(daysToGo(due, at(2027, 3, 4))).toBe(-1);
    expect([at(2027, 3, 9, 23, 59), at(2027, 3, 10), at(2027, 3, 17), at(2027, 4, 30)].map((d) => weekOn(due, d))).toEqual([40, 41, 42, 42]);
  });

  it('starts at week 1, never lower', () => {
    expect(pregnancyStart(due)).toEqual(at(2026, 5, 27));
    expect([at(2026, 5, 1), at(2026, 5, 27), at(2026, 6, 3), at(2026, 6, 9, 23, 59), at(2026, 6, 10)].map((d) => weekOn(due, d))).toEqual([1, 1, 1, 1, 2]);
    expect(rawWeekOn(due, at(2026, 5, 27))).toBe(0);
  });

  it("the \"You're now week N\" reminder is on the day the app changes to week N", () => {
    for (const { week, date } of upcomingWeekStarts(due, at(2026, 12, 1), 40)) {
      expect(date.getHours()).toBe(9);
      expect(weekOn(due, new Date(date.getFullYear(), date.getMonth(), date.getDate()))).toBe(week);
      expect(weekOn(due, new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1, 23, 59))).toBe(week - 1);
    }
  });

  it("keeps that day's reminder until it has been sent", () => {
    const first = (now: Date) => upcomingWeekStarts(due, now, 1)[0].week;
    expect(first(at(2026, 12, 30, 0, 1))).toBe(31);
    expect(first(at(2026, 12, 30, 8, 59))).toBe(31);
    expect(first(at(2026, 12, 30, 9, 1))).toBe(32);
  });

  it('moving it a week moves an entry one week, whatever the time (Rosa: 30 to 28)', () => {
    for (const [hh, mm] of TIMES) {
      const entry = at(2026, 12, 23, hh, mm);
      expect([weekOn(due, entry), weekOn(at(2027, 3, 10, 12), entry)]).toEqual([30, 29]);
    }
  });
});

it('counts Feb 29', () => {
  const due = at(2028, 3, 7, 12);
  expect(daysToGo(due, at(2028, 2, 28, 23, 59))).toBe(8);
  expect(daysToGo(due, at(2028, 2, 29))).toBe(7);
  expect(weekOn(due, at(2028, 2, 28, 23, 59))).toBe(38);
  expect(weekOn(due, at(2028, 2, 29))).toBe(39);
  expect(daysToGo(at(2028, 2, 29, 12), at(2028, 2, 29, 23))).toBe(0);
  expect(calendarDaysBetween(at(2027, 2, 28), at(2027, 3, 1))).toBe(1);
  expect(weekStartDay(due, 40)).toEqual(at(2028, 3, 7));
});

// Jest can't change its own timezone, so each zone runs the real file in its own Node process (as in dateValue.test.ts).
describe('a whole pregnancy, hour by hour, across the clock changes', () => {
  const code = transformFileSync(path.join(__dirname, '../../lib/pregnancyDates.ts'), {
    babelrc: false,
    configFile: false,
    presets: [require.resolve('@babel/preset-typescript')],
    plugins: [require.resolve('@babel/plugin-transform-modules-commonjs')],
  })!.code!;
  const run = (tz: string, body: string) =>
    JSON.parse(
      execFileSync(
        process.execPath,
        ['-e', `const module = { exports: {} }; ((module, exports) => { ${code} })(module, module.exports); const L = module.exports; ${body}`],
        { env: { ...process.env, TZ: tz } }
      ).toString()
    );

  it.each([
    ['America/Toronto', '2027, 2, 3'], // autumn change on the way
    ['America/Toronto', '2027, 6, 14'], // spring change on the way
    ['Europe/London', '2027, 6, 14'],
    ['America/Santiago', '2027, 3, 14'], // midnight doesn't exist on the day of a change
    ['Australia/Lord_Howe', '2027, 6, 14'], // half-hour change
    ['Asia/Kolkata', '2027, 2, 3'],
    ['UTC', '2028, 5, 1'], // Feb 29 on the way
  ])('%s, due %s: one day less each day, one week more every 7 days, only at midnight', (tz, due) => {
    const out = run(
      tz,
      `const out = [];
      for (const h of [0, 11, 12, 13, 21]) {
        const base = new Date(${due});
        const due = new Date(base.getFullYear(), base.getMonth(), base.getDate(), h, 5);
        let bad = 0;
        for (let i = 300; i >= -20; i--) for (const m of [0, 180, 539, 719, 720, 900, 1439]) {
          const now = new Date(base.getFullYear(), base.getMonth(), base.getDate() - i, 0, m);
          if (now.getDate() !== new Date(base.getFullYear(), base.getMonth(), base.getDate() - i, 12).getDate()) continue;
          const week = Math.max(1, Math.min(42, Math.floor((280 - i) / 7)));
          if (L.daysToGo(due, now) !== i || L.weekOn(due, now) !== week) bad++;
        }
        out.push(bad);
      }
      process.stdout.write(JSON.stringify(out));`
    );
    expect(out).toEqual([0, 0, 0, 0, 0]);
  });

  // A due date is stored as a moment. This pins what happens when the phone moves, so it's a known limit.
  it.each([
    ['America/Vancouver', '2027-3-3'],
    ['Europe/London', '2027-3-3'],
    ['Asia/Kolkata', '2027-3-3'],
    ['Asia/Tokyo', '2027-3-4'], // 14 hours ahead: noon in Toronto is already the next day
  ])('a due date picked in Toronto (Mar 3, noon), then seen in %s', (tz, day) => {
    const stored = run('America/Toronto', 'process.stdout.write(JSON.stringify(new Date(2027, 2, 3, 12).getTime()));');
    const seen = run(tz, `const d = new Date(${stored}); const on = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      process.stdout.write(JSON.stringify([d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(), L.daysToGo(d, on), L.weekOn(d, on)]));`);
    // The week and days always agree with the due date the app shows there.
    expect(seen).toEqual([day, 0, 40]);
  });
});
