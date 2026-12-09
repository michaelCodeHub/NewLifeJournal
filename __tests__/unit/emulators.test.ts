/**
 * QA F-18: in emulator mode every Firebase service, Storage included, goes to the
 * local emulators (an upload must never reach the production bucket), and each
 * port can be overridden.
 */
import { EMULATOR_DEFAULT_PORTS, emulatorPorts } from '../../config/emulators';

jest.unmock('../../config/firebase');

const mockConnect = { auth: jest.fn(), firestore: jest.fn(), storage: jest.fn(), functions: jest.fn() };
jest.mock('firebase/app', () => ({ initializeApp: jest.fn(() => ({})), getApps: jest.fn(() => []), getApp: jest.fn() }));
jest.mock('firebase/auth', () => ({
  getAuth: jest.fn(() => ({})),
  initializeAuth: jest.fn(() => ({ kind: 'auth' })),
  connectAuthEmulator: (...a: unknown[]) => mockConnect.auth(...a),
}));
jest.mock('@firebase/auth', () => ({ getReactNativePersistence: jest.fn(() => ({})) }));
jest.mock('firebase/firestore', () => ({
  initializeFirestore: jest.fn(() => ({ kind: 'db' })),
  connectFirestoreEmulator: (...a: unknown[]) => mockConnect.firestore(...a),
  memoryLocalCache: jest.fn(() => ({})),
  persistentLocalCache: jest.fn(() => ({})),
  persistentMultipleTabManager: jest.fn(() => ({})),
}));
jest.mock('firebase/storage', () => ({
  getStorage: jest.fn(() => ({ kind: 'storage' })),
  connectStorageEmulator: (...a: unknown[]) => mockConnect.storage(...a),
}));
jest.mock('firebase/functions', () => ({
  getFunctions: jest.fn(() => ({ kind: 'functions' })),
  connectFunctionsEmulator: (...a: unknown[]) => mockConnect.functions(...a),
}));

const KEYS = [
  'EXPO_PUBLIC_USE_EMULATOR',
  'EXPO_PUBLIC_EMULATOR_AUTH_PORT',
  'EXPO_PUBLIC_EMULATOR_FIRESTORE_PORT',
  'EXPO_PUBLIC_EMULATOR_STORAGE_PORT',
  'EXPO_PUBLIC_EMULATOR_FUNCTIONS_PORT',
];
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));

function load(env: Record<string, string>) {
  Object.values(mockConnect).forEach((m) => m.mockClear());
  for (const k of KEYS) delete process.env[k];
  Object.assign(process.env, env);
  jest.isolateModules(() => require('../../config/firebase'));
}

beforeAll(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'log').mockImplementation(() => {});
});
afterAll(() => {
  for (const k of KEYS) (saved[k] === undefined ? delete process.env[k] : (process.env[k] = saved[k]));
  jest.restoreAllMocks();
});

describe('emulatorPorts', () => {
  it('defaults to firebase.json', () => {
    expect(emulatorPorts({})).toEqual({ auth: 9099, firestore: 8080, storage: 9199, functions: 5001 });
    expect(EMULATOR_DEFAULT_PORTS.storage).toBe(9199);
  });

  it('takes valid overrides and ignores junk', () => {
    expect(emulatorPorts({ auth: '9299', storage: '9399', firestore: 'abc', functions: '70000' })).toEqual({
      auth: 9299,
      firestore: 8080,
      storage: 9399,
      functions: 5001,
    });
    expect(emulatorPorts({ auth: '', firestore: '0', storage: '12.5' })).toEqual(EMULATOR_DEFAULT_PORTS);
  });
});

describe('config/firebase in emulator mode', () => {
  it('routes Auth, Firestore, Storage and Functions to the default ports', () => {
    load({ EXPO_PUBLIC_USE_EMULATOR: '1' });
    expect(mockConnect.auth).toHaveBeenCalledWith({ kind: 'auth' }, 'http://localhost:9099', { disableWarnings: true });
    expect(mockConnect.firestore).toHaveBeenCalledWith({ kind: 'db' }, 'localhost', 8080);
    expect(mockConnect.storage).toHaveBeenCalledWith({ kind: 'storage' }, 'localhost', 9199);
    expect(mockConnect.functions).toHaveBeenCalledWith({ kind: 'functions' }, 'localhost', 5001);
  });

  it('uses the port overrides', () => {
    load({
      EXPO_PUBLIC_USE_EMULATOR: '1',
      EXPO_PUBLIC_EMULATOR_AUTH_PORT: '9299',
      EXPO_PUBLIC_EMULATOR_FIRESTORE_PORT: '8280',
      EXPO_PUBLIC_EMULATOR_STORAGE_PORT: '9399',
      EXPO_PUBLIC_EMULATOR_FUNCTIONS_PORT: '5101',
    });
    expect(mockConnect.auth.mock.calls[0][1]).toBe('http://localhost:9299');
    expect(mockConnect.firestore.mock.calls[0][2]).toBe(8280);
    expect(mockConnect.storage.mock.calls[0][2]).toBe(9399);
    expect(mockConnect.functions.mock.calls[0][2]).toBe(5101);
  });

  it('connects nothing without EXPO_PUBLIC_USE_EMULATOR=1', () => {
    load({});
    Object.values(mockConnect).forEach((m) => expect(m).not.toHaveBeenCalled());
  });
});
