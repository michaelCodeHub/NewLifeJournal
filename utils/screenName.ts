/**
 * The screen name sent with analytics `screen_view`: the route's file pattern
 * (e.g. `/comments/[postId]`), never the real path, which carries ids such as a
 * post id. Route groups like `(pregnancy)` are dropped; `index` means the
 * folder itself.
 */
export function routePattern(segments: readonly string[]): string {
  const parts = segments.filter((s) => s && !/^\(.*\)$/.test(s) && s !== 'index');
  return `/${parts.join('/')}`;
}
