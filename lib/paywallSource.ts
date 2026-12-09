import { routePattern } from '../utils/screenName';

/**
 * Where a paywall visit came from, as a bounded analytics value
 * (docs/specs/ANALYTICS_EVENTS_V1.md: paywall_viewed / plus_cta_tapped `source`).
 * Anything unknown becomes 'other', so a route or param can never leak an id.
 */
export const PAYWALL_SOURCES = [
  'charts',
  'birthplan',
  'export',
  'sharetimeline',
  'community',
  'ai_limit',
  'chat',
  'bottom_bar',
  'profile',
  'tools',
] as const;
export type PaywallSource = (typeof PAYWALL_SOURCES)[number] | 'other';

/** Route names that map onto a differently-named source. */
const ROUTE_ALIASES: Record<string, PaywallSource> = { comments: 'community', bottombar: 'bottom_bar' };

export function paywallSource(raw: unknown): PaywallSource {
  if (typeof raw !== 'string') return 'other';
  if (ROUTE_ALIASES[raw]) return ROUTE_ALIASES[raw];
  return (PAYWALL_SOURCES as readonly string[]).includes(raw) ? (raw as PaywallSource) : 'other';
}

/** The source for a gate shown on the current route: its first real segment. */
export function paywallSourceFromSegments(segments: readonly string[]): PaywallSource {
  return paywallSource(routePattern(segments).split('/').filter(Boolean)[0]);
}

/** RevenueCat package type → the analytics `item` ('monthly' | 'annual' | …). */
export function purchaseItem(packageType: unknown): string {
  return typeof packageType === 'string' && /^[A-Z_]+$/.test(packageType) ? packageType.toLowerCase() : 'unknown';
}

/** RevenueCat error → a bounded code for analytics, never the message. */
export function purchaseErrorCode(err: unknown): string {
  const code = (err as { code?: unknown } | null)?.code;
  if (typeof code === 'number') return String(code);
  return typeof code === 'string' && /^[A-Za-z0-9_/-]{1,40}$/.test(code) ? code : 'unknown';
}
