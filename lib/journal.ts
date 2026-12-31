import type { IconName } from '../components/ui/Icon';
import type { HospitalVisit, KickSession, Symptom } from '../types';
import type { Tone } from '../components/ui/Surfaces';


/* ------------------------------------------------------------- trimester */

export const TOTAL_WEEKS = 40;

/**
 * Weeks 1–13, 14–27 and 28 on (ACOG; "week N" is N completed weeks). The one rule
 * for the app; trimesterOf in functions/src/systemPrompt.ts is the same for Ask.
 */
export const trimesterOf = (week: number): 1 | 2 | 3 => (week <= 13 ? 1 : week <= 27 ? 2 : 3);

export const trimesterLabel = (week: number) =>
  ['', '1st trimester', '2nd trimester', '3rd trimester'][trimesterOf(week)];

export const greeting = (date = new Date()) => {
  const h = date.getHours();
  if (h < 5) return 'Good night';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

/* ---------------------------------------------------------------- visits */

export interface VisitTypeOption {
  label: string;
  db: HospitalVisit['type'];
  icon: IconName;
}

export const VISIT_TYPES: VisitTypeOption[] = [
  { label: 'Checkup', db: 'checkup', icon: 'medkit-outline' },
  { label: 'Ultrasound', db: 'ultrasound', icon: 'pulse-outline' },
  { label: 'Blood test', db: 'test', icon: 'water-outline' },
  { label: 'Glucose test', db: 'test', icon: 'flask-outline' },
  { label: 'Anatomy scan', db: 'ultrasound', icon: 'scan-outline' },
  { label: 'First trimester screening', db: 'test', icon: 'clipboard-outline' },
  { label: 'Non-stress test', db: 'test', icon: 'heart-outline' },
  { label: 'Emergency visit', db: 'emergency', icon: 'alert-circle-outline' },
  { label: 'Other', db: 'checkup', icon: 'ellipsis-horizontal-circle-outline' },
];

const VISIT_DB_LABEL: Record<HospitalVisit['type'], string> = {
  checkup: 'Checkup',
  ultrasound: 'Ultrasound',
  test: 'Test',
  emergency: 'Emergency visit',
};

const VISIT_DB_ICON: Record<HospitalVisit['type'], IconName> = {
  checkup: 'medkit-outline',
  ultrasound: 'pulse-outline',
  test: 'flask-outline',
  emergency: 'alert-circle-outline',
};

/** Prefer the user's specific label (stored in `label`), fall back to the category. */
export const visitTitle = (v: Pick<HospitalVisit, 'type'> & { label?: string }) => v.label || VISIT_DB_LABEL[v.type] || 'Visit';
export const visitIcon = (v: Pick<HospitalVisit, 'type'>) => VISIT_DB_ICON[v.type] ?? 'medkit-outline';

type DatedVisit = Pick<HospitalVisit, 'date'> & Partial<Pick<HospitalVisit, 'weight' | 'bloodPressure' | 'nextVisitDate'>>;

const calendarDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
/** On `now`'s calendar day or later. */
export const isTodayOrLater = (d: Date, now = new Date()) => calendarDay(d) >= calendarDay(now);

/**
 * Where a visit belongs. Every list, chart, export and reminder uses this one rule.
 * Visits have a day but no time, so one dated today stays 'today' until midnight
 * (it may be done or still to come), unless it holds something only a finished visit
 * has: a weight, a blood pressure or the next appointment.
 */
export function visitStage(v: DatedVisit, now = new Date()): 'past' | 'today' | 'future' {
  const date = v.date.toDate();
  if (!isTodayOrLater(date, now)) return 'past';
  if (calendarDay(date) > calendarDay(now)) return 'future';
  return v.weight || v.bloodPressure || v.nextVisitDate ? 'past' : 'today';
}

/** Not known to have happened yet: today's visit or a later one. */
export const isUpcomingVisit = (v: DatedVisit, now = new Date()) => visitStage(v, now) !== 'past';

/** Today's visits, the later ones (soonest first) and the ones that happened (newest first). */
export function splitVisits(
  visits: HospitalVisit[],
  now = new Date()
): { today: HospitalVisit[]; upcoming: HospitalVisit[]; past: HospitalVisit[] } {
  const time = (v: HospitalVisit) => v.date.toDate().getTime();
  const at = (stage: ReturnType<typeof visitStage>) => visits.filter((v) => visitStage(v, now) === stage);
  return {
    today: at('today').sort((a, b) => time(a) - time(b)),
    upcoming: at('future').sort((a, b) => time(a) - time(b)),
    past: at('past').sort((a, b) => time(b) - time(a)),
  };
}

/** Every day with an appointment, from today on, soonest first: visits still to come and saved "next appointment" dates. */
export function appointmentDays(visits: HospitalVisit[], now = new Date()): Date[] {
  const days = new Set<number>();
  for (const v of visits) {
    const date = v.date.toDate();
    if (isUpcomingVisit(v, now)) days.add(calendarDay(date));
    const next = v.nextVisitDate?.toDate();
    if (next && isTodayOrLater(next, now)) days.add(calendarDay(next));
  }
  return [...days].sort((a, b) => a - b).map((ms) => new Date(ms));
}

/* -------------------------------------------------------------- symptoms */

export interface SymptomTypeOption {
  label: string;
  db: Symptom['type'];
  icon: IconName;
}

export const SYMPTOM_TYPES: SymptomTypeOption[] = [
  { label: 'Nausea', db: 'nausea', icon: 'sad-outline' },
  { label: 'Fatigue', db: 'fatigue', icon: 'moon-outline' },
  { label: 'Headache', db: 'headache', icon: 'flash-outline' },
  { label: 'Back pain', db: 'back_pain', icon: 'body-outline' },
  { label: 'Leg cramps', db: 'other', icon: 'walk-outline' },
  { label: 'Heartburn', db: 'other', icon: 'flame-outline' },
  { label: 'Constipation', db: 'other', icon: 'hourglass-outline' },
  { label: 'Mood swings', db: 'other', icon: 'cloudy-outline' },
  { label: 'Swelling', db: 'other', icon: 'water-outline' },
  { label: 'Shortness of breath', db: 'other', icon: 'cloud-outline' },
  { label: 'Other', db: 'other', icon: 'add-circle-outline' },
];

const SYMPTOM_DB_LABEL: Record<Symptom['type'], string> = {
  nausea: 'Nausea',
  fatigue: 'Fatigue',
  headache: 'Headache',
  back_pain: 'Back pain',
  other: 'Other',
};

export const symptomTitle = (s: Pick<Symptom, 'type' | 'label'>) => s.label || SYMPTOM_DB_LABEL[s.type] || 'Symptom';

const SYMPTOM_DB_ICON: Record<Symptom['type'], IconName> = {
  nausea: 'sad-outline',
  fatigue: 'moon-outline',
  headache: 'flash-outline',
  back_pain: 'body-outline',
  other: 'thermometer-outline',
};

/**
 * Each known symptom gets its own icon so a list can be scanned at a glance.
 * Matches the user's label first (e.g. "Heartburn"), then the stored category;
 * anything custom falls back to the general symptoms icon.
 */
export const symptomIcon = (s?: Pick<Symptom, 'type' | 'label'>): IconName => {
  if (!s) return 'thermometer-outline';
  const label = s.label?.trim().toLowerCase();
  const known = label ? SYMPTOM_TYPES.find((t) => t.label.toLowerCase() === label && t.label !== 'Other') : undefined;
  return known?.icon ?? SYMPTOM_DB_ICON[s.type] ?? 'thermometer-outline';
};

/** Category for a free-text or picked label (only 5 DB categories exist). */
export const symptomDbType = (label: string): Symptom['type'] => {
  const known = SYMPTOM_TYPES.find((t) => t.label.toLowerCase() === label.trim().toLowerCase());
  if (known) return known.db;
  const l = label.toLowerCase();
  if (l.includes('nausea') || l.includes('vomit')) return 'nausea';
  if (l.includes('fatigue') || l.includes('tired')) return 'fatigue';
  if (l.includes('headache') || l.includes('migraine')) return 'headache';
  if (l.includes('back')) return 'back_pain';
  return 'other';
};

/* -------------------------------------------------------------- severity */

export const SEVERITY: Record<1 | 2 | 3 | 4 | 5, { label: string; tone: Tone }> = {
  1: { label: 'Mild', tone: 'green' },
  2: { label: 'Moderate', tone: 'green' },
  3: { label: 'Noticeable', tone: 'gold' },
  4: { label: 'Severe', tone: 'orange' },
  5: { label: 'Very severe', tone: 'red' },
};

/* ----------------------------------------------------------------- dates */

export const shortDate = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
export const longDate = (d: Date) =>
  d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

/* ----------------------------------------------------------------- kicks */

/** "1 movement" · "12 movements". */
export const movementCount = (n: number) => `${n} ${n === 1 ? 'movement' : 'movements'}`;

/** A saved kick session in one line, the same in the kick history, the timeline and Home. */
export const kickSessionTitle = (s: Pick<KickSession, 'kickCount' | 'durationMinutes'>) =>
  `${movementCount(s.kickCount)} in ${s.durationMinutes} min`;

/* -------------------------------------------------------- blood pressure */

/** Plausible ranges (QA F-03): anything outside is almost certainly a typo. */
export const BP_RANGE = { systolic: [60, 250], diastolic: [30, 150] } as const;

/**
 * Checks a blood-pressure entry such as "120/80" (spaces allowed). Returns the
 * error to show under the field, or undefined when it is valid. An empty value
 * is valid: the field is optional.
 */
export function validateBloodPressure(input: string): string | undefined {
  const text = input.trim();
  if (!text) return undefined;
  const m = /^(\d{2,3})\s*\/\s*(\d{2,3})$/.exec(text);
  if (!m) return 'Use the format 120/80';
  const systolic = Number(m[1]);
  const diastolic = Number(m[2]);
  const [sMin, sMax] = BP_RANGE.systolic;
  const [dMin, dMax] = BP_RANGE.diastolic;
  if (systolic < sMin || systolic > sMax) return `Top number should be ${sMin}–${sMax}`;
  if (diastolic < dMin || diastolic > dMax) return `Bottom number should be ${dMin}–${dMax}`;
  if (systolic <= diastolic) return 'Top number should be higher than the bottom one';
  return undefined;
}

/* ------------------------------------------------- size comparison wording */

// Words that start with a vowel letter but a consonant sound ("a unicorn"), and the reverse ("an hour").
const A_BEFORE = /^(uni|use|usu|eu|one|once)/;
const AN_BEFORE = /^(hour|honest|honou?r|heir)/;

/** "a" or "an" for a word, by how it sounds (approximately). */
export const indefiniteArticle = (word: string): 'a' | 'an' => {
  const w = word.trim().toLowerCase();
  if (AN_BEFORE.test(w)) return 'an';
  if (A_BEFORE.test(w)) return 'a';
  return /^[aeiou]/.test(w) ? 'an' : 'a';
};

/**
 * The size item as used in "About the size of a banana": lower-case, with the
 * right article. `sizeOfPhrase('Avocado')` → `{ article: 'an', noun: 'avocado', text: 'an avocado' }`.
 */
export const sizeOfPhrase = (item: string): { article: 'a' | 'an'; noun: string; text: string } => {
  const noun = item.trim().toLowerCase();
  const article = indefiniteArticle(noun);
  return { article, noun, text: `${article} ${noun}` };
};
