import { Timestamp } from 'firebase/firestore';

export interface Pregnancy {
  id: string;
  motherName: string;
  dueDate: Timestamp;
  conceptionDate?: Timestamp;
  /** @deprecated Written once at creation and never updated. Use usePregnancy().getCurrentWeek(). */
  currentWeek: number;
  babyName?: string;
  hospital?: string;
  doctorName?: string;
  doctorPhone?: string;
  bloodType?: string;
  status: 'active' | 'completed' | 'archived';
  completedAt?: Timestamp;
  /** The day the baby was born, set by "Baby has arrived". */
  birthDate?: Timestamp;
  transitionedToBabyId?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface HospitalVisit {
  id: string;
  pregnancyId: string;
  date: Timestamp;
  week: number;
  type: 'checkup' | 'ultrasound' | 'test' | 'emergency';
  /** The specific visit type the user picked (e.g. "Glucose test"); `type` is the coarse category. */
  label?: string;
  notes?: string;
  weight?: number;
  bloodPressure?: string;
  nextVisitDate?: Timestamp;
  createdAt: Timestamp;
}

export interface Symptom {
  id: string;
  pregnancyId: string;
  date: Timestamp;
  week: number;
  type: 'nausea' | 'fatigue' | 'headache' | 'back_pain' | 'other';
  /** The user's own label (e.g. "Heartburn"); `type` is only the coarse category. */
  label?: string;
  severity: 1 | 2 | 3 | 4 | 5;
  notes?: string;
  createdAt: Timestamp;
}

export interface Milestone {
  id: string;
  pregnancyId: string;
  date: Timestamp;
  week: number;
  title: string;
  description?: string;
  imageUrl?: string;
  createdAt: Timestamp;
}

export interface PregnancyTimeline {
  id: string;
  pregnancyId: string;
  type: 'visit' | 'symptom' | 'milestone' | 'week_update';
  timestamp: Timestamp;
  title: string;
  description?: string;
  icon?: string;
  createdAt: Timestamp;
}

export interface KickSession {
  id: string;
  pregnancyId: string;
  date: Timestamp;        // session start time
  week: number;
  kickCount: number;
  durationMinutes: number;
  targetReached: boolean; // kickCount >= 10; kept for stored data, never shown (a count isn't a pass mark)
  notes?: string;
  createdAt: Timestamp;
}

export interface Contraction {
  startTime: Timestamp;
  endTime: Timestamp;
  durationSeconds: number;   // endTime - startTime in seconds
  intervalSeconds?: number;  // seconds since previous contraction STARTED (start to start); sessions saved before Dec 2026 hold end→start — derive from startTime instead
}

export interface ContractionSession {
  id: string;
  pregnancyId: string;
  date: Timestamp;           // session start
  week: number;
  contractions: Contraction[];
  durationMinutes: number;   // total session length
  averageDurationSeconds: number;
  averageIntervalSeconds: number; // start to start; older docs hold end→start — screens derive it from contractions[].startTime
  notes?: string;
  createdAt: Timestamp;
}
