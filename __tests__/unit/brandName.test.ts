/**
 * The app is called Zamevi. The old name ("Bloom & Bump") must not come back in
 * anything a user can see: app code and copy, the server's AI prompt, app
 * config and the legal site. Docs and the client's PRD are not checked.
 */
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(__dirname, '../..');
const DIRS = ['app', 'components', 'constants', 'context', 'hooks', 'lib', 'services', 'utils', 'functions/src', 'legal-site'];
const FILES = ['app.json', 'app.config.js'];
const EXT = /\.(tsx?|jsx?|json|html)$/;
// "BloomAndBump" alone is the artwork folder's path, not shown to users.
const OLD_NAME = /bloom\s*(&|&amp;)\s*bump|bloom\s+and\s+bump/i;

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (EXT.test(entry.name)) out.push(full);
  }
  return out;
}

describe('brand name', () => {
  it('never shows the old name "Bloom & Bump" to users', () => {
    const files = [...DIRS.flatMap((d) => walk(path.join(ROOT, d))), ...FILES.map((f) => path.join(ROOT, f))];
    expect(files.length).toBeGreaterThan(50);
    const hits = files.flatMap((file) =>
      fs
        .readFileSync(file, 'utf8')
        .split('\n')
        .map((line, i) => (OLD_NAME.test(line) ? `${path.relative(ROOT, file)}:${i + 1}` : null))
        .filter((hit): hit is string => hit !== null),
    );
    expect(hits).toEqual([]);
  });

  it('names the app Zamevi in its config', () => {
    const config = fs.readFileSync(path.join(ROOT, 'app.config.js'), 'utf8');
    expect(config).toContain("name: 'Zamevi'");
  });
});
