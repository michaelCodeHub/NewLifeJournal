import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../../context/AuthContext';
import { useSubscription } from '../../context/SubscriptionContext';
import { usePregnancy } from '../../context/PregnancyContext';
import { longDate } from '../../lib/journal';
import { useTheme, ThemeMode, SPACE, BRAND_GRADIENT } from '../../context/ThemeContext';
import {
  PressableScale,
  BrandLogo,
  Button,
  Card,
  ConfirmSheet,
  ListRow,
  Pill,
  SectionHeader,
  SegmentedControl,
  Switch,
  Text,
  useToast,
} from '../ui';
import { LEGAL } from '../../constants/legal';
import { LegalRow } from '../shared/LegalLinks';
import { useTabBarConfig } from '../../hooks/useTabBarConfig';
import { useBabyMode } from '../../hooks/useBabyMode';
import { AI_JOURNAL_SUBTITLE } from '../../lib/aiConsentCopy';
import { setConsent, useConsent } from '../../services/monitoring/consent';
import { applyAnalyticsConsent } from '../../services/monitoring/analytics';
import { applyCrashConsent } from '../../services/monitoring/firebaseInit';
import { PersonAvatar } from '../community/shared';
import { DeleteAccountSheet } from './DeleteAccountSheet';
import { useIsModerator } from '../../hooks/useIsModerator';
import { useOpenPaywall } from '../../hooks/useOpenPaywall';

/** Avatar, name, plan and email, plus the Plus upsell for free users. Shared by both modes' "You" tab. */
export function ProfileHeader({ displayName }: { displayName: string }) {
  const router = useRouter();
  const openPaywall = useOpenPaywall('profile');
  const { user, userProfile } = useAuth();
  // The name and photo you set in Edit profile win over the pregnancy's / provider's.
  const name = userProfile?.name && userProfile.name !== 'User' ? userProfile.name : displayName;
  const photo = userProfile?.picture ?? user?.photoURL ?? null;
  const openEdit = () => router.push('/(pregnancy)/editprofile');
  const { isPremium } = useSubscription();
  const { colors } = useTheme();
  return (
    <>
      {/* One pressable for the photo and name, the button beside it: a button
          inside a pressable nests <button>s on web (QA F-14). */}
      <View style={[styles.profileHead, { paddingTop: SPACE.md }]}>
        <PressableScale onPress={openEdit} accessibilityLabel={`${name}. Edit profile`} style={styles.profileHead}>
          <LinearGradient
            colors={BRAND_GRADIENT as unknown as [string, string, ...string[]]}
            start={{ x: 0, y: 1 }}
            end={{ x: 1, y: 0 }}
            style={styles.avatarRing}
          >
            <View style={[styles.avatarGap, { backgroundColor: colors.background }]}>
              <PersonAvatar photo={photo} name={name} size={80} />
            </View>
          </LinearGradient>
          <View style={{ alignItems: 'center', gap: 4 }}>
            <View style={styles.nameRow}>
              <Text variant="title2" numberOfLines={1}>
                {name}
              </Text>
              <Pill label={isPremium ? 'Plus' : 'Free'} tone={isPremium ? 'teal' : 'neutral'} />
            </View>
            {user?.email ? (
              <Text variant="footnote" color="textMuted" numberOfLines={1}>
                {user.email}
              </Text>
            ) : null}
          </View>
        </PressableScale>
        <Button title="Edit profile" icon="create-outline" size="sm" variant="secondary" onPress={openEdit} />
      </View>

      {!isPremium ? (
        <Card tone="tinted" tint="plumTint" style={styles.upsell}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="headline">Bloom & Bump Plus</Text>
            <Text variant="footnote" color="textSecondary">
              Unlimited AI answers, charts, birth plan and PDF export.
            </Text>
          </View>
          <Button title="See plans" size="sm" variant="secondary" onPress={openPaywall} />
        </Card>
      ) : null}
    </>
  );
}

/**
 * Finished pregnancies (F31 "My pregnancies"), each opening its journal
 * read-only. `exclude` hides ones already shown elsewhere on the screen.
 */
export function PastPregnancies({ exclude = [] }: { exclude?: (string | undefined)[] }) {
  const router = useRouter();
  const { pregnancies } = usePregnancy();
  const past = pregnancies.filter((p) => p.status !== 'active' && !exclude.includes(p.id));
  if (!past.length) return null;
  return (
    <View>
      <SectionHeader title="Past pregnancies" />
      <Card padded={false}>
        {past.map((p, i) => {
          const born = p.birthDate?.toDate() ?? p.completedAt?.toDate();
          return (
            <ListRow
              key={p.id}
              icon="book-outline"
              tone="gold"
              title={p.babyName ? `Expecting ${p.babyName}` : `Due ${longDate(p.dueDate.toDate())}`}
              subtitle={born ? `Born ${longDate(born)}` : `Due ${longDate(p.dueDate.toDate())}`}
              onPress={() => router.push({ pathname: '/(pregnancy)/pregnancy-history', params: { id: p.id } })}
              last={i === past.length - 1}
            />
          );
        })}
      </Card>
    </View>
  );
}

