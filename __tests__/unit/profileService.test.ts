/**
 * Editing your profile: names, the email change (verified before it applies)
 * and which accounts can change their email here.
 */
const mockReauth = jest.fn();
const mockVerifyBeforeUpdate = jest.fn();
const mockUpdateProfile = jest.fn(async () => {});
jest.mock('firebase/auth', () => ({
  EmailAuthProvider: { credential: (email: string, password: string) => ({ email, password }) },
  reauthenticateWithCredential: (...a: unknown[]) => mockReauth(...a),
  verifyBeforeUpdateEmail: (...a: unknown[]) => mockVerifyBeforeUpdate(...a),
  sendEmailVerification: jest.fn(async () => {}),
  updateProfile: (...a: unknown[]) => mockUpdateProfile(...(a as [])),
}));
jest.mock('firebase/storage', () => ({
  ref: jest.fn(),
  uploadBytes: jest.fn(),
  getDownloadURL: jest.fn(),
  listAll: jest.fn(async () => ({ items: [] })),
  deleteObject: jest.fn(),
}));
const mockCurrentUser: { current: any } = { current: null };
jest.mock('../../config/firebase', () => ({
  db: {},
  storage: {},
  get auth() {
    return { currentUser: mockCurrentUser.current };
  },
}));

import { updateDoc } from 'firebase/firestore';
import {
  emailProvider,
  fullName,
  requestEmailChange,
  saveNames,
  splitName,
  validateNames,
} from '../../services/firebase/profileService';

beforeEach(() => {
  jest.clearAllMocks();
  mockCurrentUser.current = { email: 'old@example.com', providerData: [{ providerId: 'password' }] };
});

describe('names', () => {
  it('splits a stored full name into first and last', () => {
    expect(splitName('Ann Marie Smith')).toEqual({ firstName: 'Ann', lastName: 'Marie Smith' });
    expect(splitName('Ann')).toEqual({ firstName: 'Ann', lastName: '' });
    expect(splitName('User')).toEqual({ firstName: '', lastName: '' }); // the old placeholder
    expect(splitName(undefined)).toEqual({ firstName: '', lastName: '' });
  });

  it('joins and trims a full name', () => {
    expect(fullName('  Ann ', ' Smith ')).toBe('Ann Smith');
    expect(fullName('Ann', '')).toBe('Ann');
  });

  it('needs a first name; the last name is optional; both have a length limit', () => {
    expect(validateNames('', 'Smith').firstName).toBeDefined();
    expect(validateNames('Ann', '')).toEqual({});
    expect(validateNames('A'.repeat(51), '').firstName).toBeDefined();
    expect(validateNames('Ann', 'B'.repeat(51)).lastName).toBeDefined();
  });

  it('saves first, last and full name on the profile and the account', async () => {
    (updateDoc as jest.Mock).mockResolvedValueOnce(undefined);
    const name = await saveNames('u1', ' Ann ', ' Smith ');
    expect(name).toBe('Ann Smith');
    expect((updateDoc as jest.Mock).mock.calls[0][1]).toEqual({ firstName: 'Ann', lastName: 'Smith', name: 'Ann Smith' });
    expect(mockUpdateProfile).toHaveBeenCalledWith(mockCurrentUser.current, { displayName: 'Ann Smith' });
  });
});

describe('email', () => {
  it('only email/password accounts change their email here (Google manages its own)', () => {
    expect(emailProvider({ providerData: [{ providerId: 'password' }] } as never)).toBe('password');
    expect(emailProvider({ providerData: [{ providerId: 'google.com' }] } as never)).toBe('google');
    expect(emailProvider(null)).toBe('other');
  });

  it('checks the current password, then sends a verification link to the new address', async () => {
    mockReauth.mockResolvedValueOnce(undefined);
    mockVerifyBeforeUpdate.mockResolvedValueOnce(undefined);
    await expect(requestEmailChange(' new@example.com ', 'secret')).resolves.toEqual({ ok: true });
    expect(mockReauth).toHaveBeenCalledWith(mockCurrentUser.current, { email: 'old@example.com', password: 'secret' });
    // The email isn't changed directly: Firebase changes it only once the link is opened.
    expect(mockVerifyBeforeUpdate).toHaveBeenCalledWith(mockCurrentUser.current, 'new@example.com');
  });

  it('says why when it fails', async () => {
    mockReauth.mockRejectedValueOnce({ code: 'auth/invalid-credential' });
    await expect(requestEmailChange('new@example.com', 'nope')).resolves.toEqual({ ok: false, error: 'wrong-password' });

    mockReauth.mockResolvedValueOnce(undefined);
    mockVerifyBeforeUpdate.mockRejectedValueOnce({ code: 'auth/email-already-in-use' });
    await expect(requestEmailChange('taken@example.com', 'secret')).resolves.toEqual({ ok: false, error: 'email-in-use' });

    await expect(requestEmailChange('OLD@example.com', 'secret')).resolves.toEqual({ ok: false, error: 'same-email' });
    expect(mockVerifyBeforeUpdate).toHaveBeenCalledTimes(1);
  });
});
