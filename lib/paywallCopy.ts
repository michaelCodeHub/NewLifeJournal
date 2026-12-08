/**
 * What the paywall says when no plans can be shown (QA F-08).
 * - Web never sells subscriptions: point to the apps. Never developer text.
 * - iOS / Android: a store problem the person can retry. The setup hint only
 *   shows in a native dev build.
 */
export function noPlansCopy(os: string, isDev: boolean): { title: string; body: string; icon: 'download-outline' | 'cloud-offline-outline' } {
  if (os === 'web') {
    return {
      title: 'Subscribe in the app',
      body: 'Subscriptions are available in the Bloom & Bump app for iPhone and Android.',
      icon: 'download-outline',
    };
  }
  return {
    title: 'Plans aren’t available yet',
    body: isDev
      ? 'RevenueCat/store products haven’t been configured for this build. See MONETIZATION_PLAN.md for setup steps.'
      : 'Please check your connection and try again in a moment.',
    icon: 'cloud-offline-outline',
  };
}
