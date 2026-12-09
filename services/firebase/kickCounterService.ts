import { collection, addDoc, deleteDoc, doc, onSnapshot, query, orderBy, Timestamp } from 'firebase/firestore';
import { db } from '../../config/firebase';
import { settle } from './settle';
import { KickSession } from '../../types/pregnancy';
import { trackEvent } from '../monitoring/analytics';
import { logError } from '../monitoring/errorLogger';

const getKickSessionsRef = (userId: string, pregnancyId: string) =>
  collection(db, 'users', userId, 'pregnancies', pregnancyId, 'kickSessions');

export const addKickSession = async (
  userId: string,
  pregnancyId: string,
  session: Omit<KickSession, 'id' | 'createdAt'>
): Promise<void> => {
  try {
    const ref = getKickSessionsRef(userId, pregnancyId);
    await settle(addDoc(ref, { ...session, createdAt: Timestamp.now() }), 'addDoc');
    trackEvent('kick_session_completed');
    // PRD event: once per saved session, never per tap.
    trackEvent('kick_counted');
  } catch (error) {
    logError(error, { screen: 'kickCounterService', action: 'addKickSession' });
    throw error;
  }
};

export const subscribeToKickSessions = (
  userId: string,
  pregnancyId: string,
  callback: (sessions: KickSession[]) => void
): (() => void) => {
  const ref = getKickSessionsRef(userId, pregnancyId);
  const q = query(ref, orderBy('date', 'desc'));
  return onSnapshot(q, (snapshot) => {
    const sessions = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as KickSession));
    callback(sessions);
  });
};

export const deleteKickSession = async (
  userId: string,
  pregnancyId: string,
  sessionId: string
): Promise<void> => {
  try {
    await settle(deleteDoc(doc(db, 'users', userId, 'pregnancies', pregnancyId, 'kickSessions', sessionId)), 'deleteDoc');
  } catch (error) {
    logError(error, { screen: 'kickCounterService', action: 'deleteKickSession' });
    throw error;
  }
};
