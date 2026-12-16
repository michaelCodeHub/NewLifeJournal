import { StyleSheet } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { ListRow, Text } from '../ui';
import { LEGAL } from '../../constants/legal';

/**
 * The Terms and the Privacy Policy, everywhere the app names them: sign-in, AI
 * consent, the paywall and Profile (QA F-06 / F-06b). Every screen reads the
 * URLs from constants/legal.ts and always names both documents. A document whose
 * URL isn't configured (EXPO_PUBLIC_TERMS_URL / EXPO_PUBLIC_PRIVACY_URL) reads as
 * plain text rather than a link that does nothing. A production build fails
 * without them (config/legalGuard.js), so that only happens in dev and preview.
 */

const DOCS = {
  terms: { title: 'Terms', rowTitle: 'Terms of service', url: () => LEGAL.termsUrl, icon: 'document-text-outline' },
  privacy: { title: 'Privacy Policy', rowTitle: 'Privacy policy', url: () => LEGAL.privacyUrl, icon: 'shield-checkmark-outline' },
} as const;
type Doc = keyof typeof DOCS;

/** One document's name inside a caption: an underlined link when its URL is set. */
export function LegalLink({ doc }: { doc: Doc }) {
  const { title, url } = DOCS[doc];
  const href = url();
  if (!href) return <>{title}</>;
  return (
    <Text
      variant="caption"
      color="textSecondary"
      accessibilityRole="link"
      accessibilityHint="Opens in the browser"
      style={styles.link}
      onPress={() => WebBrowser.openBrowserAsync(href)}
    >
      {title}
    </Text>
  );
}

/** "<lead> our Terms and Privacy Policy." Used by sign-in and the AI consent screen. */
export function LegalLinks({ lead, style }: { lead: string; style?: object }) {
  return (
    <Text variant="caption" color="textMuted" align="center" style={style}>
      {lead} our <LegalLink doc="terms" /> and <LegalLink doc="privacy" />.
    </Text>
  );
}

/** A settings row for one document (Profile). Hidden when its URL isn't set: a row that does nothing reads as broken. */
export function LegalRow({ doc, last }: { doc: Doc; last?: boolean }) {
  const { rowTitle, url, icon } = DOCS[doc];
  const href = url();
  if (!href) return null;
  return (
    <ListRow
      icon={icon}
      tone="neutral"
      title={rowTitle}
      last={last}
      onPress={() => WebBrowser.openBrowserAsync(href)}
    />
  );
}

const styles = StyleSheet.create({
  link: { textDecorationLine: 'underline' },
});
