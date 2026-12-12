/**
 * The screen name for analytics and crash breadcrumbs: the route *pattern*
 * ("/comments/[postId]"), never the real path ("/comments/abc123"), so no post,
 * baby or other id ever leaves the device. Route groups like "(pregnancy)" and
 * "(tabs)" aren't part of the address, so they're dropped.
 *
 * `segments` is expo-router's useSegments(): it keeps dynamic segments as
 * "[postId]" rather than their values.
 */
export function routePattern(segments: readonly string[]): string {
  const parts = segments.filter((s) => s && !(s.startsWith('(') && s.endsWith(')')));
  return '/' + parts.join('/');
}
