/**
 * Build guard for the store-required legal links (F-06b). Used by app.config.js.
 *
 * - On the EAS build worker (EAS_BUILD=true) with the `production` profile, a
 *   missing EXPO_PUBLIC_PRIVACY_URL or EXPO_PUBLIC_TERMS_URL fails the build, so
 *   a store build can never show "Terms" as plain text.
 * - Any other EAS build (development, preview, or the CLI reading the config on
 *   your machine before upload) only warns.
 * - `expo start` and tests: silent.
 *
 * Returns the names of the missing variables.
 */
const REQUIRED = ['EXPO_PUBLIC_PRIVACY_URL', 'EXPO_PUBLIC_TERMS_URL'];

function checkLegalUrls(env = process.env, log = console) {
  const missing = REQUIRED.filter((name) => !(env[name] || '').trim());
  if (!missing.length) return missing;

  const profile = env.EAS_BUILD_PROFILE;
  const onWorker = env.EAS_BUILD === 'true' || env.EAS_BUILD === '1';
  const message = `${missing.join(' and ')} ${missing.length > 1 ? 'are' : 'is'} not set: the Terms / Privacy Policy show as plain text, not links.`;

  if (onWorker && profile === 'production') {
    throw new Error(`[legal] Production build stopped. ${message} Set them for the production environment on EAS.`);
  }
  if (onWorker || profile) log.warn(`[legal] ${message} A production build will fail until they're set.`);
  return missing;
}

module.exports = { checkLegalUrls, REQUIRED_LEGAL_ENV: REQUIRED };
