/**
 * QA F-13b: the pregnancy AI toggle in Profile is a consent statement
 * (AI_JOURNAL_SUBTITLE.pregnancy) saying what Ask reads. This test pins every
 * field of the person's own data that the server's pregnancy prompt
 * (functions/src/systemPrompt.ts buildServerSystemPrompt) reads. If you change
 * what it sends, this fails: update the consent text in lib/aiConsentCopy.ts and
 * the lists below together.
 */
import { AI_JOURNAL_SUBTITLE } from '../../lib/aiConsentCopy';

/** Fields read, per source, as paths. */
const mockReads: Record<string, Set<string>> = {};

function mockTracked(source: string, obj: Record<string, any>, prefix = ''): any {
  return new Proxy(obj, {
    get(target, key) {
      if (typeof key !== 'string') return (target as any)[key];
      const path = prefix + key;
      (mockReads[source] ??= new Set()).add(path);
      const v = target[key];
      return v && typeof v === 'object' && !Array.isArray(v) && typeof v.toDate !== 'function'
        ? mockTracked(source, v, `${path}.`)
        : v;
    },
  });
}

const mockTs = (d: Date) => ({ toDate: () => d });
const mockNow = Date.now();
const mockDays = (n: number) => mockTs(new Date(mockNow + n * 86400000));

// Fully filled documents, so every optional branch runs. Fields the prompt must NOT
// read (weight, blood pressure, doctor, hospital, photos…) are included on purpose.
const mockFull = {
  status: 'active',
  motherName: 'Jane',
  babyName: 'Olive',
  dueDate: mockDays(100),
  doctorName: 'Dr Who',
  hospital: 'St Elsewhere',
  createdAt: mockDays(-150),
};
const mockState = {
  pregnancies: [mockFull] as Record<string, any>[],
};
const mockSub: Record<string, Record<string, any>[]> = {
  hospitalVisits: [
    { type: 'checkup', label: 'Checkup', date: mockDays(-7), notes: 'All fine', nextVisitDate: mockDays(14), weight: 64, bloodPressure: '112/72', photos: ['x'] },
    // No label: the type is used instead.
    { type: 'ultrasound', date: mockDays(-30), weight: 62 },
  ],
  symptoms: [
    { type: 'back_pain', label: 'Back pain', severity: 3, date: mockDays(-2), notes: 'After walking', photos: ['y'] },
    { type: 'nausea', severity: 2, date: mockDays(-4) },
  ],
  milestones: [{ title: 'First kick', date: mockDays(-20), notes: 'Magic', photos: ['z'] }],
};
// App reference content for the week, not the person's data.
const mockWeek = { babySize: 'Mango', babyLength: '25 cm', babyWeight: '300 g', babyDevelopment: ['a'], motherChanges: ['b'] };

jest.mock('../../functions/src/admin', () => {
  const pregRef = {
    collection: (name: string) => {
      const q: any = {
        orderBy: () => q,
        limit: () => q,
        get: async () => ({ docs: (mockSub[name] ?? []).map((d) => ({ data: () => mockTracked(name, d) })) }),
      };
      return q;
    },
  };
  return {
    db: {
      collection: (name: string) =>
        name === 'pregnancyWeeks'
          ? { doc: () => ({ get: async () => ({ data: () => mockWeek }) }) }
          : {
              doc: () => ({
                collection: () => ({
                  get: async () => ({
                    docs: mockState.pregnancies.map((p) => ({ ref: pregRef, data: () => mockTracked('pregnancy', p) })),
                  }),
                }),
              }),
            },
    },
  };
});

const sorted = (s: Set<string> | undefined) => [...(s ?? [])].sort();
const build = (): Promise<string> => require('../../functions/src/systemPrompt').buildServerSystemPrompt('u1');

beforeEach(() => {
  for (const k of Object.keys(mockReads)) delete mockReads[k];
});

it('active pregnancy: reads exactly these fields (update AI_JOURNAL_SUBTITLE.pregnancy if this changes)', async () => {
  mockState.pregnancies = [mockFull];
  const prompt = await build();
  expect(prompt).toContain("USER'S PREGNANCY:");
  // status picks which pregnancy; the rest is sent.
  expect(sorted(mockReads.pregnancy)).toEqual(['babyName', 'dueDate', 'motherName', 'status']);
  // The 5 most recent symptoms in full; up to 50 for the "most frequent" counts.
  expect(sorted(mockReads.symptoms)).toEqual(['date', 'label', 'notes', 'severity', 'type']);
  // The 3 most recent visits, and upcoming appointment dates. Not weight or blood pressure.
  expect(sorted(mockReads.hospitalVisits)).toEqual(['date', 'label', 'nextVisitDate', 'notes', 'type']);
  // The 3 most recent milestones: title and date only.
  expect(sorted(mockReads.milestones)).toEqual(['date', 'title']);
  expect(Object.keys(mockReads).sort()).toEqual(['hospitalVisits', 'milestones', 'pregnancy', 'symptoms']);
});

it('completed pregnancy: adds only the birth date (and completedAt to pick the latest)', async () => {
  // Two finished pregnancies: completedAt picks the latest.
  mockState.pregnancies = [
    { ...mockFull, status: 'completed', birthDate: mockDays(-800), completedAt: mockDays(-800) },
    { ...mockFull, status: 'completed', birthDate: mockDays(-3), completedAt: mockDays(-3) },
  ];
  const prompt = await build();
  expect(prompt).toContain('Baby born on');
  expect(sorted(mockReads.pregnancy)).toEqual(['babyName', 'birthDate', 'completedAt', 'dueDate', 'motherName', 'status']);
});

it('the consent text names each group of data sent', () => {
  // One entry per group pinned above: motherName, dueDate, babyName, birthDate,
  // symptoms and visits with their notes, milestones, nextVisitDate.
  for (const words of ['your name', 'due date', "baby's name", 'birth date', 'symptoms', 'visits', 'your notes', 'milestones', 'appointment dates']) {
    expect(AI_JOURNAL_SUBTITLE.pregnancy).toContain(words);
  }
});
