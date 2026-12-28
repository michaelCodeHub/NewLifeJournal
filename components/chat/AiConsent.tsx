import { ScrollView, StyleSheet, View } from 'react-native';
import { Theme, useThemedStyles, SPACE, GUTTER } from '../../context/ThemeContext';
import { Button, Card, IconTile, SectionHeader, Text } from '../ui';
import { AskDisc } from './MessageBubble';
import { IconName } from '../ui/Icon';
import type { Tone } from '../ui';
import { LegalLinks } from '../shared/LegalLinks';
import type { ChatScope } from '../../services/firebase/chatbotService';

/** Wording that depends on whose chat it is (the pregnancy's or the baby's). */
export const AI_CONSENT_COPY: Record<ChatScope['kind'], { title: string; personal: string }> = {
  pregnancies: {
    title: 'Your pregnancy assistant',
    personal: 'Your question, pregnancy week and recent journal entries go to our AI provider so answers fit your stage.',
  },
  babies: {
    title: 'Your baby care assistant',
    personal: "Your question, your baby's age and recent logs go to our AI provider so answers fit your baby.",
  },
};

const pointsFor = (kind: ChatScope['kind']): { icon: IconName; tone: Tone; title: string; text: string }[] => [
  {
    icon: 'chatbubble-ellipses-outline',
    tone: 'rose',
    title: 'Personal answers',
    text: AI_CONSENT_COPY[kind].personal,
  },
  {
    icon: 'lock-closed-outline',
    tone: 'plum',
    title: 'Private',
    text: 'Never used for advertising, never sold or shared.',
  },
  {
    icon: 'medkit-outline',
    tone: 'red',
    title: 'Not a doctor',
    text: 'In an emergency, call your local emergency number or your maternity unit.',
  },
];

/**
 * Shown once, before the first question. Uses the same hero as the chat's
 * empty state so agreeing feels like continuing, not switching screens.
 * Agreeing is stored on the device (services/monitoring/consent.ts).
 */
export function AiConsent({ onAgree, kind = 'pregnancies' }: { onAgree: () => void; kind?: ChatScope['kind'] }) {
  const styles = useThemedStyles(makeStyles);
  const points = pointsFor(kind);
  return (
    <View style={styles.flex}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <AskDisc />
          <Text variant="title1" align="center">
            {AI_CONSENT_COPY[kind].title}
          </Text>
          <Text variant="callout" color="textSecondary" align="center" style={styles.heroBody}>
            Ask about symptoms, food, sleep or what comes next, any time of day.
          </Text>
        </View>

        <View>
          <SectionHeader title="Before you start" />
          <Card style={styles.points}>
            {points.map((p) => (
              <View key={p.title} style={styles.point}>
                <IconTile name={p.icon} tone={p.tone} />
                <View style={styles.flex}>
                  <Text variant="bodyMedium">{p.title}</Text>
                  <Text variant="footnote" color="textSecondary">
                    {p.text}
                  </Text>
                </View>
              </View>
            ))}
          </Card>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Button title="Agree and continue" size="lg" fullWidth onPress={onAgree} />
        <LegalLinks lead="By agreeing you accept" style={styles.legal} />
      </View>
    </View>
  );
}

const makeStyles = (_: Theme) =>
  StyleSheet.create({
    flex: { flex: 1 },
    content: { paddingHorizontal: GUTTER, paddingTop: SPACE.sm, paddingBottom: SPACE.xl, gap: SPACE.xxl },
    hero: { alignItems: 'center', gap: SPACE.md, paddingHorizontal: SPACE.lg },
    heroBody: { maxWidth: 320 },
    point: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.md },
    points: { gap: SPACE.lg },
    footer: { paddingHorizontal: GUTTER, paddingTop: SPACE.md, paddingBottom: SPACE.lg, gap: SPACE.md },
    legal: { paddingHorizontal: SPACE.lg },
  });
