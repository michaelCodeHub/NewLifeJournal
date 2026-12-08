/**
 * QA F-13: the baby-mode AI toggle in Profile is a consent statement
 * (AI_JOURNAL_SUBTITLE.baby) saying what Ask reads. This test pins every field
 * the server's baby prompt (functions/src/systemPrompt.ts buildBabyPrompt) reads.
 * If you change what it sends, this fails: update the consent text in
 * lib/aiConsentCopy.ts and the lists below together.
 */
import { AI_JOURNAL_SUBTITLE } from '../../lib/aiConsentCopy';

/** Fields read, per source, as paths (nested reads as "feeding.amountMl"). */
const mockReads: Record<string, Set<string>> = {};

function mockTracked(source: string, obj: Record<string, any>, prefix = ''): any {
  return new Proxy(obj, {
    get(target, key) {
      if (typeof key !== 'string') return (target as any)[key];
      const path = prefix + key;
      (mockReads[source] ??= new Set()).add(path);
      const v = target[key];
      // Follow nested maps (feeding, diaper), not Timestamps.
      return v && typeof v === 'object' && typeof v.toDate !== 'function' ? mockTracked(source, v, `${path}.`) : v;
    },
  });
}

const mockTs = (d: Date) => ({ toDate: () => d });
const mockNow = Date.now();
const mockAgo = (min: number) => mockTs(new Date(mockNow - min * 60000));

// A fully filled baby, so every optional branch runs. Fields the prompt must NOT read
// (gender, fromPregnancyId, side, growth/health notes) are included on purpose.
const mockBaby = { name: 'Aria', birthDate: mockAgo(60 * 24 * 40), birthWeight: 3.4, birthHeight: 50, gender: 'girl', fromPregnancyId: 'p1' };
const mockActivities = [
  { type: 'feeding', startedAt: mockAgo(30), endedAt: mockAgo(15), feeding: { feedType: 'bottle', amountMl: 90, side: 'left' }, notes: 'Took it well' },
  { type: 'diaper', startedAt: mockAgo(60), diaper: { kind: 'both' }, notes: '' },
  { type: 'sleep', startedAt: mockAgo(10) },
];
const mockGrowth = [{ date: mockAgo(60 * 24), weightKg: 4.6, heightCm: 55, headCm: 37, notes: 'Clinic' }];
const mockHealth = [
  { type: 'vaccine', title: '8-week jabs', date: mockAgo(60 * 24 * 2), nextDate: mockTs(new Date(mockNow + 86400000 * 30)), notes: 'Fine' },
];

const mockQuery = (source: string, docs: Record<string, any>[]) => {
  const q: any = {
    orderBy: () => q,
    limit: () => q,
    get: async () => ({ docs: docs.map((d) => ({ data: () => mockTracked(source, d) })) }),
  };
  return q;
};

jest.mock('../../functions/src/admin', () => {
  const babyRef = {
    collection: (name: string) =>
      mockQuery(name, name === 'activities' ? mockActivities : name === 'growth' ? mockGrowth : mockHealth),
  };
  const babyDoc = { get: async () => ({ exists: true, ref: babyRef, data: () => mockTracked('baby', mockBaby) }) };
  return { db: { collection: () => ({ doc: () => ({ collection: () => ({ doc: () => babyDoc }) }) }) } };
});

const sorted = (s: Set<string> | undefined) => [...(s ?? [])].sort();

it('reads exactly these baby fields (update AI_JOURNAL_SUBTITLE.baby if this changes)', async () => {
  const { buildServerSystemPrompt } = require('../../functions/src/systemPrompt');
  const prompt: string = await buildServerSystemPrompt('u1', 'b1');
  expect(prompt).toContain('BABY:');

  // Name, age and birth details.
  expect(sorted(mockReads.baby)).toEqual(['birthDate', 'birthHeight', 'birthWeight', 'name']);
  // Feeds, sleep and diapers, with the parent's notes on them.
  expect(sorted(mockReads.activities)).toEqual([
    'diaper',
    'diaper.kind',
    'endedAt',
    'feeding',
    'feeding.amountMl',
    'feeding.feedType',
    'notes',
    'startedAt',
    'type',
  ]);
  // Growth.
  expect(sorted(mockReads.growth)).toEqual(['date', 'headCm', 'heightCm', 'weightKg']);
  // Health.
  expect(sorted(mockReads.health)).toEqual(['date', 'nextDate', 'title', 'type']);
  // Nothing else is read.
  expect(Object.keys(mockReads).sort()).toEqual(['activities', 'baby', 'growth', 'health']);
});

it('the consent text names each group of data sent', () => {
  // One entry per group of fields pinned above: baby name, birthDate → age, birth
  // weight/length, activities (feeds, sleep, diapers and their notes), growth, health.
  for (const words of ["baby's name", 'age', 'birth details', 'feeds', 'sleep', 'diapers', 'your notes', 'growth', 'health']) {
    expect(AI_JOURNAL_SUBTITLE.baby).toContain(words);
  }
});
