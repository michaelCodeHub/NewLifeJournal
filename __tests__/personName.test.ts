import { firstNameOf, personName } from '../lib/personName';

describe('personName', () => {
  it('prefers the profile name', () => {
    expect(personName({ profileName: 'Ann Smith', motherName: 'Asha', displayName: 'G' })).toBe('Ann Smith');
  });

  it('never shows the "User" placeholder: falls back to the onboarding name', () => {
    expect(personName({ profileName: 'User', motherName: 'Asha', displayName: null })).toBe('Asha');
  });

  it('then the sign-in display name, then nothing', () => {
    expect(personName({ profileName: 'User', motherName: '', displayName: 'Maya K' })).toBe('Maya K');
    expect(personName({ profileName: 'User' })).toBe('');
    expect(personName({})).toBe('');
  });

  it('ignores blank names', () => {
    expect(personName({ profileName: '  ', motherName: 'Asha' })).toBe('Asha');
  });

  it('first name is the first word', () => {
    expect(firstNameOf('Ann  Smith')).toBe('Ann');
    expect(firstNameOf('')).toBe('');
  });
});
