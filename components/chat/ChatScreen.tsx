import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useOpenPaywall } from '../../hooks/useOpenPaywall';
import {
  AccessibilityInfo,
  FlatList,
  KeyboardAvoidingView,
  ListRenderItem,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { markdownToPlainText } from '../../lib/markdown';
import { keyboardAvoidBehavior } from '../../hooks/useKeyboard';
import { useRouter } from 'expo-router';
import { Icon, IconName } from '../ui/Icon';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useChatbot, PickedAttachment } from '../../context/ChatbotContext';
import { usePregnancy } from '../../context/PregnancyContext';
import { useBaby } from '../../context/BabyContext';
import { useAuth } from '../../context/AuthContext';
import { BABY_MODE_ENABLED } from '../../constants/features';
import { dayOfLife } from '../../lib/baby';
import { symptomTitle } from '../../lib/journal';
import { trackEvent } from '../../services/monitoring/analytics';
import { Theme, useTheme, useThemedStyles, GUTTER, RADIUS, SPACE } from '../../context/ThemeContext';
import type { ChatMessage } from '../../types/chatbot';
import {
  Button,
  Card,
  ConfirmSheet,
  HeaderAction,
  ListRow,
  Screen,
  ScreenState,
  Sheet,
  Text,
  useToast,
} from '../ui';
import { LiveReply, MessageBubble } from './MessageBubble';
import { Composer, MAX_ATTACHMENTS } from './Composer';
import { ChatEmptyState, getBabySuggestions } from './ChatEmptyState';
import { AiConsent } from './AiConsent';
import { setConsent, useConsent } from '../../services/monitoring/consent';
import { firstNameOf, personName } from '../../lib/personName';

// Lazy imports to avoid crash when native modules aren't built yet
const getImagePicker = () => require('expo-image-picker') as typeof import('expo-image-picker');
const getDocumentPicker = () => require('expo-document-picker') as typeof import('expo-document-picker');

/** Native pickers can't present while the sheet's modal is still dismissing (iOS). */
const PICKER_DELAY_MS = 500;

/** Shown until the conversation starts. */
const ASK_HILLS = { tone: 'plum', height: 400 } as const;

const keyExtractor = (m: ChatMessage, i: number) =>
  m.timestamp?.toMillis ? `${m.role}-${m.timestamp.toMillis()}` : m.id || `message-${i}`;

/**
 * A message in the list. Messages that arrive while the screen is open fade in
 * (your question as you send it); history and the assistant's saved reply,
 * which takes over from the live reply in place, appear without animation.
 */
const ChatRow = memo(function ChatRow({ message, animate }: { message: ChatMessage; animate: boolean }) {
  if (!animate) return <MessageBubble message={message} />;
  return (
    <Animated.View entering={FadeIn.duration(220)}>
      <MessageBubble message={message} />
    </Animated.View>
  );
});

/** Inverted chat: keep the newest message in view while a reply grows, unless you've scrolled up to read. */
const KEEP_LATEST_IN_VIEW = { minIndexForVisible: 0, autoscrollToTopThreshold: 48 } as const;

/**
 * The "Ask" tab, shared by pregnancy and baby mode. ChatbotContext decides
 * where the conversation lives; this screen only changes its wording.
 */
