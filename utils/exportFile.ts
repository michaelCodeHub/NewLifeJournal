import { File, Paths } from 'expo-file-system';

/**
 * Gives the PDF expo-print wrote (a random UUID name) a readable name before it's
 * shared, so a provider receives "Bloom & Bump report - <date>.pdf" (QA F-09). It's
 * moved into the cache folder, replacing an earlier report of the same name.
 * Returns the new URI, or the original one if anything fails: renaming must never
 * stop the person from sharing their report.
 */
export async function withReadableName(uri: string, fileName: string): Promise<string> {
  try {
    const source = new File(uri);
    const target = new File(Paths.cache, fileName);
    if (target.uri === source.uri) return uri;
    if (target.exists) target.delete();
    await source.move(target);
    return source.uri;
  } catch {
    return uri;
  }
}
