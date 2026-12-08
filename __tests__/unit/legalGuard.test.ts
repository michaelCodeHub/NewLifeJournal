/** QA F-06b: a production EAS build can't ship without the Terms / Privacy URLs. */
const { checkLegalUrls } = require('../../config/legalGuard');

const URLS = { EXPO_PUBLIC_PRIVACY_URL: 'https://legal.test/privacy', EXPO_PUBLIC_TERMS_URL: 'https://legal.test/terms' };
const log = () => ({ warn: jest.fn() });

it('fails a production build on the EAS worker when either URL is missing or blank', () => {
  const prod = { EAS_BUILD: 'true', EAS_BUILD_PROFILE: 'production' };
  expect(() => checkLegalUrls({ ...prod }, log())).toThrow(/EXPO_PUBLIC_PRIVACY_URL and EXPO_PUBLIC_TERMS_URL/);
  expect(() => checkLegalUrls({ ...prod, ...URLS, EXPO_PUBLIC_TERMS_URL: '  ' }, log())).toThrow(/EXPO_PUBLIC_TERMS_URL is not set/);
  expect(() => checkLegalUrls({ ...prod, ...URLS, EXPO_PUBLIC_PRIVACY_URL: '' }, log())).toThrow(/Production build stopped/);
});

it('passes a production build with both URLs set', () => {
  const l = log();
  expect(checkLegalUrls({ EAS_BUILD: 'true', EAS_BUILD_PROFILE: 'production', ...URLS }, l)).toEqual([]);
  expect(l.warn).not.toHaveBeenCalled();
});

it('only warns for preview and development builds, and for the CLI reading the config locally', () => {
  for (const env of [
    { EAS_BUILD: 'true', EAS_BUILD_PROFILE: 'preview' },
    { EAS_BUILD: 'true', EAS_BUILD_PROFILE: 'development' },
    { EAS_BUILD_PROFILE: 'production' }, // eas build on your machine, before upload: the worker re-checks
  ]) {
    const l = log();
    expect(checkLegalUrls(env, l)).toEqual(['EXPO_PUBLIC_PRIVACY_URL', 'EXPO_PUBLIC_TERMS_URL']);
    expect(l.warn).toHaveBeenCalledTimes(1);
  }
});

it('stays quiet for expo start and tests', () => {
  const l = log();
  checkLegalUrls({}, l);
  expect(l.warn).not.toHaveBeenCalled();
});
