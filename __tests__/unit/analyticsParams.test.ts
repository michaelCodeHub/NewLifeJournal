import { cleanParams } from '../../services/monitoring/analytics';

describe('analytics params allowlist', () => {
  it('keeps the bounded enum params the v1 spec adds', () => {
    expect(cleanParams({ mode: 'baby', plan: 'free', item: 'annual', error_code: 'auth/wrong-password' })).toEqual({
      mode: 'baby',
      plan: 'free',
      item: 'annual',
      error_code: 'auth/wrong-password',
    });
  });

  it('drops health data, ids and free text', () => {
    expect(
      cleanParams({ source: 'charts', week: 24, trimester: 2, week_bucket: '20-27', post_id: 'p1', message: 'hi' })
    ).toEqual({ source: 'charts' });
  });

  it('strips undefined values', () => {
    expect(cleanParams({ source: undefined, success: true })).toEqual({ success: true });
  });
});
