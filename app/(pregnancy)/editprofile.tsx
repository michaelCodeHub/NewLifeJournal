import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { Theme, useTheme, useThemedStyles, SPACE } from '../../context/ThemeContext';
import {
  Button,
  Card,
  ListRow,
  Pill,
  PressableScale,
  Screen,
  SectionHeader,
  Sheet,
  SHEET_CLOSE_MS,
  Text,
  TextField,
  useToast,
} from '../../components/ui';
import { Icon } from '../../components/ui/Icon';
import { PersonAvatar } from '../../components/community/shared';
import {
  NAME_MAX_LENGTH,
  emailProvider,
  fullName,
  removeProfilePhoto,
  requestEmailChange,
  resendEmailVerification,
  saveNames,
  splitName,
  uploadProfilePhoto,
  validateNames,
  type EmailChangeError,
  type NameErrors,
} from '../../services/firebase/profileService';
import { auth } from '../../config/firebase';
import { usePersonName } from '../../hooks/usePersonName';

// Lazy: the native module isn't in every build (web, older dev clients).
const getImagePicker = () => require('expo-image-picker') as typeof import('expo-image-picker');

const LOOKS_LIKE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EMAIL_ERRORS: Record<EmailChangeError, string> = {
  'wrong-password': "That password isn't right.",
  'email-in-use': 'Another account already uses this email.',
  'invalid-email': 'Enter a valid email address.',
  'same-email': "That's already your email.",
  'too-many': 'Too many attempts. Wait a few minutes and try again.',
  unknown: "Couldn't send the link. Check your connection and try again.",
};

/**
 * Your profile: photo, first and last name, and email. Shared by both journals
 * (pushed from the "You" tab). Email changes are verified: a link goes to the
 * new address and the email only changes once it's opened.
 */
