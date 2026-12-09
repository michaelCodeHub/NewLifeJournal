import { buildSignInProfile } from '../../lib/signInProfile';

const now = { seconds: 2, nanoseconds: 0 } as any;
const earlier = { seconds: 1, nanoseconds: 0 } as any;
const user = { email: 'a@example.test', displayName: 'Ann', photoURL: null };

const noUndefined = (o: object) => Object.values(o).every((v) => v !== undefined);

describe('buildSignInProfile', () => {
  it('a new user gets createdAt = now', () => {
    const p = buildSignInProfile(null, user, now);
    expect(p.createdAt).toBe(now);
    expect(p.currentMode).toBeNull();
    expect(noUndefined(p)).toBe(true);
  });

  it('a doc that exists without createdAt gets now, never undefined (F-21)', () => {
    const p = buildSignInProfile({ subscription: { plan: 'plus' } } as any, user, now);
    expect(p.createdAt).toBe(now);
    expect(noUndefined(p)).toBe(true);
  });

  it('keeps an existing createdAt, name, mode and photo', () => {
    const p = buildSignInProfile(
      { createdAt: earlier, name: 'Edited', currentMode: 'baby', picture: null } as any,
      { ...user, photoURL: 'https://x.test/p.png' },
      now
    );
    expect(p).toMatchObject({ createdAt: earlier, name: 'Edited', currentMode: 'baby', lastLogin: now });
    expect('picture' in p).toBe(false);
  });

  it('adds the provider photo only when none is stored', () => {
    expect(buildSignInProfile(null, { ...user, photoURL: 'https://x.test/p.png' }, now).picture).toBe('https://x.test/p.png');
  });
});
