import { memo, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardVisible } from '../../hooks/useKeyboard';
import { Icon, IconName } from '../ui/Icon';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { Theme, useTheme, useThemedStyles, RADIUS, SPACE, GUTTER, TYPE, elevation } from '../../context/ThemeContext';
import { IconButton, PressableScale, Text } from '../ui';
import type { PickedAttachment } from '../../context/ChatbotContext';
import type { ChatScope } from '../../services/firebase/chatbotService';

export const MAX_ATTACHMENTS = 3;
const MAX_LENGTH = 500;

export interface ComposerProps {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  onAttach: () => void;
  onRemoveAttachment: (index: number) => void;
  attachments: PickedAttachment[];
  sending: boolean;
  canSend: boolean;
  /** Whose chat it is; sets the placeholder. */
  kind?: ChatScope['kind'];
}

export const COMPOSER_PLACEHOLDER: Record<ChatScope['kind'], string> = {
  pregnancies: 'Ask about your pregnancy…',
  babies: 'Ask about your baby…',
};

/* ------------------------------------------------------ AttachmentPreview */

const AttachmentPreview = memo(function AttachmentPreview({
  attachment,
  index,
  onRemove,
}: {
  attachment: PickedAttachment;
  index: number;
  onRemove: (index: number) => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} style={styles.preview}>
      {attachment.type === 'image' ? (
        <Image source={{ uri: attachment.uri }} style={styles.previewTile} contentFit="cover" transition={200} />
      ) : (
        <View style={[styles.previewTile, styles.previewDoc]}>
          <Icon name="document-text-outline" size={20} color={colors.primaryDark} />
          <Text variant="caption" color="textSecondary" numberOfLines={1} style={styles.previewName}>
            {attachment.name}
          </Text>
        </View>
      )}
      <PressableScale
        onPress={() => onRemove(index)}
        scaleTo={0.88}
        hitSlop={10}
        accessibilityLabel={`Remove ${attachment.name}`}
        style={styles.remove}
      >
        <Icon name="close" size={12} color={colors.background} />
      </PressableScale>
    </Animated.View>
  );
});

/* --------------------------------------------------------------- Composer */

/**
 * Pinned message composer: attachment previews, an auto-growing input between
 * the attach and send buttons, and the medical disclaimer underneath.
 */
export function Composer({
  value,
  onChangeText,
  onSend,
  onAttach,
  onRemoveAttachment,
  attachments,
  sending,
  canSend,
  kind = 'pregnancies',
}: ComposerProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [focused, setFocused] = useState(false);
  // Ask is full screen (no tab bar below): clear the home indicator / gesture bar —
  // except while the keyboard is up, when the composer sits right on top of it.
  const insets = useSafeAreaInsets();
  const keyboardUp = useKeyboardVisible();
  const nearLimit = value.length > MAX_LENGTH - 60;

  return (
    <View style={[styles.root, { paddingBottom: SPACE.sm + (keyboardUp ? 0 : insets.bottom) }]}>
      {attachments.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.previews}
          keyboardShouldPersistTaps="handled"
        >
          {attachments.map((att, i) => (
            <AttachmentPreview key={`${att.uri}-${i}`} attachment={att} index={i} onRemove={onRemoveAttachment} />
          ))}
        </ScrollView>
      ) : null}

      <View style={[styles.row, focused && styles.rowFocused]}>
        <IconButton
          name="camera-outline"
          variant="plain"
          size={SEND}
          color="textPrimary"
          onPress={onAttach}
          disabled={sending || attachments.length >= MAX_ATTACHMENTS}
          accessibilityLabel="Add attachment"
        />
        <View style={styles.inputWrap}>
          <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder={COMPOSER_PLACEHOLDER[kind]}
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.primaryDark}
            multiline
            maxLength={MAX_LENGTH}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            accessibilityLabel="Message"
            accessibilityHint="Type your question for the assistant"
            style={[styles.input, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
            // Web only: a textarea starts two lines tall.
            {...(Platform.OS === 'web' ? { rows: 1 } : {})}
          />
          {nearLimit ? (
            <Text variant="caption" color="textMuted" tabular style={styles.counter}>
              {MAX_LENGTH - value.length}
            </Text>
          ) : null}
        </View>
        <PressableScale
          onPress={onSend}
          disabled={!canSend}
          scaleTo={0.9}
          haptic="medium"
          accessibilityLabel={sending ? 'Sending message' : 'Send message'}
          accessibilityState={{ disabled: !canSend, busy: sending }}
          style={[styles.send, canSend || sending ? styles.sendActive : styles.sendIdle]}
        >
          {sending ? (
            <ActivityIndicator size="small" color={colors.onRose} />
          ) : (
            <Icon name="arrow-up" size={20} color={canSend ? colors.onRose : colors.textMuted} />
          )}
        </PressableScale>
      </View>

      <Text variant="caption" color="textMuted" align="center" style={styles.disclaimer}>
        Not medical advice. In an emergency, call your doctor or local emergency number.
      </Text>
    </View>
  );
}

/* ----------------------------------------------------------------- Styles */

const SEND = 44;

const makeStyles = ({ colors, isDark }: Theme) =>
  StyleSheet.create({
    root: {
      backgroundColor: colors.background,
      paddingTop: SPACE.sm,
      paddingBottom: SPACE.sm,
      gap: SPACE.sm,
    },
    previews: { paddingHorizontal: GUTTER, paddingTop: SPACE.xs + 2, gap: SPACE.md },
    preview: { position: 'relative' },
    previewTile: {
      width: 60,
      height: 60,
      borderRadius: RADIUS.md,
      borderWidth: StyleSheet.hairlineWidth * 2,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSecondary,
    },
    previewDoc: { alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: SPACE.xs },
    previewName: { maxWidth: 52 },
    remove: {
      position: 'absolute',
      top: -6,
      right: -6,
      width: 20,
      height: 20,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.textPrimary,
      borderWidth: 1.5,
      borderColor: colors.background,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: SPACE.xs,
      marginHorizontal: GUTTER,
      padding: SPACE.xs + 2,
      borderRadius: (SEND + SPACE.md) / 2,
      borderWidth: 1.5,
      borderColor: isDark ? colors.border : colors.surface,
      backgroundColor: colors.surface,
      ...elevation(isDark, 1),
    },
    rowFocused: { borderColor: colors.textPrimary },
    inputWrap: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'flex-end',
      minHeight: SEND,
      paddingHorizontal: SPACE.xs,
    },
    input: {
      flex: 1,
      ...TYPE.body,
      color: colors.textPrimary,
      maxHeight: 120,
      paddingVertical: Platform.OS === 'ios' ? 12 : 10,
      textAlignVertical: 'center',
    },
    counter: { marginLeft: SPACE.xs, marginBottom: 14 },
    send: {
      width: SEND,
      height: SEND,
      borderRadius: SEND / 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sendActive: { backgroundColor: colors.primary },
    sendIdle: { backgroundColor: colors.surfaceTertiary },
    disclaimer: { paddingHorizontal: GUTTER },
  });
