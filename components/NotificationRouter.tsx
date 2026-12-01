import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { useRouter, useSegments } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { BABY_MODE_ENABLED } from '../constants/features';
import { routeForNotification } from '../lib/notificationRoute';

// Lazy: expo-notifications has no tap responses on web.
const getNotifications = () =>
  Platform.OS === 'web' ? null : (require('expo-notifications') as typeof import('expo-notifications'));

/**
 * Opens the right screen when a reminder is tapped (e.g. the kick-count
 * reminder opens the kick counter), whether the tap launched the app or
 * arrived while it was open. A tap that launched the app is held until the
 * AuthGate has taken the user into their journal, then opened on top of Home,
 * so Back returns there.
 */
export function NotificationRouter() {
  const Notifications = getNotifications();
  if (!Notifications) return null;
  return <NotificationRouterNative useLastResponse={Notifications.useLastNotificationResponse} />;
}

function NotificationRouterNative({
  useLastResponse,
}: {
  useLastResponse: typeof import('expo-notifications').useLastNotificationResponse;
}) {
  const response = useLastResponse();
  const { user, userProfile, loading, profileLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const handled = useRef<string | null>(null);

  const group = segments[0];
  const inJournal = group === '(pregnancy)' || group === 'baby';
  const mode = userProfile?.currentMode === 'baby' && BABY_MODE_ENABLED ? 'baby' : userProfile?.currentMode;

  useEffect(() => {
    if (!response || loading || profileLoading || !user || !inJournal) return;
    const request = response.notification.request;
    // One tap, one navigation (the hook keeps returning the last response).
    const id = `${request.identifier}:${response.notification.date}`;
    if (handled.current === id) return;
    handled.current = id;
    const route = routeForNotification(request.content.data, mode);
    if (route) router.push(route);
  }, [response, loading, profileLoading, user, inJournal, mode, router]);

  return null;
}