export default function EditProfileScreen() {
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { user, userProfile, applyProfileChanges, refreshAccount } = useAuth();
  const { name: knownName } = usePersonName();

  const initial = useMemo(() => {
    if (userProfile?.firstName !== undefined) {
      return { firstName: userProfile.firstName ?? '', lastName: userProfile.lastName ?? '' };
    }
    return splitName(knownName);
  }, [userProfile?.firstName, userProfile?.lastName, knownName]);

  const [firstName, setFirstName] = useState(initial.firstName);
  const [lastName, setLastName] = useState(initial.lastName);
  // The name can arrive after the screen opens (e.g. the pregnancy's name on a fresh
  // load): fill the fields in then, unless the person has started typing.
  const touched = useRef(false);
  useEffect(() => {
    if (touched.current) return;
    setFirstName(initial.firstName);
    setLastName(initial.lastName);
  }, [initial.firstName, initial.lastName]);
  const [errors, setErrors] = useState<NameErrors>({});
  const [saving, setSaving] = useState(false);

  const [photoOpen, setPhotoOpen] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);

  const [emailOpen, setEmailOpen] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [emailBusy, setEmailBusy] = useState(false);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  // Coming back to the app after tapping a verification link: pick up the change.
  useEffect(() => {
    refreshAccount();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const photo = userProfile?.picture ?? user?.photoURL ?? null;
  const shownName = fullName(firstName, lastName) || knownName || 'You';
  const provider = emailProvider(auth.currentUser);
  const changed = firstName.trim() !== initial.firstName.trim() || lastName.trim() !== initial.lastName.trim();
  const uid = user?.uid;

  const saveName = async () => {
    const e = validateNames(firstName, lastName);
    setErrors(e);
    if (e.firstName || e.lastName || !uid) return;
    setSaving(true);
    try {
      const name = await saveNames(uid, firstName, lastName);
      applyProfileChanges({ firstName: firstName.trim(), lastName: lastName.trim(), name });
      toast.show('Profile updated');
      router.back();
    } catch {
      toast.show("Couldn't save your name. Try again.", 'error');
    } finally {
      setSaving(false);
    }
  };

  /* ------------------------------------------------------------ photo */

  const pickPhoto = (source: 'camera' | 'library') => {
    setPhotoOpen(false);
    // Native pickers can't open while the sheet is still closing.
    setTimeout(async () => {
      if (!uid) return;
      try {
        const picker = getImagePicker();
        if (source === 'camera') {
          const { status } = await picker.requestCameraPermissionsAsync();
          if (status !== 'granted') {
            toast.show('Camera access is needed to take a photo', 'error');
            return;
          }
        }
        const options = { mediaTypes: ['images'] as ['images'], allowsEditing: true, aspect: [1, 1] as [number, number], quality: 0.7 };
        const result = source === 'camera' ? await picker.launchCameraAsync(options) : await picker.launchImageLibraryAsync(options);
        if (result.canceled || !result.assets.length) return;
        const asset = result.assets[0];
        setPhotoBusy(true);
        const url = await uploadProfilePhoto(uid, asset.uri, asset.mimeType ?? 'image/jpeg');
        applyProfileChanges({ picture: url });
        toast.show('Photo updated');
      } catch (e: any) {
        toast.show(e?.message?.includes('too large') ? e.message : "Couldn't update your photo. Try again.", 'error');
      } finally {
        setPhotoBusy(false);
      }
    }, SHEET_CLOSE_MS);
  };

  const removePhoto = async () => {
    setPhotoOpen(false);
    if (!uid) return;
    setPhotoBusy(true);
    try {
      await removeProfilePhoto(uid);
      applyProfileChanges({ picture: null });
      toast.show('Photo removed');
    } catch {
      toast.show("Couldn't remove your photo. Try again.", 'error');
    } finally {
      setPhotoBusy(false);
    }
  };

  /* ------------------------------------------------------------ email */

  const openEmail = () => {
    setNewEmail('');
    setPassword('');
    setEmailError(undefined);
    setPasswordError(undefined);
    setEmailOpen(true);
  };

  const sendEmailLink = async () => {
    const email = newEmail.trim();
    setEmailError(undefined);
    setPasswordError(undefined);
    if (!email) return setEmailError('Enter your new email address.');
    if (!LOOKS_LIKE_EMAIL.test(email)) return setEmailError('Enter a valid email address.');
    if (!password) return setPasswordError('Enter your current password.');
    setEmailBusy(true);
    const result = await requestEmailChange(email, password);
    setEmailBusy(false);
    if (result.ok) {
      setPendingEmail(email);
      setEmailOpen(false);
      toast.show(`Verification link sent to ${email}`);
      return;
    }
    if (result.error === 'wrong-password') setPasswordError(EMAIL_ERRORS[result.error]);
    else if (result.error === 'unknown' || result.error === 'too-many') toast.show(EMAIL_ERRORS[result.error], 'error');
    else setEmailError(EMAIL_ERRORS[result.error]);
  };

  const resend = async () => {
    setResending(true);
    const ok = await resendEmailVerification();
    setResending(false);
    toast.show(ok ? `Verification link sent to ${user?.email}` : "Couldn't send the link. Try again later.", ok ? 'success' : 'error');
  };

  return (
    <Screen
      header={{ variant: 'bar', title: 'Edit profile' }}
      footer={
        <View style={styles.footer}>
          <Button title="Save" size="lg" fullWidth loading={saving} disabled={!changed} onPress={saveName} />
        </View>
      }
    >
      {/* Photo */}
      <View style={styles.photoBlock}>
        <PressableScale
          onPress={() => setPhotoOpen(true)}
          disabled={photoBusy}
          accessibilityLabel={photo ? 'Change profile photo' : 'Add a profile photo'}
          style={styles.photoWrap}
        >
          <PersonAvatar photo={photo} name={shownName} size={104} />
          <View style={[styles.photoBadge, { backgroundColor: colors.primaryDark, borderColor: colors.background }]}>
            {photoBusy ? <ActivityIndicator size="small" color={colors.onPrimary} /> : <Icon name="camera-outline" size={16} color={colors.onPrimary} />}
          </View>
        </PressableScale>
        <Button title={photo ? 'Change photo' : 'Add photo'} variant="ghost" size="sm" onPress={() => setPhotoOpen(true)} disabled={photoBusy} />
      </View>

      {/* Name */}
      <View style={styles.group}>
        <SectionHeader title="Name" />
        <TextField
          label="First name"
          placeholder="Your first name"
          autoCapitalize="words"
          autoComplete="given-name"
          textContentType="givenName"
          maxLength={NAME_MAX_LENGTH}
          value={firstName}
          onChangeText={(v) => {
            touched.current = true;
            setFirstName(v);
            if (errors.firstName) setErrors((e) => ({ ...e, firstName: undefined }));
          }}
          error={errors.firstName}
        />
        <TextField
          label="Last name"
          optional
          placeholder="Your last name"
          autoCapitalize="words"
          autoComplete="family-name"
          textContentType="familyName"
          maxLength={NAME_MAX_LENGTH}
          value={lastName}
          onChangeText={(v) => {
            touched.current = true;
            setLastName(v);
            if (errors.lastName) setErrors((e) => ({ ...e, lastName: undefined }));
          }}
          error={errors.lastName}
          onSubmitEditing={changed ? saveName : undefined}
        />
      </View>

      {/* Email */}
      <View style={styles.group}>
        <SectionHeader title="Email" />
        <Card padded={false}>
          <View style={styles.emailRow}>
            <Icon name="mail-outline" size={20} color={colors.textPrimary} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="body" numberOfLines={1}>
                {user?.email ?? '—'}
              </Text>
              <Text variant="footnote" color="textMuted">
                {provider === 'google' ? 'Managed by your Google account' : 'Used to sign in'}
              </Text>
            </View>
            <Pill label={user?.emailVerified ? 'Verified' : 'Not verified'} tone={user?.emailVerified ? 'green' : 'orange'} />
          </View>
          {!user?.emailVerified ? (
            <ListRow
              icon="send-outline"
              title={resending ? 'Sending…' : 'Resend verification link'}
              onPress={resending ? undefined : resend}
              chevron={false}
              last={provider !== 'password'}
            />
          ) : null}
          {provider === 'password' ? <ListRow icon="create-outline" title="Change email" onPress={openEmail} last /> : null}
        </Card>
        {pendingEmail ? (
          <View style={[styles.notice, { backgroundColor: colors.primaryLight }]} accessibilityLiveRegion="polite">
            <Icon name="information-circle-outline" size={18} color={colors.primaryDark} />
            <Text variant="footnote" color="textPrimary" style={{ flex: 1 }}>
              Open the link we sent to {pendingEmail} to finish. Until then, keep signing in with {user?.email}.
            </Text>
          </View>
        ) : null}
        {provider === 'google' ? (
          <Text variant="footnote" color="textMuted">
            You sign in with Google, so your email is changed in your Google account.
          </Text>
        ) : null}
      </View>

      {/* Photo options */}
      <Sheet visible={photoOpen} onClose={() => setPhotoOpen(false)} title="Profile photo">
        <Card padded={false}>
          <ListRow icon="camera-outline" title="Take photo" onPress={() => pickPhoto('camera')} chevron={false} />
          <ListRow
            icon="images-outline"
            title="Choose from library"
            onPress={() => pickPhoto('library')}
            chevron={false}
            last={!photo}
          />
          {photo ? <ListRow icon="trash-outline" title="Remove photo" destructive onPress={removePhoto} chevron={false} last /> : null}
        </Card>
      </Sheet>

      {/* Change email */}
      <Sheet
        visible={emailOpen}
        onClose={() => setEmailOpen(false)}
        title="Change email"
        subtitle="We'll send a link to the new address. Your email changes once you open it."
        footer={<Button title="Send verification link" size="lg" fullWidth loading={emailBusy} onPress={sendEmailLink} />}
      >
        <View style={{ gap: SPACE.lg }}>
          <TextField
            label="New email"
            placeholder="you@example.com"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            value={newEmail}
            onChangeText={(v) => {
              setNewEmail(v);
              if (emailError) setEmailError(undefined);
            }}
            error={emailError}
          />
          <TextField
            label="Current password"
            hint="For your security"
            placeholder="Your password"
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              if (passwordError) setPasswordError(undefined);
            }}
            error={passwordError}
            onSubmitEditing={sendEmailLink}
          />
        </View>
      </Sheet>
    </Screen>
  );
}

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    photoBlock: { alignItems: 'center', gap: SPACE.xs, paddingTop: SPACE.md },
    photoWrap: { borderRadius: 60 },
    photoBadge: {
      position: 'absolute',
      right: 0,
      bottom: 0,
      width: 34,
      height: 34,
      borderRadius: 17,
      borderWidth: 3,
      alignItems: 'center',
      justifyContent: 'center',
    },
    group: { gap: SPACE.md },
    emailRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md, paddingHorizontal: SPACE.lg, paddingVertical: SPACE.md },
    notice: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.sm, padding: SPACE.md, borderRadius: 12 },
    footer: {
      paddingHorizontal: SPACE.xl,
      paddingTop: SPACE.sm,
      paddingBottom: SPACE.xl,
      backgroundColor: colors.background,
    },
  });
