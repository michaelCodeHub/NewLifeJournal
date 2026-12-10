import { initializeApp, getApps, getApp } from 'firebase/app';
import { Auth, getAuth, initializeAuth, connectAuthEmulator } from 'firebase/auth';
import {
  initializeFirestore,
  connectFirestoreEmulator,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { Platform } from 'react-native';
import { getStorage, connectStorageEmulator } from 'firebase/storage';
import { getFunctions, connectFunctionsEmulator } from 'firebase/functions';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { emulatorPorts } from './emulators';
import { setUpAppCheck } from './appCheck';

// Firebase configuration from environment variables
const firebaseConfig = {
  apiKey: Constants.expoConfig?.extra?.firebaseApiKey || process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: Constants.expoConfig?.extra?.firebaseAuthDomain || process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: Constants.expoConfig?.extra?.firebaseProjectId || process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: Constants.expoConfig?.extra?.firebaseStorageBucket || process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: Constants.expoConfig?.extra?.firebaseMessagingSenderId || process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: Constants.expoConfig?.extra?.firebaseAppId || process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  // eslint-disable-next-line no-console
  console.warn('[firebase] EXPO_PUBLIC_FIREBASE_* env vars are missing — see docs/ENVIRONMENT.md');
}

// Initialize Firebase app (only once)
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// App Check before any service, so callables (aiChat) carry a token. See config/appCheck.ts.
setUpAppCheck(app);

// Initialize Auth with React Native AsyncStorage persistence
// getReactNativePersistence is resolved from @firebase/auth's RN bundle at runtime
// We import it via a dynamic require to avoid the broken TS type declaration path
let auth: Auth;
try {
  // Metro resolves `@firebase/auth` to its React Native build via the package's
  // "react-native" export condition, which exposes getReactNativePersistence.
  // (It is absent from the web type defs, hence the typed require.) The old
  // `@firebase/auth/react-native` subpath does not exist in firebase v12's
  // exports map, so requiring it threw and silently fell back to in-memory
  // persistence — logging users out between sessions.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { getReactNativePersistence } = require('@firebase/auth') as {
    getReactNativePersistence?: (storage: typeof AsyncStorage) => any;
  };
  if (!getReactNativePersistence) {
    throw new Error('getReactNativePersistence unavailable');
  }
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch {
  // Auth already initialized (e.g. hot reload) — just get the existing instance
  auth = getAuth(app);
}

// Firestore cache.
//  - Web: persistent IndexedDB cache, so the journal opens offline and survives reloads.
//  - iOS/Android: the Firebase JS SDK has no on-disk cache in React Native (no IndexedDB),
//    so data is cached in memory for the session and pending writes sync when the
//    connection returns. Survive-a-restart offline on native needs the native SDK
//    (@react-native-firebase/firestore) — tracked for v1.1.
//
// Transport (iOS/Android): force long-polling. By default the SDK keeps each
// WebChannel response open as a stream; React Native's networking buffers those
// streams, so snapshots/reads could sit undelivered until some other event woke
// the JS thread — screens spinning until you tapped or pressed back. Long-polling
// closes each response as soon as data arrives. Web keeps the default transport.
const db = initializeFirestore(
  app,
  Platform.OS === 'web'
    ? { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }
    : { localCache: memoryLocalCache(), experimentalForceLongPolling: true }
);

// Initialize Storage
const storage = getStorage(app);

// Cloud Functions — used for anything that needs a secret (AI provider keys,
// RevenueCat server key) that must never live in the client bundle. See
// functions/src/index.ts.
const functionsInstance = getFunctions(app);

// Dev-only: route Auth, Firestore, Storage and Functions to local emulators when
// EXPO_PUBLIC_USE_EMULATOR=1, so testing never touches production data or the
// production bucket (QA F-18). Ports default to firebase.json; see config/emulators.ts.
if (process.env.EXPO_PUBLIC_USE_EMULATOR === '1') {
  // Each env var is read by its full name: Expo only inlines EXPO_PUBLIC_* written out.
  const ports = emulatorPorts({
    auth: process.env.EXPO_PUBLIC_EMULATOR_AUTH_PORT,
    firestore: process.env.EXPO_PUBLIC_EMULATOR_FIRESTORE_PORT,
    storage: process.env.EXPO_PUBLIC_EMULATOR_STORAGE_PORT,
    functions: process.env.EXPO_PUBLIC_EMULATOR_FUNCTIONS_PORT,
  });
  // Web: same host the page came from. Phone (Expo Go / dev build): the computer
  // running Metro, taken from the dev server address (e.g. 192.168.1.8:8081).
  const host =
    Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : Constants.expoConfig?.hostUri?.split(':')[0] || 'localhost';
  try {
    connectAuthEmulator(auth, `http://${host}:${ports.auth}`, { disableWarnings: true });
    connectFirestoreEmulator(db, host, ports.firestore);
    connectStorageEmulator(storage, host, ports.storage);
    connectFunctionsEmulator(functionsInstance, host, ports.functions);
    // eslint-disable-next-line no-console
    console.log('🔧 Firebase emulators connected at', host);
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn('Emulator connection skipped:', e);
  }
}

export { auth, db, app, storage, functionsInstance as functions };
