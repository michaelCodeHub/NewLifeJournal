/**
 * Where tapping a reminder takes you. The reminders are scheduled in
 * services/notificationService.ts with `data.type`; all of them are about the
 * pregnancy journal, so they only route while it is the current journal.
 */

export type NotificationRoute = '/(pregnancy)/kickcounter' | '/(pregnancy)/visits' | '/(pregnancy)/(tabs)/home';

export function routeForNotification(data: unknown, mode: 'pregnancy' | 'baby' | null | undefined): NotificationRoute | null {
  if (mode !== 'pregnancy') return null;
  const type = data && typeof data === 'object' ? (data as { type?: unknown }).type : undefined;
  switch (type) {
    case 'kick':
      return '/(pregnancy)/kickcounter';
    case 'visit':
      return '/(pregnancy)/visits';
    case 'milestone':
      return '/(pregnancy)/(tabs)/home';
    default:
      return null;
  }
}
