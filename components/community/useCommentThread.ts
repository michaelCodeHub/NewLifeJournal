import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DocumentSnapshot } from 'firebase/firestore';
import {
  fetchOlderComments,
  subscribeToRecentComments,
  type PostComment,
} from '../../services/firebase/communityService';

/**
 * A post's comments, a page at a time: the newest page is live (new comments
 * appear as they're posted) and older pages load on request. Oldest first.
 */
export function useCommentThread(postId: string | undefined) {
  const [recent, setRecent] = useState<PostComment[] | null>(null);
  const [older, setOlder] = useState<PostComment[]>([]);
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState(false);
  const cursor = useRef<DocumentSnapshot | null>(null);

  useEffect(() => {
    setRecent(null);
    setOlder([]);
    setHasOlder(false);
    setError(false);
    cursor.current = null;
    if (!postId) return;
    let first = true;
    return subscribeToRecentComments(
      postId,
      (page) => {
        setRecent(page.comments);
        // Only the first answer sets where older pages start; later live
        // updates don't move it (older pages may already be loaded).
        if (first) {
          first = false;
          cursor.current = page.cursor;
          setHasOlder(page.hasOlder);
        }
      },
      () => setError(true)
    );
  }, [postId]);

  const loadOlder = useCallback(async () => {
    if (!postId || !cursor.current || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const page = await fetchOlderComments(postId, cursor.current);
      cursor.current = page.cursor;
      setOlder((prev) => [...page.comments, ...prev]);
      setHasOlder(page.hasOlder);
    } catch {
      setError(true);
    } finally {
      setLoadingOlder(false);
    }
  }, [postId, loadingOlder]);

  const comments = useMemo(() => {
    if (recent === null) return null;
    const seen = new Set<string>();
    return [...older, ...recent].filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true)));
  }, [older, recent]);

  return { comments, hasOlder, loadingOlder, loadOlder, error };
}
