/** QA F-09: the shared PDF gets a readable name; a failed rename never blocks sharing. */
import { withReadableName } from '../../utils/exportFile';

const mockFs: { existing: Set<string>; moves: [string, string][]; failMove: boolean } = {
  existing: new Set(),
  moves: [],
  failMove: false,
};

jest.mock('expo-file-system', () => {
  class File {
    uri: string;
    constructor(...parts: any[]) {
      this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
    }
    get exists() {
      return mockFs.existing.has(this.uri);
    }
    delete() {
      mockFs.existing.delete(this.uri);
    }
    async move(target: File) {
      if (mockFs.failMove) throw new Error('disk full');
      if (mockFs.existing.has(target.uri)) throw new Error('exists');
      mockFs.moves.push([this.uri, target.uri]);
      mockFs.existing.delete(this.uri);
      mockFs.existing.add(target.uri);
      this.uri = target.uri;
    }
  }
  return { File, Paths: { cache: { uri: 'file:///cache' } } };
});

const PRINTED = 'file:///cache/Print/92A92001-1234.pdf';
const NAME = 'Bloom & Bump report - 2026-12-07.pdf';

beforeEach(() => {
  mockFs.existing = new Set([PRINTED]);
  mockFs.moves = [];
  mockFs.failMove = false;
});

it('moves the printed PDF to the readable name in the cache and returns its URI', async () => {
  await expect(withReadableName(PRINTED, NAME)).resolves.toBe(`file:///cache/${NAME}`);
  expect(mockFs.moves).toEqual([[PRINTED, `file:///cache/${NAME}`]]);
});

it("replaces an earlier report with the same name (exporting twice the same day)", async () => {
  mockFs.existing.add(`file:///cache/${NAME}`);
  await expect(withReadableName(PRINTED, NAME)).resolves.toBe(`file:///cache/${NAME}`);
});

it('falls back to the original file if the move fails', async () => {
  mockFs.failMove = true;
  await expect(withReadableName(PRINTED, NAME)).resolves.toBe(PRINTED);
});
