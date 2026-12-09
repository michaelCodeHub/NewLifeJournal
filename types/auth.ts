import { Timestamp } from 'firebase/firestore';
import { SubscriptionInfo, AiUsage } from './subscription';

export interface User {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  /** The account's email address has been confirmed (Firebase Auth). */
  emailVerified?: boolean;
}

export interface UserProfile {
  email: string;
  /** Full name ("First Last"); kept for everything that shows one name. */
  name: string;
  firstName?: string;
  lastName?: string;
  /** Profile photo URL (profilePhotos/{uid}/…), or null when removed. */
  picture?: string | null;
  createdAt: Timestamp;
  lastLogin: Timestamp;
  currentMode: 'pregnancy' | 'baby' | null;
  /** Bottom-bar slots per mode (QA F-05). Read through resolveTabBar: may be missing or stale. */
  tabBar?: { pregnancy?: unknown; baby?: unknown };
  // Optional so existing user docs without these fields keep working —
  // absence is treated as free tier / zero usage. See MONETIZATION_PLAN.md.
  subscription?: SubscriptionInfo;
  aiUsage?: AiUsage;
  // Manual plan override for test/comped accounts. Server-only (firestore.rules);
  // set with functions/scripts/setPlan.js. Wins over any purchase.
  devTierOverride?: 'free' | 'premium' | null;
}

export interface AuthState {
  user: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  profileLoading: boolean;
  error: string | null;
}