/**
 * Everything below the mode-specific part of "You": appearance, app rows
 * (plus any `appRows` the mode adds), privacy, sign out / delete, version.
 */
export function AccountSections({ appRows }: { appRows?: React.ReactNode }) {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const babyMode = useBabyMode();
  const { themeMode, setThemeMode } = useTheme();
  const consent = useConsent();
  const isModerator = useIsModerator(user?.uid);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const tabBarLocked = !useTabBarConfig(babyMode ? 'baby' : 'pregnancy').canCustomise;

  return (
    <>
      <View>
        <SectionHeader title="Appearance" />
        <SegmentedControl<ThemeMode>
          accessibilityLabel="Appearance"
          value={themeMode}
          onChange={setThemeMode}
          options={[
            { value: 'system', label: 'System' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
        <Card padded={false} style={{ marginTop: SPACE.md }}>
          {/* QA F-05: Plus only; free users get the gated preview, so the row carries the Plus tag. */}
          <ListRow
            icon="swap-horizontal-outline"
            tone="neutral"
            title="Bottom bar"
            subtitle="Choose your second and third tabs"
            value={tabBarLocked ? 'Plus' : undefined}
            onPress={() => router.push('/(pregnancy)/bottombar')}
            last
          />
        </Card>
      </View>

      {appRows || isModerator || LEGAL.supportEmail ? (
        <View>
          <SectionHeader title="App" />
          <Card padded={false}>
            {appRows}
            {isModerator ? (
              <ListRow icon="flag-outline" tone="neutral" title="Moderation" onPress={() => router.push('/(pregnancy)/moderation')} />
            ) : null}
            {LEGAL.supportEmail ? (
              <ListRow
                icon="mail-unread-outline"
                tone="neutral"
                title="Contact support"
                onPress={() => WebBrowser.openBrowserAsync(`mailto:${LEGAL.supportEmail}`)}
                last
              />
            ) : null}
          </Card>
        </View>
      ) : null}

      <View>
        <SectionHeader title="Privacy" />
        <Card padded={false}>
          <ListRow
            icon="analytics-outline"
            tone="neutral"
            title="Share anonymous usage"
            subtitle="Helps us improve the app. Never includes health details."
            chevron={false}
            right={
              <Switch
                value={consent.analytics}
                onValueChange={(v) => {
                  setConsent({ analytics: v });
                  applyAnalyticsConsent(v);
                }}
                accessibilityLabel="Share anonymous usage"
              />
            }
          />
          <ListRow
            icon="bandage-outline"
            tone="neutral"
            title="Send crash reports"
            subtitle="Helps us fix bugs. Includes no journal content."
            chevron={false}
            right={
              <Switch
                value={consent.crashReports}
                onValueChange={(v) => {
                  setConsent({ crashReports: v });
                  applyCrashConsent(v);
                }}
                accessibilityLabel="Send crash reports"
              />
            }
          />
          <ListRow
            icon="chatbubble-ellipses-outline"
            tone="neutral"
            title="AI assistant uses my journal"
            subtitle={babyMode ? AI_JOURNAL_SUBTITLE.baby : AI_JOURNAL_SUBTITLE.pregnancy}
            chevron={false}
            right={
              <Switch
                value={consent.ai}
                // Off withdraws consent: Ask shows the explanation again before anything is sent.
                onValueChange={(v) => setConsent({ ai: v })}
                accessibilityLabel="AI assistant uses my journal"
              />
            }
          />
          <ListRow icon="ban-outline" tone="neutral" title="Blocked accounts" onPress={() => router.push('/(pregnancy)/blocked')} />
          <LegalRow doc="privacy" />
          <LegalRow doc="terms" />
          <ListRow icon="lock-closed-outline" tone="neutral" title="Your data" value="Never sold or shared" chevron={false} last />
        </Card>
      </View>

      <Card padded={false}>
        <ListRow icon="log-out-outline" title="Sign out" destructive chevron={false} onPress={() => setConfirmSignOut(true)} />
        <ListRow icon="trash-outline" title="Delete account" destructive chevron={false} last onPress={() => setConfirmDelete(true)} />
      </Card>

      <View style={styles.footer}>
        <BrandLogo height={52} />
        <Text variant="caption" color="textMuted">
          Version {version} · Your data stays private
        </Text>
      </View>

      <ConfirmSheet
        visible={confirmSignOut}
        onClose={() => setConfirmSignOut(false)}
        title="Sign out?"
        body="Your journal stays safe in your account. Sign back in any time."
        confirmLabel="Sign out"
        icon="log-out-outline"
        onConfirm={async () => {
          await signOut();
        }}
      />

      <DeleteAccountSheet visible={confirmDelete} onClose={() => setConfirmDelete(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  profileHead: { alignItems: 'center', gap: SPACE.md },
  avatarRing: { padding: 3, borderRadius: 999 },
  avatarGap: { padding: 3, borderRadius: 999 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  upsell: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md },
  footer: { alignItems: 'center', gap: SPACE.sm, paddingTop: SPACE.sm, opacity: 0.85 },
});
