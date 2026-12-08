import { StyleSheet } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { Text } from '../ui';
import { LEGAL } from '../../constants/legal';

/**
 * "<lead> our Terms and Privacy Policy." with both opening in the in-app
 * browser. Shared by sign-in and the AI consent screen (QA F-06). A link whose
 * URL isn't configured (EXPO_PUBLIC_TERMS_URL / EXPO_PUBLIC_PRIVACY_URL) reads
 * as plain text rather than a link that does nothing.
 */
export function LegalLinks({ lead, style }: { lead: string; style?: object }) {
  const link = (title: string, url: string | undefined) =>
    url ? (
      <Text
        variant="caption"
        color="textSecondary"
        accessibilityRole="link"
        accessibilityHint="Opens in the browser"
        style={styles.link}
        onPress={() => WebBrowser.openBrowserAsync(url)}
      >
        {title}
      </Text>
    ) : (
      title
    );

  return (
    <Text variant="caption" color="textMuted" align="center" style={style}>
      {lead} our {link('Terms', LEGAL.termsUrl)} and {link('Privacy Policy', LEGAL.privacyUrl)}.
    </Text>
  );
}

const styles = StyleSheet.create({
  link: { textDecorationLine: 'underline' },
});
