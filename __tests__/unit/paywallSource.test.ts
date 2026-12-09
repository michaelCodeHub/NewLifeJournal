import { paywallSource, paywallSourceFromSegments, purchaseErrorCode, purchaseItem } from '../../lib/paywallSource';

describe('paywall analytics values', () => {
  it('keeps known sources and maps anything else to other', () => {
    expect(paywallSource('charts')).toBe('charts');
    expect(paywallSource('ai_limit')).toBe('ai_limit');
    expect(paywallSource('post-abc123')).toBe('other');
    expect(paywallSource(undefined)).toBe('other');
  });

  it('takes a gate source from the route, never an id', () => {
    expect(paywallSourceFromSegments(['(pregnancy)', 'birthplan'])).toBe('birthplan');
    expect(paywallSourceFromSegments(['(pregnancy)', 'comments', '[postId]'])).toBe('community');
    expect(paywallSourceFromSegments(['(pregnancy)', 'bottombar'])).toBe('bottom_bar');
  });

  it('turns a package type into an item', () => {
    expect(purchaseItem('ANNUAL')).toBe('annual');
    expect(purchaseItem('MONTHLY')).toBe('monthly');
    expect(purchaseItem(undefined)).toBe('unknown');
  });

  it('sends an error code, never the message', () => {
    expect(purchaseErrorCode({ code: 3, message: 'Card declined for jane@example.com' })).toBe('3');
    expect(purchaseErrorCode({ code: 'NETWORK_ERROR' })).toBe('NETWORK_ERROR');
    expect(purchaseErrorCode({ code: 'has spaces and a message' })).toBe('unknown');
    expect(purchaseErrorCode(new Error('boom'))).toBe('unknown');
  });
});
