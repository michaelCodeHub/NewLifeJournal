import { apartIntervals, apartSeconds, averageApartOf, averageApartSeconds, restSeconds } from '../../lib/contractions';
import { check511Rule, contractionSummary } from '../../services/firebase/contractionService';

/**
 * QA F-02: "apart" is START to START everywhere (screen, 5-1-1 alert, shared
 * summary, history). The gap from one ending to the next starting is "rest".
 */

const SEC = 1000;
const MIN = 60 * SEC;
const ts = (ms: number) => ({ toMillis: () => ms });

describe('apart is measured start to start', () => {
  // Three 60 s contractions starting at 0, 5 and 10 minutes: 5 min apart, 4 min rest.
  const starts = [0, 5 * MIN, 10 * MIN];

  it('apartSeconds uses the two start times, not the previous end', () => {
    expect(apartSeconds(0, 5 * MIN)).toBe(300);
    expect(restSeconds(1 * MIN, 5 * MIN)).toBe(240);
  });

  it('pins 300 s apart (not 240 s) for 60 s contractions starting every 5 minutes', () => {
    expect(apartIntervals(starts)).toEqual([300, 300]);
    expect(averageApartSeconds(starts)).toBe(300);
  });

  it('is 0 with fewer than two contractions', () => {
    expect(averageApartSeconds([])).toBe(0);
    expect(averageApartSeconds([0])).toBe(0);
    expect(averageApartOf(undefined)).toBe(0);
  });

  it('rest never goes negative', () => {
    expect(restSeconds(10 * SEC, 5 * SEC)).toBe(0);
  });
});

describe('saved sessions (history) derive spacing from start times', () => {
  it('reads an old session that stored end→start values as start to start', () => {
    // As saved before the fix: intervalSeconds / averageIntervalSeconds were end→start (240 s).
    const oldSession = {
      averageIntervalSeconds: 240,
      contractions: [
        { startTime: ts(0), endTime: ts(1 * MIN), durationSeconds: 60 },
        { startTime: ts(5 * MIN), endTime: ts(6 * MIN), durationSeconds: 60, intervalSeconds: 240 },
        { startTime: ts(10 * MIN), endTime: ts(11 * MIN), durationSeconds: 60, intervalSeconds: 240 },
      ],
    };
    expect(averageApartOf(oldSession.contractions)).toBe(300);
  });

  it('rounds to whole seconds', () => {
    expect(averageApartOf([{ startTime: ts(0) }, { startTime: ts(100_400) }, { startTime: ts(200_000) }])).toBe(100);
  });
});

describe('5-1-1 rule and summary agree with the screen', () => {
  const series = (count: number, everyMs: number, durationSeconds: number) =>
    Array.from({ length: count }, (_, i) => ({ start: i * everyMs, durationSeconds }));

  it('exactly 5 min start to start counts, even though the rest is only 4 min', () => {
    expect(check511Rule(series(13, 5 * MIN, 60))).toBe(true);
  });

  it('one second over 5 min start to start breaks the run', () => {
    expect(check511Rule(series(13, 5 * MIN + SEC, 60))).toBe(false);
  });

  it('the shared summary reports the same start-to-start average', () => {
    expect(contractionSummary(series(3, 5 * MIN, 60))).toContain('avg 5m apart (start to start)');
  });
});
