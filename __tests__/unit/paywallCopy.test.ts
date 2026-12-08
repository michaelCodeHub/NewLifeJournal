import { noPlansCopy } from '../../lib/paywallCopy';

/** QA F-08: the web paywall points to the apps and never shows developer text. */

it('web points to the apps, in dev and in production', () => {
  for (const dev of [true, false]) {
    const c = noPlansCopy('web', dev);
    expect(c.body).toBe('Subscriptions are available in the Bloom & Bump app for iPhone and Android.');
    expect(`${c.title} ${c.body}`).not.toMatch(/RevenueCat|MONETIZATION|configured/);
  }
});

it('native production builds ask to retry, without developer text', () => {
  for (const os of ['ios', 'android']) {
    const c = noPlansCopy(os, false);
    expect(c.body).toBe('Please check your connection and try again in a moment.');
    expect(c.body).not.toMatch(/RevenueCat|MONETIZATION/);
  }
});

it('native dev builds keep the setup hint', () => {
  expect(noPlansCopy('ios', true).body).toMatch(/MONETIZATION_PLAN\.md/);
});
