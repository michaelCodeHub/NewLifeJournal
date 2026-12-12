import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, ListRenderItem, Platform, StyleSheet, View } from 'react-native';
import { keyboardAvoidBehavior } from '../../../hooks/useKeyboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../../context/AuthContext';
import { useSubscription } from '../../../context/SubscriptionContext';
import { Theme, useTheme, useThemedStyles, GUTTER, RADIUS, SPACE } from '../../../context/ThemeContext';
import PremiumGate from '../../../components/PremiumGate';
import {
  Button,
  ConfirmSheet,
  EmptyState,
  Screen,
  ScreenState,
  Skeleton,
  Text,
  TextField,
  useToast,
} from '../../../components/ui';
import { PersonAvatar, timeAgo } from '../../../components/community/shared';
import { MoreMenuButton, type ModerationAction } from '../../../components/community/MoreMenuButton';
import { ModerationSheets, type ModerationRequest } from '../../../components/community/ModerationSheets';
import { hiddenKey, useCommunitySafety } from '../../../components/community/useCommunitySafety';
import { useCommentThread } from '../../../components/community/useCommentThread';
import { communityCopy } from '../../../components/community/copy';
import { useBabyMode } from '../../../hooks/useBabyMode';
import {
  addComment,
  COMMENT_MAX_LENGTH,
  deleteComment,
  subscribeToPost,
  type CommunityPost,
  type PostComment,
} from '../../../services/firebase/communityService';
import { trackEvent } from '../../../services/monitoring/analytics';

/**
 * A post's comments on their own page (from Community → a post's comment
 * button). The post is shown on top, the thread loads a page at a time
 * ("Show earlier comments"), and new comments appear live.
 */
