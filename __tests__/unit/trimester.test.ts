import { getQuickSuggestions } from '../../components/chat/ChatEmptyState';
import { getDailyTipsForWeek } from '../../constants/pregnancyWeeks';
import { trimesterLabel, trimesterOf } from '../../lib/journal';

jest.mock('../../functions/src/admin', () => ({ db: {} }));

// Typed locally: a type import would make the root tsc check functions/ (no functions/node_modules in CI).
const { trimesterOf: serverTrimesterOf } = require('../../functions/src/systemPrompt') as { trimesterOf: typeof trimesterOf };

/** Priya's ruling, 2026-12-31 (ACOG): weeks 1–13, 14–27, 28 on. Everything that depends on the trimester changes together. */
it.each([
  [1, 1, '1st trimester'],
  [13, 1, '1st trimester'],
  [14, 2, '2nd trimester'],
  [27, 2, '2nd trimester'],
  [28, 3, '3rd trimester'],
  [42, 3, '3rd trimester'],
])('week %i is trimester %i in the app and in Ask', (week, trimester, label) => {
  expect(trimesterOf(week)).toBe(trimester);
  expect(serverTrimesterOf(week)).toBe(trimester);
  expect(trimesterLabel(week)).toBe(label);
});

it.each([
  [13, 14],
  [27, 28],
])('tips and suggested questions change from week %i to %i, not before', (last, first) => {
  const questions = (w: number) => getQuickSuggestions(w).slice(1);
  for (const of of [getDailyTipsForWeek, questions]) {
    expect(of(last)).toEqual(of(last - 1));
    expect(of(first)).not.toEqual(of(last));
    expect(of(first)).toEqual(of(first + 1));
  }
});

it('the week data has no imports, so the seed script can load it on its own', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../../constants/pregnancyWeeks.ts'), 'utf8');
  expect(src).not.toMatch(/^\s*import\s|\brequire\(/m);
});
