import { useEffect, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { keyboardAvoidBehavior } from '../../hooks/useKeyboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import { useAuth } from '../../context/AuthContext';
import { useTheme, FONT, SPACE, RADIUS, GUTTER, cornerCurveStyle } from '../../context/ThemeContext';
import {
  Button,
  GoogleIcon,
  HeaderAction,
  IconButton,
  PressableScale,
  SegmentedControl,
  Sheet,
  Text,
  TextField,
  useToast,
} from '../../components/ui';
import { LegalLinks } from '../../components/shared/LegalLinks';
import { Icon } from '../../components/ui/Icon';
import { AuthScene } from '../../components/auth/scenes';
import { Welcome } from '../../components/auth/Welcome';

type AuthMode = 'signin' | 'signup';

/** A light format check before asking Firebase (it does the real validation). */
const LOOKS_LIKE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const friendlyError = (msg?: string) => {
  if (!msg) return 'Something went wrong. Please try again.';
  if (msg.includes('user-not-found') || msg.includes('wrong-password') || msg.includes('invalid-credential'))
    return 'That email and password don’t match.';
  if (msg.includes('email-already-in-use')) return 'An account with this email already exists. Sign in instead.';
  if (msg.includes('invalid-email')) return 'Enter a valid email address.';
  if (msg.includes('too-many-requests')) return 'Too many attempts. Wait a minute and try again.';
  if (msg.includes('network')) return 'You appear to be offline. Check your connection and try again.';
  return msg;
};

/**
 * Get started, then sign in / create account. Navigation after success is handled by the AuthGate
 * in app/_layout.tsx, so returning users land on Home, not onboarding.
 */
export default function LoginScreen() {
  const { signIn, signInEmail, signUpEmail, resetPassword } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();

  /** The first screen introduces the app; the form follows from "Get started" or "Sign in". */
  const [started, setStarted] = useState(false);
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState<null | 'email' | 'google'>(null);
  const [formError, setFormError] = useState<string | undefined>();
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState<string | undefined>();

  const isSignIn = mode === 'signin';
  const anyBusy = !!busy;

  const switchMode = (m: AuthMode) => {
    setMode(m);
    setPassword('');
    setConfirm('');
    setShowPassword(false);
    setFormError(undefined);
  };

  /** Clears the inline error as soon as the person starts fixing it. */
  const edit = (set: (v: string) => void) => (v: string) => {
    set(v);
    if (formError) setFormError(undefined);
  };

  const handleEmail = async () => {
    setFormError(undefined);
    if (!email.trim() || !password) return setFormError('Enter your email and password.');
    if (!isSignIn) {
      if (password.length < 8) return setFormError('Use at least 8 characters for your password.');
      if (password !== confirm) return setFormError('Passwords don’t match.');
    }
    setBusy('email');
    const result = isSignIn ? await signInEmail(email.trim(), password) : await signUpEmail(email.trim(), password);
    setBusy(null);
    if (!result.success) return setFormError(friendlyError(result.error));
    // Firebase signs the new account in straight away and AuthGate moves on to
    // onboarding; the verification email is a courtesy, not a gate.
    if (!isSignIn) toast.show(`Account created. We sent a verification link to ${email.trim()}.`);
  };

  const handleGoogle = async () => {
    setBusy('google');
    const result = await signIn();
    setBusy(null);
    if (!result.success) toast.show(friendlyError(result.error), 'error');
  };

  const handleReset = async () => {
    const address = resetEmail.trim();
    if (!address) return setResetError('Enter the email you signed up with.');
    if (!LOOKS_LIKE_EMAIL.test(address)) return setResetError('Enter a valid email address.');
    setResetError(undefined);
    setResetBusy(true);
    const result = await resetPassword(address);
    setResetBusy(false);
    if (result.success) {
      setForgotOpen(false);
      setResetEmail('');
      toast.show('Reset link sent. Check your inbox.');
    } else if (result.error?.includes('invalid-email')) {
      setResetError(friendlyError(result.error));
    } else {
      toast.show(friendlyError(result.error), 'error');
    }
  };

  // Android back on the form returns to the first screen instead of leaving the app.
  useEffect(() => {
    if (!started) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setStarted(false);
      return true;
    });
    return () => sub.remove();
  }, [started]);

  if (!started) {
    const start = (m: AuthMode) => {
      switchMode(m);
      setStarted(true);
    };
    return <Welcome onGetStarted={() => start('signup')} onSignIn={() => start('signin')} />;
  }

  return (
    <KeyboardAvoidingView
      behavior={keyboardAvoidBehavior()}
      style={{ flex: 1, backgroundColor: isSignIn ? colors.blueTint : colors.primaryLight }}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* The moon baby over the mode's colour; the form is a sheet slid up over it. */}
        <Animated.View entering={FadeIn.duration(360)} style={[styles.hero, { height: insets.top + HERO_HEIGHT }]}>
          <AuthScene />
          <View style={{ marginTop: insets.top + SPACE.md, alignSelf: 'flex-start' }}>
            <HeaderAction name="arrow-back" onPress={() => setStarted(false)} accessibilityLabel="Back" />
          </View>
          <Animated.View key={mode} entering={FadeIn.duration(220)} style={styles.heading}>
            <Text variant="display" accessibilityRole="header" accessibilityLabel={isSignIn ? 'Welcome back' : 'Let’s get started'}>
              <Text variant="display" style={{ fontFamily: FONT.light }}>
                {isSignIn ? 'Welcome\n' : 'Let’s get\n'}
              </Text>
              {isSignIn ? 'back' : 'started'}
            </Text>
          </Animated.View>
        </Animated.View>

        <Animated.View
          entering={FadeInDown.duration(420).delay(80)}
          style={[styles.sheet, cornerCurveStyle(), { backgroundColor: colors.background, paddingBottom: insets.bottom + SPACE.xl }]}
        >
          <SegmentedControl<AuthMode>
            accessibilityLabel="Sign in or create an account"
            value={mode}
            onChange={switchMode}
            options={[
              { value: 'signin', label: 'Sign in' },
              { value: 'signup', label: 'Create account' },
            ]}
          />

          <View style={styles.form}>
            <TextField
              label="Email"
              icon="mail-outline"
              placeholder="you@example.com"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              value={email}
              onChangeText={edit(setEmail)}
            />
            <TextField
              label="Password"
              icon="lock-closed-outline"
              action={
                isSignIn
                  ? {
                      label: 'Forgot password?',
                      onPress: () => {
                        setResetEmail(email);
                        setResetError(undefined);
                        setForgotOpen(true);
                      },
                    }
                  : undefined
              }
              placeholder={isSignIn ? 'Your password' : 'At least 8 characters'}
              secureTextEntry={!showPassword}
              autoComplete={isSignIn ? 'current-password' : 'new-password'}
              textContentType={isSignIn ? 'password' : 'newPassword'}
              value={password}
              onChangeText={edit(setPassword)}
              onSubmitEditing={isSignIn ? handleEmail : undefined}
              trailing={
                <IconButton
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  variant="plain"
                  size={28}
                  color="textMuted"
                  onPress={() => setShowPassword((v) => !v)}
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                />
              }
            />
            {!isSignIn ? (
              <Animated.View entering={FadeInDown.duration(220)} exiting={FadeOut.duration(120)}>
                <TextField
                  label="Confirm password"
                  icon="lock-closed-outline"
                  placeholder="Type it again"
                  secureTextEntry={!showPassword}
                  autoComplete="new-password"
                  value={confirm}
                  onChangeText={edit(setConfirm)}
                  onSubmitEditing={handleEmail}
                />
              </Animated.View>
            ) : null}

            {formError ? (
              <Animated.View
                entering={FadeIn.duration(180)}
                style={[styles.error, { backgroundColor: colors.redTint }]}
                accessibilityLiveRegion="polite"
              >
                <Icon name="alert-circle-outline" size={16} color={colors.red} />
                <Text variant="callout" color="red" style={{ flex: 1 }}>
                  {formError}
                </Text>
              </Animated.View>
            ) : null}

            <Button
              title={isSignIn ? 'Sign in' : 'Create account'}
              size="lg"
              fullWidth
              loading={busy === 'email'}
              disabled={anyBusy && busy !== 'email'}
              onPress={handleEmail}
            />

            <View style={styles.dividerRow}>
              <View style={[styles.hr, { backgroundColor: colors.border }]} />
              <Text variant="footnote" color="textMuted">
                or continue with
              </Text>
              <View style={[styles.hr, { backgroundColor: colors.border }]} />
            </View>

            <Button
              title="Google"
              accessibilityLabel="Continue with Google"
              leading={<GoogleIcon size={20} />}
              variant="secondary"
              size="lg"
              fullWidth
              loading={busy === 'google'}
              disabled={anyBusy && busy !== 'google'}
              onPress={handleGoogle}
            />
          </View>

          <LegalLinks lead="By continuing you agree to" style={styles.legal} />
        </Animated.View>
      </ScrollView>

      <Sheet
        visible={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Reset password"
        subtitle="We'll email you a link to choose a new one."
        footer={<Button title="Send reset link" size="lg" fullWidth loading={resetBusy} onPress={handleReset} />}
      >
        <TextField
          label="Email"
          placeholder="you@example.com"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          value={resetEmail}
          onChangeText={(v) => {
            setResetEmail(v);
            if (resetError) setResetError(undefined);
          }}
          error={resetError}
          autoFocus
        />
      </Sheet>
    </KeyboardAvoidingView>
  );
}


/** Height of the picture area, before the status bar inset. */
const HERO_HEIGHT = 272;
/** How far the form sheet slides up over it. */
const SHEET_OVERLAP = 36;

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, maxWidth: 480, width: '100%', alignSelf: 'center' },
  hero: { paddingHorizontal: GUTTER, justifyContent: 'space-between', overflow: 'hidden' },
  heading: { paddingBottom: SHEET_OVERLAP + SPACE.xl, paddingLeft: SPACE.xs },
  // The form is a full-width sheet with rounded top corners, slid up over the picture.
  sheet: {
    flexGrow: 1,
    marginTop: -SHEET_OVERLAP,
    paddingHorizontal: GUTTER,
    paddingTop: SPACE.xl,
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    gap: SPACE.xl,
  },
  form: { gap: SPACE.lg },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md },
  hr: { flex: 1, height: StyleSheet.hairlineWidth * 2 },
  error: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACE.sm,
    paddingVertical: SPACE.sm + 2,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.sm,
  },
  // Pinned to the bottom of the sheet on tall screens.
  legal: { marginTop: 'auto', paddingHorizontal: SPACE.xl },
});
