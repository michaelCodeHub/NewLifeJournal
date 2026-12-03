import React, { createContext, useContext, useState, useEffect, useMemo, ReactNode } from 'react';
import { onAuthStateChanged, User as FirebaseUser, Auth } from 'firebase/auth';
import { doc, getDoc, setDoc, Timestamp, updateDoc } from 'firebase/firestore';
import { auth as firebaseAuth, db } from '../config/firebase';

// Cast to typed Auth to satisfy TS since firebase.ts uses a let + try/catch init pattern
const auth = firebaseAuth as Auth;
import { signInWithGoogle, signOutFromGoogle, configureGoogleSignIn } from '../services/googleAuth';
import { signUpWithEmail, signInWithEmail, sendPasswordReset } from '../services/emailAuth';
import { User, UserProfile, AuthState } from '../types';
import { setToken, deleteToken } from '../services/tokenStorage';
import { trackEvent, setAnalyticsUserId } from '../services/monitoring/analytics';
import { reloadAccount, syncProfileEmail } from '../services/firebase/profileService';
import { logError } from '../services/monitoring/errorLogger';

interface AuthContextType extends AuthState {
  signIn: () => Promise<{ success: boolean; error?: string }>;
  signInEmail: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  signUpEmail: (email: string, password: string) => Promise<{ success: boolean; error?: string; emailVerificationSent?: boolean }>;
  resetPassword: (email: string) => Promise<{ success: boolean; error?: string }>;
  signOut: () => Promise<void>;
  refreshUserProfile: () => Promise<void>;
  /** Switch between pregnancy and baby mode (saved on the profile, so it sticks across devices). */
  setCurrentMode: (mode: 'pregnancy' | 'baby') => Promise<void>;
  /** After an edit on the profile screen: show the new values everywhere straight away. */
  applyProfileChanges: (patch: Partial<UserProfile>) => void;
  /** Re-reads the account (email verified? a new email confirmed?) and updates the app. */
  refreshAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_TOKEN_KEY = 'auth_token';

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  // Separate flag so index.tsx doesn't redirect to onboarding
  // while the Firestore profile fetch is still in-flight after sign-in
  const [profileLoading, setProfileLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Configure Google Sign-In on mount
  useEffect(() => {
    configureGoogleSignIn();
  }, []);

  // Listen to Firebase auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        // User is signed in — start profile fetch before clearing auth loading
        setProfileLoading(true);
        const userData: User = {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName,
          photoURL: firebaseUser.photoURL,
          emailVerified: firebaseUser.emailVerified,
        };
        setUser(userData);
        setAnalyticsUserId(firebaseUser.uid);

        // Fetch user profile from Firestore, then clear profileLoading
        const stored = await fetchUserProfile(firebaseUser.uid);
        // A verified email change happens outside the app (the link in the email):
        // bring the profile's copy up to date.
        if (stored && firebaseUser.email && stored.email !== firebaseUser.email) {
          syncProfileEmail(firebaseUser.uid, firebaseUser.email).catch(() => undefined);
          setUserProfile((p) => (p ? { ...p, email: firebaseUser.email! } : p));
        }
        setProfileLoading(false);
        // The app can move on now (AuthGate waits for these two flags only).
        setLoading(false);

        // Store auth token — in the background, it isn't needed to show the journal.
        firebaseUser
          .getIdToken()
          .then((token) => setToken(AUTH_TOKEN_KEY, token))
          .catch((e) => logError(e, { screen: 'auth', action: 'storeToken' }));
        return;
      } else {
        // User is signed out
        setUser(null);
        setUserProfile(null);
        setProfileLoading(false);
        setAnalyticsUserId(null);
        await deleteToken(AUTH_TOKEN_KEY);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Fetch user profile from Firestore
  const fetchUserProfile = async (uid: string) => {
    try {
      const userDoc = await getDoc(doc(db, 'users', uid));
      if (userDoc.exists()) {
        const data = userDoc.data() as UserProfile;
        setUserProfile(data);
        return data;
      }
    } catch (err) {
      logError(err, { screen: 'auth', action: 'fetchUserProfile' });
    }
    return null;
  };

  // Create or update user profile in Firestore
  const createOrUpdateUserProfile = async (firebaseUser: FirebaseUser) => {
    try {
      const userRef = doc(db, 'users', firebaseUser.uid);
      const userDoc = await getDoc(userRef);

      const existing = userDoc.exists() ? (userDoc.data() as UserProfile) : null;
      const profileData: UserProfile = {
        email: firebaseUser.email || '',
        // A name or photo edited in the app wins over the sign-in provider's.
        name: existing?.name || firebaseUser.displayName || 'User',
        createdAt: existing ? existing.createdAt : Timestamp.now(),
        lastLogin: Timestamp.now(),
        currentMode: existing ? existing.currentMode ?? null : null,
      };

      // Firestore rejects `undefined` field values, so only include the
      // profile photo when there is one (email/password sign-in has no photoURL).
      // An existing photo, or one the person removed (null), is kept as it is.
      if (existing && existing.picture !== undefined) {
        // leave picture untouched
      } else if (firebaseUser.photoURL) {
        profileData.picture = firebaseUser.photoURL;
      }

      await setDoc(userRef, profileData, { merge: true });
      // Runs in the background after sign-in: keep a mode the user picked in the meantime.
      setUserProfile((prev) => ({ ...(existing ?? {}), ...profileData, currentMode: prev?.currentMode ?? profileData.currentMode }));
    } catch (err) {
      logError(err, { screen: 'auth', action: 'createOrUpdateUserProfile' });
    }
  };

  // Sign in with Google
  const signIn = async () => {
    try {
      setError(null);

      const result = await signInWithGoogle();

      if (result.success && result.user) {
        // Records name / photo / last login in the background: the auth listener has
        // already started loading the profile, so the journal opens without waiting.
        void createOrUpdateUserProfile(result.user);
        trackEvent('login', { method: 'google' });
        return { success: true };
      } else {
        setError(result.error || 'Sign in failed');
        return { success: false, error: result.error };
      }
    } catch (err: any) {
      const errorMessage = err.message || 'An error occurred during sign in';
      setError(errorMessage);
      logError(err, { screen: 'auth', action: 'signIn:google' });
      return { success: false, error: errorMessage };
    }
  };

  // Sign in with email/password
  const signInEmail = async (email: string, password: string) => {
    try {
      setError(null);
      const result = await signInWithEmail(email, password);
      if (result.success && result.user) {
        void createOrUpdateUserProfile(result.user); // background (see signIn)
        trackEvent('login', { method: 'email' });
        return { success: true };
      }
      setError(result.error || 'Sign in failed');
      return { success: false, error: result.error };
    } catch (err: any) {
      const errorMessage = err.message || 'An error occurred during sign in';
      setError(errorMessage);
      logError(err, { screen: 'auth', action: 'signIn:email' });
      return { success: false, error: errorMessage };
    }
  };

  // Sign up with email/password
  const signUpEmail = async (email: string, password: string) => {
    try {
      setError(null);
      const result = await signUpWithEmail(email, password);
      if (result.success && result.user) {
        void createOrUpdateUserProfile(result.user); // background (see signIn)
        trackEvent('sign_up', { method: 'email' });
        return { success: true, emailVerificationSent: true };
      }
      setError(result.error || 'Sign up failed');
      return { success: false, error: result.error };
    } catch (err: any) {
      const errorMessage = err.message || 'An error occurred during sign up';
      setError(errorMessage);
      logError(err, { screen: 'auth', action: 'signUp:email' });
      return { success: false, error: errorMessage };
    }
  };

  // Send password reset email
  const resetPassword = async (email: string) => {
    try {
      const result = await sendPasswordReset(email);
      return result.success
        ? { success: true }
        : { success: false, error: result.error };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to send reset email' };
    }
  };

  // Sign out
  const signOut = async () => {
    try {
      setLoading(true);
      // Reminders are scheduled on the device; don't keep firing them for a signed-out journal.
      // Loaded lazily: notificationService configures expo-notifications on import.
      await import('../services/notificationService')
        .then((n) => n.cancelAllNotifications())
        .catch(() => undefined);
      await signOutFromGoogle();
      trackEvent('logout');
      // The next person on this device starts with nothing shared (analytics, crash reports, AI).
      await import('../services/monitoring/privacy')
        .then((p) => p.resetPrivacyChoices())
        .catch(() => undefined);
      setUser(null);
      setUserProfile(null);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'An error occurred during sign out');
      logError(err, { screen: 'auth', action: 'signOut' });
    } finally {
      setLoading(false);
    }
  };

