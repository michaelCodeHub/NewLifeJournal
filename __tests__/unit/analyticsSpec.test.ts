/**
 * Analytics spec v1 (PM, 2026-12-08): the allowlist, error codes, screen names,
 * the Plus funnel ids and consent for traces. QA acceptance items 3 and 4.
 */
import { ALLOWED_PARAMS, cleanParams, errorCode, planOf } from '../../services/monitoring/analytics';
import { routePattern } from '../../lib/routePattern';
import { packageItem, paywallSource, sourceForPreview } from '../../lib/plusFunnel';

describe('params allowlist', () => {
  it('lets the four new bounded params through', () => {
    expect(cleanParams({ mode: 'baby', plan: 'plus', item: 'annual', error_code: 'resource-exhausted' })).toEqual({
      mode: 'baby',
      plan: 'plus',
      item: 'annual',
      error_code: 'resource-exhausted',
    });
  });

  it('keeps the original keys', () => {
    for (const k of ['method', 'success', 'response_time_ms', 'screen', 'action', 'fatal', 'source']) {
      expect(ALLOWED_PARAMS.has(k)).toBe(true);
    }
  });

  it('drops unknown keys and anything that could describe health, ids or free text', () => {
    expect(
      cleanParams({
        mode: 'pregnancy',
        week: 24,
        week_bucket: '20-24',
        trimester: 2,
        symptom: 'nausea',
        severity: 3,
        kicks: 10,
        due_date: '2027-03-01',
        user_id: 'u1',
        post_id: 'p1',
        query: 'bleeding',
        message: 'Missing or insufficient permissions',
        price: 4.99,
        currency: 'GBP',
      })
    ).toEqual({ mode: 'pregnancy' });
  });

  it('drops undefined values', () => {
    expect(cleanParams({ mode: undefined, success: true })).toEqual({ success: true });
  });

  it('plan is "free" or "plus"', () => {
    expect(planOf(true)).toBe('plus');
    expect(planOf(false)).toBe('free');
  });
});

describe('error_code', () => {
  it('takes the code, never the message', () => {
    expect(errorCode({ code: 'functions/resource-exhausted', message: "You've used all 15 free AI messages" })).toBe('resource-exhausted');
    expect(errorCode({ code: 'auth/wrong-password', message: 'Firebase: Error (auth/wrong-password).' })).toBe('auth/wrong-password');
    expect(errorCode({ code: 'PURCHASE_NOT_ALLOWED_ERROR' })).toBe('purchase_not_allowed_error');
  });

  it('finds an auth code inside a Firebase message string', () => {
    expect(errorCode('Firebase: Error (auth/invalid-credential).')).toBe('auth/invalid-credential');
  });

  it('is "unknown" for anything that is not a short code', () => {
    expect(errorCode(new Error('Could not reach Ann at ann@example.com'))).toBe('unknown');
    expect(errorCode({ code: 'This is a sentence, not a code.' })).toBe('unknown');
    expect(errorCode(undefined)).toBe('unknown');
  });
});

describe('screen_view uses route patterns, never ids', () => {
  it('drops route groups and keeps dynamic segments as patterns', () => {
    expect(routePattern(['(pregnancy)', 'comments', '[postId]'])).toBe('/comments/[postId]');
    expect(routePattern(['(pregnancy)', '(tabs)', 'home'])).toBe('/home');
    expect(routePattern(['baby', '(tabs)', 'timeline'])).toBe('/baby/timeline');
    expect(routePattern([])).toBe('/');
  });
});

describe('Plus funnel ids', () => {
  it('paywall sources are a fixed list', () => {
    expect(paywallSource('charts')).toBe('charts');
    expect(paywallSource('ai_limit')).toBe('ai_limit');
    expect(paywallSource('something typed')).toBe('unknown');
    expect(paywallSource(undefined)).toBe('unknown');
  });

  it('a gate preview maps to its source', () => {
    expect(sourceForPreview('birthplan')).toBe('birthplan');
    expect(sourceForPreview('tabBarBaby')).toBe('bottom_bar');
    expect(sourceForPreview(undefined)).toBe('tools');
  });

  it('a RevenueCat package maps to monthly / annual (no price)', () => {
    expect(packageItem({ packageType: 'MONTHLY' })).toBe('monthly');
    expect(packageItem({ packageType: 'ANNUAL' })).toBe('annual');
    expect(packageItem({ packageType: 'SOMETHING' })).toBe('custom');
  });
});

describe('Performance traces need the crash-report consent', () => {
  it('starts no trace with consent off, one with it on', async () => {
    const startTraceNative = jest.fn(async () => ({ putAttribute: jest.fn(), putMetric: jest.fn(), stop: jest.fn(async () => {}) }));
    let consent = { analytics: false, crashReports: false, ai: false };
    let startTrace!: typeof import('../../services/monitoring/networkTrace').startTrace;
    jest.isolateModules(() => {
      jest.doMock('../../services/monitoring/nativeModules', () => ({
        isNativeMonitoringAvailable: () => true,
        loadPerf: () => () => ({ startTrace: startTraceNative }),
        loadCrashlytics: () => null,
      }));
      jest.doMock('../../services/monitoring/consent', () => ({ getConsent: () => consent }));
      startTrace = require('../../services/monitoring/networkTrace').startTrace;
    });

    startTrace('timeline_load', { mode: 'pregnancy' }).stop('success');
    expect(startTraceNative).not.toHaveBeenCalled();

    consent = { ...consent, crashReports: true };
    const t = startTrace('timeline_load', { mode: 'pregnancy' });
    t.metric('first_token_ms', 1200);
    t.stop('success');
    t.stop('error'); // only the first stop counts
    expect(startTraceNative).toHaveBeenCalledTimes(1);
  });
});
