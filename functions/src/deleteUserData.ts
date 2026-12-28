import type { DocumentReference, QueryDocumentSnapshot } from 'firebase-admin/firestore';
import { db, admin } from './admin';

/** Part of the data couldn't be deleted; nothing past that point was touched, so retrying is safe. */
export class RetryableDeleteError extends Error {}

/**
 * Safe to fail and to retry. Every lookup runs before anything is deleted, so a
 * failing query (e.g. a missing collection-group index) changes nothing. Each
 * step only removes what is still there, so calling it again finishes a
 * partial run without decrementing a counter twice. The Auth user goes last:
 * until then the person can sign in and try again.
 */
export async function deleteUserData(uid: string): Promise<void> {
  // 1. Look everything up first.
  const [posts, comments, likes] = await Promise.all([
    db.collection('communityPosts').where('userId', '==', uid).get(),
    db.collectionGroup('comments').where('userId', '==', uid).get(),
    db.collectionGroup('likes').where('userId', '==', uid).get(),
  ]);
  const ownPosts = new Set(posts.docs.map((p: QueryDocumentSnapshot) => p.ref.path));

  // 2. Their comments and likes on other people's posts, with counters kept in step.
  //    Those under their own posts go with the post in step 3.
  const deleted: { post: DocumentReference; counter: 'commentsCount' | 'likesCount' }[] = [];
  let failed = 0;
  const writer = db.bulkWriter();
  const remove = (docs: QueryDocumentSnapshot[], counter: 'commentsCount' | 'likesCount') => {
    for (const d of docs) {
      const post = d.ref.parent.parent;
      if (post && ownPosts.has(post.path)) continue;
      writer
        .delete(d.ref)
        .then(() => {
          if (post) deleted.push({ post, counter });
        })
        .catch((e: Error) => {
          failed++;
          console.error(`[deleteAccount] ${counter}`, e?.message);
        });
    }
  };
  remove(comments.docs, 'commentsCount');
  remove(likes.docs, 'likesCount');
  await writer.close();

  // Counters only for deletes that landed, so a retry never decrements twice.
  // Best-effort: the post may already be gone.
  if (deleted.length > 0) {
    const counters = db.bulkWriter();
    for (const { post, counter } of deleted) {
      counters.update(post, { [counter]: admin.firestore.FieldValue.increment(-1) }).catch(() => undefined);
    }
    await counters.close();
  }
  if (failed > 0) {
    throw new RetryableDeleteError(`Could not delete ${failed} comments or likes; try again.`);
  }

  // 3. Own posts (recursively, including their likes/comments).
  for (const post of posts.docs) {
    await db.recursiveDelete(post.ref);
  }

  // 4. Everything under users/{uid}.
  await db.recursiveDelete(db.collection('users').doc(uid));

  // 5. Files (best-effort, as before).
  try {
    await admin.storage().bucket().deleteFiles({ prefix: `chatAttachments/${uid}/` });
    await admin.storage().bucket().deleteFiles({ prefix: `profilePhotos/${uid}/` });
  } catch (err: any) {
    console.error('[deleteAccount] storage cleanup failed', err?.message);
  }

  // 6. The login itself, last.
  await admin.auth().deleteUser(uid);
}