  // Refresh user profile
  const refreshUserProfile = async () => {
    if (user) {
      await fetchUserProfile(user.uid);
    }
  };

  const setCurrentMode = async (mode: 'pregnancy' | 'baby') => {
    if (!user) return;
    await updateDoc(doc(db, 'users', user.uid), { currentMode: mode });
    setUserProfile((p) => (p ? { ...p, currentMode: mode } : p));
  };

  // Memoized on state only: the action functions just call setters/services, and
  // `refreshUserProfile` reads `user`, which is in the deps. Without this every
  // render of AuthProvider re-rendered every screen.
  const applyProfileChanges = (patch: Partial<UserProfile>) => {
    setUserProfile((p) => (p ? { ...p, ...patch } : p));
    if (patch.name !== undefined || patch.picture !== undefined) {
      setUser((u) =>
        u
          ? {
              ...u,
              ...(patch.name !== undefined ? { displayName: patch.name } : {}),
              ...(patch.picture !== undefined ? { photoURL: patch.picture ?? null } : {}),
            }
          : u
      );
    }
  };

  const refreshAccount = async () => {
    const fresh = await reloadAccount();
    if (!fresh) return;
    setUser((u) => (u ? { ...u, email: fresh.email, emailVerified: fresh.emailVerified } : u));
    if (fresh.email) {
      setUserProfile((p) => {
        if (p && p.email !== fresh.email) syncProfileEmail(fresh.uid, fresh.email!).catch(() => undefined);
        return p ? { ...p, email: fresh.email! } : p;
      });
    }
  };

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      userProfile,
      loading,
      profileLoading,
      error,
      signIn,
      signInEmail,
      signUpEmail,
      resetPassword,
      signOut,
      refreshUserProfile,
      setCurrentMode,
      applyProfileChanges,
      refreshAccount,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, userProfile, loading, profileLoading, error]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// Custom hook to use auth context
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

/** The auth state when there is one (null outside an AuthProvider): for shared chrome like the tab bar. */
export const useOptionalAuth = () => useContext(AuthContext) ?? null;
