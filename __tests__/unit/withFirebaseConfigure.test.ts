/**
 * QA 2026-12-13 (HIGH): on Expo SDK 58 the RNFB plugins find no insertion point
 * in AppDelegate.swift, so Firebase never started on iOS. plugins/withFirebaseConfigure.js
 * adds the calls before `return super.application(...)`.
 */
import fs from 'fs';
import path from 'path';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { addFirebaseConfigure } = require('../../plugins/withFirebaseConfigure');

// The SDK 58 template's AppDelegate (React Native is started from SceneDelegate).
const TEMPLATE = fs.readFileSync(path.join(__dirname, '../fixtures/AppDelegate.sdk58.swift'), 'utf8');
// What @react-native-firebase/app 25.1.0 leaves: only the import.
const AFTER_RNFB = TEMPLATE.replace(/^(.*import Expo)$/m, '$1\nimport FirebaseCore');

const lines = (s: string) => s.split('\n').map((l) => l.trim());

it('adds App Check and configure() right before the super call, once', () => {
  const { contents, changed } = addFirebaseConfigure(AFTER_RNFB, { appCheck: true });
  expect(changed).toBe(true);
  const l = lines(contents);
  const ret = l.findIndex((x) => x.startsWith('return super.application(application, didFinishLaunchingWithOptions'));
  expect(l.slice(ret - 2, ret)).toEqual(['RNFBAppCheckModule.sharedInstance()', 'FirebaseApp.configure()']);
  expect(contents.match(/import FirebaseCore/g)).toHaveLength(1);

  const again = addFirebaseConfigure(contents, { appCheck: true });
  expect(again.changed).toBe(false);
  expect(again.contents).toBe(contents);
});

it('adds the import when the RNFB plugin did not', () => {
  const { contents } = addFirebaseConfigure(TEMPLATE);
  expect(contents).toMatch(/import Expo\nimport FirebaseCore\n/);
  expect(contents).toContain('FirebaseApp.configure()');
  expect(contents).not.toContain('RNFBAppCheckModule');
});

it('leaves a delegate alone where Firebase is already configured', () => {
  const configured = AFTER_RNFB.replace('    let delegate =', '    FirebaseApp.configure()\n    let delegate =');
  const { contents, changed } = addFirebaseConfigure(configured);
  expect(changed).toBe(false);
  expect(contents.match(/FirebaseApp\.configure\(\)/g)).toHaveLength(1);
});

it('reports a delegate it cannot place the call in', () => {
  const odd = AFTER_RNFB.replace(/return super\.application[^\n]*/, 'return true');
  expect(addFirebaseConfigure(odd)).toMatchObject({ changed: false, missing: true });
});

it('is registered after the RNFB plugins in app.json; Android blocks the ad-ID permissions', () => {
  const expo = JSON.parse(fs.readFileSync(path.join(__dirname, '../../app.json'), 'utf8')).expo;
  const names: string[] = expo.plugins.map((p: string | [string]) => (Array.isArray(p) ? p[0] : p));
  const mine = names.indexOf('./plugins/withFirebaseConfigure');
  expect(mine).toBeGreaterThan(names.indexOf('@react-native-firebase/app'));
  expect(mine).toBeGreaterThan(names.indexOf('@react-native-firebase/app-check'));
  expect(expo.android.blockedPermissions).toEqual(
    expect.arrayContaining([
      'com.google.android.gms.permission.AD_ID',
      'android.permission.ACCESS_ADSERVICES_ATTRIBUTION',
      'android.permission.ACCESS_ADSERVICES_AD_ID',
    ])
  );
});
