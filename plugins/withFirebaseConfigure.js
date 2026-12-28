// Starts Firebase (and App Check's provider factory) at app launch on iOS.
//
// @react-native-firebase/app and /app-check (25.1.0) put their calls above
// `factory.startReactNative(` or `self.moduleName =` in AppDelegate.swift.
// Since Expo SDK 58, React Native is started from SceneDelegate, so neither
// line is there: both plugins warn and skip, and Firebase never starts
// natively (no App Check, Analytics, Crashlytics or Performance on iOS).
//
// This puts the calls just before `return super.application(...)` in
// didFinishLaunchingWithOptions. Each call is added only if it isn't there
// yet (a later RNFB version, or a second prebuild). Register it after the
// @react-native-firebase plugins in app.json.
const { withAppDelegate, WarningAggregator } = require('expo/config-plugins');

const RETURN_LINE = /^([ \t]*)return super\.application\(\s*application\s*,\s*didFinishLaunchingWithOptions/m;
const has = (contents, call) => new RegExp(`^[ \\t]*${call.replace(/[.()]/g, '\\$&')}`, 'm').test(contents);

/**
 * @param {string} contents AppDelegate.swift
 * @param {{ appCheck?: boolean }} [opts] appCheck: also call RNFBAppCheckModule.sharedInstance()
 *   (its header reaches Swift through the bridging header the app-check plugin edits).
 */
function addFirebaseConfigure(contents, opts = {}) {
  if (!/import FirebaseCore/.test(contents)) {
    contents = /^.*import Expo\s*$/m.test(contents)
      ? contents.replace(/^(.*import Expo)\s*$/m, '$1\nimport FirebaseCore')
      : `import FirebaseCore\n${contents}`;
  }
  const calls = [];
  if (opts.appCheck && !has(contents, 'RNFBAppCheckModule.sharedInstance()')) calls.push('RNFBAppCheckModule.sharedInstance()');
  if (!has(contents, 'FirebaseApp.configure()')) calls.push('FirebaseApp.configure()');
  if (calls.length === 0) return { contents, changed: false };

  const match = contents.match(RETURN_LINE);
  if (!match) return { contents, changed: false, missing: true };
  const indent = match[1];
  const block = [`// @generated withFirebaseConfigure`, ...calls].map((l) => indent + l).join('\n');
  return { contents: contents.replace(RETURN_LINE, `${block}\n${match[0]}`), changed: true };
}

const usesAppCheck = (config) =>
  (config.plugins || []).some((p) => (Array.isArray(p) ? p[0] : p) === '@react-native-firebase/app-check');

const withFirebaseConfigure = (config) =>
  withAppDelegate(config, (cfg) => {
    if (cfg.modResults.language !== 'swift') return cfg;
    const result = addFirebaseConfigure(cfg.modResults.contents, { appCheck: usesAppCheck(cfg) });
    if (result.missing) {
      WarningAggregator.addWarningIOS(
        'withFirebaseConfigure',
        'No `return super.application(application, didFinishLaunchingWithOptions:)` in AppDelegate.swift; Firebase was not configured.'
      );
    }
    cfg.modResults.contents = result.contents;
    return cfg;
  });

module.exports = withFirebaseConfigure;
module.exports.addFirebaseConfigure = addFirebaseConfigure;
