/**
 * Analytics spec v1, rule 6: event names are snake_case, at most 40 characters,
 * and never a Firebase reserved name. Also: no per-tap kick / contraction events.
 */
import fs from 'fs';
import path from 'path';

const ROOTS = ['app', 'components', 'context', 'services', 'hooks', 'lib'];
const RESERVED = new Set([
  'purchase',
  'screen_view',
  'app_clear_data',
  'app_exception',
  'app_remove',
  'app_update',
  'error',
  'first_open',
  'in_app_purchase',
  'notification_open',
  'notification_receive',
  'os_update',
  'session_start',
  'user_engagement',
]);

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'node_modules' ? [] : sourceFiles(p);
    return /\.(ts|tsx)$/.test(e.name) ? [p] : [];
  });
}

const names = new Set<string>();
for (const root of ROOTS) {
  for (const file of sourceFiles(path.join(__dirname, '..', '..', root))) {
    const src = fs.readFileSync(file, 'utf8');
    for (const m of src.matchAll(/trackEvent\(\s*'([^']+)'/g)) names.add(m[1]);
  }
}

it('finds the app’s events', () => {
  expect(names.size).toBeGreaterThan(40);
});

it.each([...names])('%s is snake_case, ≤ 40 chars, not reserved', (name) => {
  expect(name).toMatch(/^[a-z][a-z0-9_]*$/);
  expect(name.length).toBeLessThanOrEqual(40);
  expect(RESERVED.has(name)).toBe(false);
});

it('kick / contraction events fire once per saved session, never per tap', () => {
  // The counting screens record taps; only the save functions (once per session) may track.
  for (const screen of ['app/(pregnancy)/kickcounter.tsx', 'app/(pregnancy)/contractiontimer.tsx']) {
    const src = fs.readFileSync(path.join(__dirname, '..', '..', screen), 'utf8');
    expect(src).not.toMatch(/trackEvent\(\s*'(kick_counted|contraction_timed)'/);
  }
  expect(names.has('kick_session_completed')).toBe(true);
  expect(names.has('contraction_session_saved')).toBe(true);
});

it('every event in the spec is implemented', () => {
  const spec = [
    'onboarding_started', 'paywall_viewed', 'plus_preview_viewed', 'ai_consent_viewed',
    'sign_up', 'login', 'logout', 'password_reset_requested', 'account_deleted', 'onboarding_mode_selected', 'onboarding_completed',
    'pregnancy_created', 'pregnancy_edited', 'visit_added', 'visit_deleted', 'symptom_logged', 'symptom_deleted',
    'milestone_added', 'milestone_deleted', 'week_selected', 'timeline_filtered', 'checklist_item_checked', 'birth_plan_saved',
    'pregnancy_completed', 'transition_completed', 'pregnancy_reopened',
    'baby_created', 'baby_deleted', 'baby_timer_started',
    'ai_consent_given', 'chat_message_sent', 'suggested_prompt_tapped', 'chat_photo_attached', 'chat_cleared', 'ai_limit_reached',
    'plus_cta_tapped', 'purchase_started', 'purchase_completed', 'purchase_cancelled', 'restore_tapped', 'restore_completed',
    'community_post_created', 'community_comment_added', 'community_post_liked', 'community_post_reported', 'community_user_blocked', 'community_searched',
    'data_exported', 'timeline_shared', 'reminders_enabled',
    'purchase_failed', 'login_failed', 'export_failed',
  ];
  expect(spec.filter((n) => !names.has(n))).toEqual([]);
});