export default function CommentsScreen() {
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const router = useRouter();
  const { user, userProfile } = useAuth();
  const copy = communityCopy(useBabyMode());
  const { isPremium } = useSubscription();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const toast = useToast();
  const insets = useSafeAreaInsets();

  const me = useMemo(
    () => ({
      id: user?.uid ?? '',
      name: userProfile?.name ?? user?.displayName ?? 'Anonymous',
      photo: userProfile?.picture ?? user?.photoURL ?? null,
    }),
    [user?.uid, user?.displayName, user?.photoURL, userProfile?.name, userProfile?.picture]
  );
  const { blocked, hidden, hide } = useCommunitySafety(me.id, isPremium);

  // undefined = loading, null = deleted / not found.
  const [post, setPost] = useState<CommunityPost | null | undefined>(undefined);
  useEffect(() => {
    if (!postId || !isPremium) return;
    return subscribeToPost(postId, setPost, () => setPost(null));
  }, [postId, isPremium]);

  const { comments, hasOlder, loadingOlder, loadOlder, error } = useCommentThread(isPremium ? postId : undefined);
  const visible = useMemo(
    () =>
      comments && postId
        ? comments.filter((c) => !blocked.has(c.userId) && !hidden.has(hiddenKey.comment(postId, c.id)))
        : comments,
    [comments, blocked, hidden, postId]
  );

  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [toDelete, setToDelete] = useState<PostComment | null>(null);
  const [moderation, setModeration] = useState<ModerationRequest | null>(null);

  const send = async () => {
    const body = text.trim();
    if (!postId || !body || sending) return;
    setSending(true);
    try {
      await addComment(postId, me.id, me.name, me.photo, body);
      trackEvent('community_comment_added');
      setText('');
    } catch {
      toast.show('Could not post comment', 'error');
    } finally {
      setSending(false);
    }
  };

  const openMenu = useCallback(
    (c: PostComment, action?: ModerationAction) => {
      if (!postId) return;
      setModeration({
        target: { type: 'comment', postId, commentId: c.id },
        authorId: c.userId,
        authorName: c.authorName || 'Anonymous',
        isOwner: c.userId === me.id,
        action,
      });
    },
    [postId, me.id]
  );

  const renderComment = useCallback<ListRenderItem<PostComment>>(
    ({ item: c }) => (
      <View style={styles.comment}>
        <PersonAvatar photo={c.authorPhoto} name={c.authorName} size={32} />
        <View style={styles.bubble}>
          <View style={styles.bubbleHeader}>
            <Text variant="calloutMedium" numberOfLines={1} style={{ flexShrink: 1 }}>
              {c.authorName || 'Anonymous'}
            </Text>
            <Text variant="caption" color="textMuted" style={{ flex: 1 }}>
              {timeAgo(c.createdAt)}
            </Text>
            <MoreMenuButton
              isOwner={c.userId === me.id}
              noun="comment"
              authorName={c.authorName || 'Anonymous'}
              size={24}
              iconSize={16}
              onSelect={(action) => openMenu(c, action)}
              accessibilityLabel={`More options for ${c.authorName || 'Anonymous'}'s comment`}
            />
          </View>
          <Text variant="callout" selectable>
            {c.content}
          </Text>
        </View>
      </View>
    ),
    [styles, me.id, openMenu]
  );

  if (!isPremium) {
    return (
      <PremiumGate
        title="Community"
        description={copy.gate}
        icon="people"
        preview={copy.preview}
      >
        {null}
      </PremiumGate>
    );
  }

  if (post === null) {
    return (
      <Screen scroll={false} header={{ variant: 'bar', title: 'Comments' }}>
        <ScreenState
          icon="chatbubbles-outline"
          title="This post isn't available"
          body="It may have been deleted."
          action={<Button title="Back to Community" variant="secondary" onPress={() => router.back()} />}
        />
      </Screen>
    );
  }

  const count = Math.max(0, post?.commentsCount ?? comments?.length ?? 0);

  const header = (
    <View style={styles.header}>
      {post ? (
        <View style={styles.original}>
          <View style={styles.originalAuthor}>
            <PersonAvatar photo={post.authorPhoto} name={post.authorName} size={32} />
            <View style={{ flex: 1 }}>
              <Text variant="calloutMedium" numberOfLines={1}>
                {post.authorName || 'Anonymous'}
              </Text>
              <Text variant="caption" color="textMuted">
                {timeAgo(post.createdAt)}
              </Text>
            </View>
          </View>
          <Text variant="body" selectable>
            {post.content}
          </Text>
        </View>
      ) : (
        <View style={[styles.original, { gap: SPACE.sm }]}>
          <Skeleton width="40%" height={12} />
          <Skeleton width="90%" height={12} />
        </View>
      )}
      <Text variant="footnote" color="textSecondary">
        {count} {count === 1 ? 'comment' : 'comments'}
      </Text>
      {hasOlder ? (
        <Button
          title="Show earlier comments"
          variant="ghost"
          size="sm"
          loading={loadingOlder}
          onPress={loadOlder}
          accessibilityLabel="Show earlier comments"
        />
      ) : null}
    </View>
  );

  const empty =
    visible === null ? (
      <View style={{ gap: SPACE.md }}>
        {[0, 1].map((i) => (
          <View key={i} style={styles.comment}>
            <Skeleton width={32} height={32} radius={16} />
            <View style={{ flex: 1, gap: SPACE.xs }}>
              <Skeleton width="40%" height={12} />
              <Skeleton width="85%" height={12} />
            </View>
          </View>
        ))}
      </View>
    ) : error ? (
      <EmptyState icon="cloud-offline-outline" title="Couldn't load comments" body="Check your connection and try again." />
    ) : (
      <EmptyState icon="chatbubble-ellipses-outline" title="No comments yet" body="Be the first to reply." />
    );

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={keyboardAvoidBehavior()}
    >
      <Screen
        scroll={false}
        header={{ variant: 'bar', title: 'Comments' }}
        footer={
          <View style={[styles.composer, { paddingBottom: insets.bottom + SPACE.sm }]}>
            <View style={{ flex: 1 }}>
              <TextField
                placeholder="Add a comment…"
                value={text}
                onChangeText={setText}
                maxLength={COMMENT_MAX_LENGTH}
                returnKeyType="send"
                onSubmitEditing={send}
                blurOnSubmit={false}
                accessibilityLabel="Comment text"
              />
            </View>
            <Button title="Send" loading={sending} disabled={!text.trim()} onPress={send} />
          </View>
        }
      >
        <FlatList
          data={visible ?? []}
          keyExtractor={(c) => c.id}
          renderItem={renderComment}
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
          ItemSeparatorComponent={Separator}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          showsVerticalScrollIndicator={false}
        />
      </Screen>

      <ModerationSheets
        request={moderation}
        userId={me.id}
        onDone={() => setModeration(null)}
        onDelete={(req) => {
          if (req.target.type !== 'comment') return;
          const id = req.target.commentId;
          const c = comments?.find((x) => x.id === id);
          if (c) setToDelete(c);
        }}
        onReported={(target) => {
          if (target.type === 'comment') hide(hiddenKey.comment(target.postId, target.commentId));
        }}
      />

      <ConfirmSheet
        visible={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Delete this comment?"
        body="It will be removed for everyone."
        onConfirm={async () => {
          if (!toDelete || !postId) return;
          try {
            await deleteComment(postId, toDelete.id);
            toast.show('Comment deleted');
          } catch {
            toast.show('Could not delete comment', 'error');
          }
        }}
      />
    </KeyboardAvoidingView>
  );
}

function Separator() {
  return <View style={{ height: SPACE.md }} />;
}

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    list: { paddingHorizontal: GUTTER, paddingTop: SPACE.lg, paddingBottom: SPACE.xl },
    header: { gap: SPACE.md, marginBottom: SPACE.md },
    original: {
      gap: SPACE.sm,
      padding: SPACE.md,
      borderRadius: RADIUS.md,
      borderWidth: StyleSheet.hairlineWidth * 2,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    originalAuthor: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
    comment: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.sm },
    bubble: {
      flex: 1,
      gap: 2,
      paddingHorizontal: SPACE.md,
      paddingVertical: SPACE.sm,
      borderRadius: RADIUS.md,
      backgroundColor: colors.surfaceSecondary,
    },
    bubbleHeader: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, minHeight: 24 },
    composer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACE.sm,
      paddingHorizontal: GUTTER,
      paddingTop: SPACE.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
      backgroundColor: colors.background,
    },
  });