export default function ChatScreen() {
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { mode, messages, loading, sending, reply, error, sendMessage, clearError, clearHistory, isPremium, aiMessageLimit, aiMessagesRemaining } =
    useChatbot();
  const { pregnancy, symptoms, getCurrentWeek } = usePregnancy();
  const { baby } = useBaby();
  const { user, userProfile } = useAuth();
  const babyMode = BABY_MODE_ENABLED && userProfile?.currentMode === 'baby';
  // Whose chat this is (ChatScope); until the scope resolves, use the profile's mode.
  const scopeKind = (mode ?? (babyMode ? 'baby' : 'pregnancy')) === 'baby' ? 'babies' : 'pregnancies';
  const consent = useConsent();

  const [inputText, setInputText] = useState('');
  const [attachments, setAttachments] = useState<PickedAttachment[]>([]);
  const [attachOpen, setAttachOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const week = getCurrentWeek() || 1;
  const firstName = firstNameOf(
    personName({ profileName: userProfile?.name, motherName: pregnancy?.motherName, displayName: user?.displayName })
  );
  const babyAge = baby ? dayOfLife(baby.birthDate.toDate()) - 1 : 0;

  // Inverted list: newest message first, so the conversation is anchored to the composer.
  const data = useMemo(() => [...messages].reverse(), [messages]);

  // The list is inverted, so offset 0 is the newest message. Follow new messages and
  // the growing reply while you're at (or near) the bottom; if you've scrolled up to
  // read, leave you there — except right after you send, which always jumps down.
  const nearBottom = useRef(true);
  const onListScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    nearBottom.current = e.nativeEvent.contentOffset.y < 120;
  }, []);
  const scrollToLatest = useCallback((animated = true) => {
    listRef.current?.scrollToOffset({ offset: 0, animated });
  }, []);
  const newest = messages[messages.length - 1];
  const newestKey = newest ? keyExtractor(newest, messages.length - 1) : null;
  const announced = useRef<string | null>(null);
  useEffect(() => {
    if (!newest || !newestKey) return;
    if (newest.role === 'user' || nearBottom.current) {
      // After the new row is laid out.
      requestAnimationFrame(() => scrollToLatest());
    }
    // Screen readers: say the reply once it has arrived (not for history loading in).
    const isNew = seen.current !== null && !seen.current.has(newestKey);
    if (newest.role === 'assistant' && isNew && announced.current !== newestKey && !newest.metadata?.error) {
      announced.current = newestKey;
      AccessibilityInfo.announceForAccessibility(`Assistant replied. ${markdownToPlainText(newest.content)}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newestKey]);
  // While the reply streams in, keep it in view if you're following along.
  const replyText = reply?.state === 'streaming' ? reply.text : '';
  useEffect(() => {
    if (reply && nearBottom.current) scrollToLatest(false);
  }, [reply?.state, replyText.length > 0, Math.floor(replyText.length / 120), scrollToLatest]); // eslint-disable-line react-hooks/exhaustive-deps

  // Messages already there when the conversation loaded don't animate in.
  const seen = useRef<Set<string> | null>(null);
  if (seen.current === null && !loading) seen.current = new Set(messages.map(keyExtractor));
  const renderMessage = useCallback<ListRenderItem<ChatMessage>>(({ item, index }) => {
    const key = keyExtractor(item, index);
    const known = seen.current?.has(key) ?? true;
    seen.current?.add(key);
    return <ChatRow message={item} animate={!known && item.role === 'user'} />;
  }, []);

  /* ------------------------------------------------------------ attachments */

  const addAttachments = useCallback((next: PickedAttachment[]) => {
    setAttachments((prev) => [...prev, ...next].slice(0, MAX_ATTACHMENTS));
  }, []);

  const afterSheetCloses = useCallback((run: () => Promise<void>) => {
    setAttachOpen(false);
    setTimeout(run, PICKER_DELAY_MS);
  }, []);

  const pickFromGallery = useCallback(() => {
    afterSheetCloses(async () => {
      try {
        const picker = getImagePicker();
        const result = await picker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.7,
          allowsMultipleSelection: true,
          selectionLimit: MAX_ATTACHMENTS,
        });
        if (!result.canceled && result.assets.length > 0) {
          addAttachments(
            result.assets.map((asset: any, i: number) => ({
              uri: asset.uri,
              name: asset.fileName || `photo_${Date.now()}_${i}.jpg`,
              mimeType: asset.mimeType || 'image/jpeg',
              type: 'image' as const,
            }))
          );
        }
      } catch {
        toast.show('Photo library needs a development build', 'error');
      }
    });
  }, [afterSheetCloses, addAttachments, toast]);

  const pickFromCamera = useCallback(() => {
    afterSheetCloses(async () => {
      try {
        const picker = getImagePicker();
        const { status } = await picker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          toast.show('Camera access is needed to take photos', 'error');
          return;
        }
        const result = await picker.launchCameraAsync({ quality: 0.7 });
        if (!result.canceled && result.assets.length > 0) {
          const asset = result.assets[0];
          addAttachments([
            {
              uri: asset.uri,
              name: asset.fileName || `camera_${Date.now()}.jpg`,
              mimeType: asset.mimeType || 'image/jpeg',
              type: 'image',
            },
          ]);
        }
      } catch {
        toast.show('Camera needs a development build', 'error');
      }
    });
  }, [afterSheetCloses, addAttachments, toast]);

  const pickDocument = useCallback(() => {
    afterSheetCloses(async () => {
      try {
        const docPicker = getDocumentPicker();
        const result = await docPicker.getDocumentAsync({
          type: ['image/*', 'application/pdf'],
          multiple: true,
        });
        if (!result.canceled && result.assets.length > 0) {
          addAttachments(
            result.assets.map((asset: any) => ({
              uri: asset.uri,
              name: asset.name,
              mimeType: asset.mimeType || 'application/octet-stream',
              type: (asset.mimeType?.startsWith('image/') ? 'image' : 'document') as 'image' | 'document',
            }))
          );
        }
      } catch {
        toast.show('Document picker needs a development build', 'error');
      }
    });
  }, [afterSheetCloses, addAttachments, toast]);

  const removeAttachment = useCallback((index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  }, []);

  /* ---------------------------------------------------------------- sending */

  const handleSend = useCallback(
    async (overrideText?: string) => {
      const baseText = overrideText ?? inputText;
      if ((!baseText.trim() && attachments.length === 0) || sending) return;

      const messageText = baseText.trim();
      const currentAttachments = [...attachments];
      setInputText('');
      setAttachments([]);
      listRef.current?.scrollToOffset({ offset: 0, animated: true });

      await sendMessage(
        messageText || 'What do you see in this image?',
        currentAttachments.length > 0 ? currentAttachments : undefined
      );
    },
    [inputText, attachments, sending, sendMessage]
  );

  const onComposerSend = useCallback(() => {
    handleSend();
  }, [handleSend]);

  const onSuggestion = useCallback(
    (text: string) => {
      if (sending) return;
      trackEvent('suggested_prompt_tapped');
      handleSend(text);
    },
    [handleSend, sending]
  );

  const canSend = (inputText.trim().length > 0 || attachments.length > 0) && !sending;
  const limitReached = !isPremium && aiMessagesRemaining <= 0;
  const openPaywall = useOpenPaywall(limitReached ? 'ai_limit' : 'chat');

  /* ---------------------------------------------------------------- states */

  if (loading || !consent.loaded) return <ScreenState loading />;
  if (!consent.ai) {
    return (
      <Screen scroll={false} header={{ variant: 'bar', title: 'Ask' }} hills={ASK_HILLS}>
        <AiConsent
          kind={scopeKind}
          onAgree={() => {
            setConsent({ ai: true });
            trackEvent('ai_consent_given', { mode: babyMode ? 'baby' : 'pregnancy' });
          }}
        />
      </Screen>
    );
  }
  if (babyMode && !baby) {
    return (
      <Screen scroll={false} header={{ variant: 'bar', title: 'Ask' }}>
        <ScreenState
          icon="happy-outline"
          title="Add your baby"
          body="Set up your baby's profile so the assistant can tailor answers to their age."
          action={<Button title="Add baby" onPress={() => router.push('/(onboarding)/create-baby')} />}
        />
      </Screen>
    );
  }
  if (!babyMode && !pregnancy) {
    return (
      <Screen scroll={false} header={{ variant: 'bar', title: 'Ask' }}>
        <ScreenState
          icon="leaf-outline"
          title="No active pregnancy"
          body="Set up your pregnancy so the assistant can tailor answers to your week."
          action={<Button title="Set up pregnancy" onPress={() => router.push('/(onboarding)/create-pregnancy')} />}
        />
      </Screen>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior={keyboardAvoidBehavior()}
    >
      <Screen
        scroll={false}
        hills={messages.length === 0 && !sending ? ASK_HILLS : undefined}
        header={{
          variant: 'bar',
          title: 'Ask',
          right:
            messages.length > 0 ? (
              <HeaderAction name="trash-outline" onPress={() => setConfirmClear(true)} accessibilityLabel="Clear chat history" />
            ) : undefined,
        }}
        footer={
          <View>
            {error ? (
              <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} style={styles.error}>
                <Icon name="alert-circle" size={20} color={colors.red} style={styles.errorIcon} />
                <Text variant="footnote" color="red" style={styles.errorText}>
                  {error}
                </Text>
                {limitReached ? <Button title="Upgrade" size="sm" variant="tinted" onPress={openPaywall} /> : null}
                <Button title="Dismiss" size="sm" variant="ghost" onPress={clearError} />
              </Animated.View>
            ) : null}
            <Composer
              value={inputText}
              onChangeText={setInputText}
              onSend={onComposerSend}
              onAttach={() => setAttachOpen(true)}
              onRemoveAttachment={removeAttachment}
              attachments={attachments}
              sending={sending}
              canSend={canSend}
              kind={scopeKind}
            />
          </View>
        }
      >
        {!isPremium ? (
          <Pressable
            onPress={openPaywall}
            accessibilityRole="button"
            accessibilityLabel={`${aiMessagesRemaining} of ${aiMessageLimit} free messages left this month. Upgrade`}
            style={({ pressed }) => [
              styles.usage,
              { backgroundColor: pressed ? colors.surfaceSecondary : colors.surface, borderColor: colors.border },
            ]}
          >
            <Icon name="sparkles" size={14} color={colors.gold} />
            <Text variant="footnote" color="textSecondary" numberOfLines={1}>
              <Text variant="footnote" color="textPrimary" tabular>
                {aiMessagesRemaining}
              </Text>{' '}
              free {aiMessagesRemaining === 1 ? 'message' : 'messages'} left
            </Text>
            {aiMessagesRemaining <= 1 ? (
              <Text variant="footnote" color="primary" style={styles.usageCta}>
                · Get Plus
              </Text>
            ) : null}
          </Pressable>
        ) : null}

        {messages.length === 0 && !sending ? (
          <ChatEmptyState
            week={week}
            name={firstName}
            disabled={sending}
            onSuggestion={onSuggestion}
            latestSymptom={symptoms[0] && symptomTitle(symptoms[0]) !== 'Other' ? symptomTitle(symptoms[0]) : undefined}
            {...(babyMode && baby
              ? {
                  title: `${baby.name}'s companion`,
                  intro: 'Ask about feeding, sleep, diapers, growth or your own recovery.',
                  suggestions: getBabySuggestions(babyAge),
                }
              : {})}
          />
        ) : (
          <FlatList
            ref={listRef}
            inverted
            data={data}
            keyExtractor={keyExtractor}
            renderItem={renderMessage}
            ListHeaderComponent={reply ? <LiveReply text={reply.state === 'streaming' ? reply.text : ''} /> : undefined}
            maintainVisibleContentPosition={KEEP_LATEST_IN_VIEW}
            onScroll={onListScroll}
            scrollEventThrottle={64}
            accessibilityLabel="Conversation"
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            showsVerticalScrollIndicator={false}
            initialNumToRender={12}
            maxToRenderPerBatch={10}
            windowSize={11}
          />
        )}
      </Screen>

      <ConfirmSheet
        visible={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Clear chat history?"
        body="Every message and attached photo in this conversation will be deleted. This can't be undone."
        confirmLabel="Clear history"
        icon="trash-outline"
        onConfirm={async () => {
          try {
            await clearHistory();
            toast.show('Chat history cleared');
          } catch {
            toast.show("Couldn't clear the chat. Check your connection and try again.", 'error');
          }
        }}
      />

      <Sheet visible={attachOpen} onClose={() => setAttachOpen(false)} title="Add attachment" subtitle="Up to 3 photos or files">
        <Card padded={false}>
          <ListRow
            icon="camera-outline"
            title="Take photo"
            subtitle="Use your camera"
            onPress={pickFromCamera}
            chevron={false}
          />
          <ListRow
            icon="images-outline"
            title="Photo library"
            subtitle="Choose from your gallery"
            onPress={pickFromGallery}
            chevron={false}
          />
          <ListRow
            icon="document-text-outline"
            title="Document"
            subtitle="PDF or image file"
            onPress={pickDocument}
            chevron={false}
            last
          />
        </Card>
      </Sheet>
    </KeyboardAvoidingView>
  );
}

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    flex: { flex: 1 },
    // A small centred pill under the header: informative, not a warning.
    usage: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'center',
      gap: SPACE.xs + 2,
      marginTop: SPACE.xs,
      marginBottom: SPACE.xs,
      paddingVertical: SPACE.xs + 2,
      paddingHorizontal: SPACE.md,
      borderRadius: RADIUS.pill,
      borderWidth: StyleSheet.hairlineWidth,
    },
    usageCta: { fontWeight: '600' },
    listContent: { paddingVertical: SPACE.md },
    error: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACE.xs,
      marginHorizontal: GUTTER,
      marginBottom: SPACE.sm,
      paddingLeft: SPACE.md,
      paddingRight: SPACE.xs,
      paddingVertical: SPACE.xs,
      borderRadius: RADIUS.md,
      backgroundColor: colors.redTint,
    },
    errorIcon: { marginRight: SPACE.xs },
    errorText: { flex: 1, paddingVertical: SPACE.xs },
  });
