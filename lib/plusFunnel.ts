import { trackEvent } from '../services/monitoring/analytics';

/**
 * The Plus funnel's fixed ids (analytics spec v1): where the paywall was opened
 * from (`source`) and which package was chosen (`item`). Prices, currency and
 * revenue never go to analytics — RevenueCat is the source of truth for those.
 */

export const PAYWALL_SOURCES = [
  'charts',
  'birthplan',
  'export',
  'sharetimeline',
  'community',
  'ai_limit',
  'bottom_bar',
  'profile',
  'tools',
] as const;

export type PaywallSource = (typeof PAYWALL_SOURCES)[number];

/** A route param back to a known source (anything else is "unknown", never free text). */
export function paywallSource(raw: unknown): PaywallSource | 'unknown' {
  return typeof raw === 'string' && (PAYWALL_SOURCES as readonly string[]).includes(raw) ? (raw as PaywallSource) : 'unknown';
}

const PACKAGE_ITEM: Record<string, string> = {
  MONTHLY: 'monthly',
  ANNUAL: 'annual',
  SIX_MONTH: 'six_month',
  THREE_MONTH: 'three_month',
  TWO_MONTH: 'two_month',
  WEEKLY: 'weekly',
  LIFETIME: 'lifetime',
};

/** RevenueCat package → `item` ("monthly" | "annual" | …). */
export function packageItem(pkg: { packageType?: unknown } | null | undefined): string {
  return (typeof pkg?.packageType === 'string' && PACKAGE_ITEM[pkg.packageType]) || 'custom';
}

/** "See Plus" / upgrade tapped: record where from, then open the paywall with that source. */
export function openPaywall(router: { push: (href: any) => void }, source: PaywallSource): void {
  trackEvent('plus_cta_tapped', { source });
  router.push({ pathname: '/(pregnancy)/paywall', params: { source } });
}

/** A PremiumGate preview kind → its paywall source. */
export function sourceForPreview(kind: string | undefined): PaywallSource {
  if (kind === 'tabBar' || kind === 'tabBarBaby') return 'bottom_bar';
  return (PAYWALL_SOURCES as readonly string[]).includes(kind ?? '') ? (kind as PaywallSource) : 'tools';
}
