import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../config/firebase';
import type { SlotIds, TabBarMode } from '../../constants/tabBar';
import { settle } from './settle';

/**
 * Saves one mode's bottom-bar slots on users/{uid}.tabBar.<mode> (QA F-05).
 * Only that mode's key changes, so the other mode's choice is kept. Not health
 * data, and never sent to analytics. firestore.rules `validTabBar` checks it.
 * Offline, the write lands in the local cache straight away (see settle).
 */
export async function setTabBar(uid: string, mode: TabBarMode, slots: SlotIds): Promise<void> {
  await settle(updateDoc(doc(db, 'users', uid), { [`tabBar.${mode}`]: [slots[0], slots[1]] }), 'setTabBar');
}
