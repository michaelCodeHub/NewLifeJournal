/**
 * QA 2026-12-13: deleteAccount must be safe to fail. A failing lookup (e.g. a
 * missing collection-group index) deletes nothing, and a retry finishes a
 * partial run without decrementing counters twice.
 */
type Doc = { path: string; userId: string; commentsCount?: number; likesCount?: number };
const mockState = {
  docs: new Map<string, Doc>(),
  log: [] as string[],
  failQuery: null as string | null,
  failDelete: new Set<string>(),
  authDeleted: [] as string[],
};

const mockRef = (path: string): any => {
  const parts = path.split('/');
  return {
    path,
    parent: { parent: parts.length >= 4 ? mockRef(parts.slice(0, -2).join('/')) : null },
  };
};
const mockSnap = (docs: Doc[]) => ({ docs: docs.map((d) => ({ ref: mockRef(d.path) })) });
const mockQuery = (name: string, match: (d: Doc) => boolean) => ({
  where: (_f: string, _op: string, uid: string) => ({
    get: async () => {
      if (mockState.failQuery === name) throw new Error('FAILED_PRECONDITION: index');
      return mockSnap([...mockState.docs.values()].filter((d) => match(d) && d.userId === uid));
    },
  }),
});
const mockKind = (d: Doc) => d.path.split('/').slice(-2)[0];

jest.mock('../../functions/src/admin', () => {
  const removeTree = (prefix: string) => {
    for (const k of [...mockState.docs.keys()]) if (k === prefix || k.startsWith(prefix + '/')) mockState.docs.delete(k);
    mockState.log.push(`recursiveDelete ${prefix}`);
  };
  const db = {
    collection: (name: string) => ({
      ...mockQuery(name, (d) => d.path.split('/').length === 2 && d.path.startsWith(name + '/')),
      doc: (id: string) => mockRef(`${name}/${id}`),
    }),
    collectionGroup: (name: string) => mockQuery(name, (d) => mockKind(d) === name && d.path.split('/').length > 2),
    recursiveDelete: async (r: { path: string }) => removeTree(r.path),
    bulkWriter: () => {
      const pending: Promise<unknown>[] = [];
      return {
        delete: (r: { path: string }) => {
          const p = Promise.resolve().then(() => {
            if (mockState.failDelete.has(r.path)) throw new Error('UNAVAILABLE');
            mockState.docs.delete(r.path);
            mockState.log.push(`delete ${r.path}`);
          });
          pending.push(p.catch(() => undefined));
          return p;
        },
        update: (r: { path: string }, data: Record<string, { inc: number }>) => {
          const p = Promise.resolve().then(() => {
            const d = mockState.docs.get(r.path);
            if (!d) throw new Error('NOT_FOUND');
            for (const [k, v] of Object.entries(data)) (d as any)[k] = ((d as any)[k] ?? 0) + v.inc;
          });
          pending.push(p.catch(() => undefined));
          return p;
        },
        close: async () => {
          await Promise.all(pending);
          await Promise.all(pending);
        },
      };
    },
  };
  const admin = {
    firestore: { FieldValue: { increment: (n: number) => ({ inc: n }) } },
    storage: () => ({ bucket: () => ({ deleteFiles: async () => undefined }) }),
    auth: () => ({ deleteUser: async (uid: string) => void mockState.authDeleted.push(uid) }),
  };
  return { db, admin };
});

// Required after the mock helpers exist (an import would be hoisted above them).
// eslint-disable-next-line @typescript-eslint/no-var-requires
// Typed locally: a type import would make the root tsc check functions/ (no functions/node_modules in CI).
const { deleteUserData } = require('../../functions/src/deleteUserData') as { deleteUserData: (uid: string) => Promise<void> };

const seed = () => {
  mockState.docs.clear();
  mockState.log = [];
  mockState.failQuery = null;
  mockState.failDelete.clear();
  mockState.authDeleted = [];
  const add = (d: Doc) => mockState.docs.set(d.path, d);
  add({ path: 'communityPosts/mine', userId: 'me', commentsCount: 1, likesCount: 0 });
  add({ path: 'communityPosts/mine/comments/c0', userId: 'me' });
  add({ path: 'communityPosts/theirs', userId: 'them', commentsCount: 3, likesCount: 2 });
  add({ path: 'communityPosts/theirs/comments/c1', userId: 'me' });
  add({ path: 'communityPosts/theirs/comments/c2', userId: 'them' });
  add({ path: 'communityPosts/theirs/likes/me', userId: 'me' });
  add({ path: 'users/me', userId: 'me' });
};
beforeEach(seed);

it('removes everything, keeps other people’s counters right, deletes Auth last', async () => {
  await deleteUserData('me');
  const left = [...mockState.docs.keys()].sort();
  expect(left).toEqual(['communityPosts/theirs', 'communityPosts/theirs/comments/c2']);
  expect(mockState.docs.get('communityPosts/theirs')).toMatchObject({ commentsCount: 2, likesCount: 1 });
  expect(mockState.authDeleted).toEqual(['me']);
});

it.each(['communityPosts', 'comments', 'likes'])('a failing %s lookup deletes nothing', async (name) => {
  mockState.failQuery = name;
  await expect(deleteUserData('me')).rejects.toThrow(/index/);
  expect(mockState.log).toEqual([]);
  expect(mockState.docs.size).toBe(7);
  expect(mockState.authDeleted).toEqual([]);
});

it('a failed delete stops before the account goes; a retry finishes without double counts', async () => {
  mockState.failDelete.add('communityPosts/theirs/likes/me');
  await expect(deleteUserData('me')).rejects.toThrow(/try again/);
  expect(mockState.authDeleted).toEqual([]);
  expect(mockState.docs.has('users/me')).toBe(true);
  expect(mockState.docs.get('communityPosts/theirs')).toMatchObject({ commentsCount: 2, likesCount: 2 });

  mockState.failDelete.clear();
  await deleteUserData('me');
  expect(mockState.docs.get('communityPosts/theirs')).toMatchObject({ commentsCount: 2, likesCount: 1 });
  expect(mockState.docs.has('users/me')).toBe(false);
  expect(mockState.authDeleted).toEqual(['me']);
});
