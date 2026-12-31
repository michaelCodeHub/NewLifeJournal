import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, IconName } from '../../components/ui/Icon';
import * as Notifications from 'expo-notifications';
import { usePregnancy } from '../../context/PregnancyContext';
import { Theme, useThemedStyles, SPACE } from '../../context/ThemeContext';
import {
  Button,
  Card,
  EmptyState,
  IconTile,
  ListRow,
  Screen,
  ScreenState,
  SectionHeader,
  Switch,
  Text,
  useToast,
} from '../../components/ui';
import { nextAppointment } from '../../lib/homeFeed';
import { appointmentDays } from '../../lib/journal';
import { useToday } from '../../hooks/useToday';
import {
  appointmentReminderAt,
  NotificationSettings,
  DEFAULT_NOTIFICATION_SETTINGS,
  requestNotificationPermission,
  getScheduledNotifications,
  loadNotificationSettings as loadSettings,
  saveNotificationSettings as saveSettings,
  syncReminders as syncDeviceReminders,
} from '../../services/notificationService';

const TITLE = 'Reminders';

const REMINDERS: {
  key: keyof NotificationSettings;
  title: string;
  subtitle: string;
  icon: IconName;
}[] = [
  {
    key: 'visitReminders',
    title: 'Visit reminders',
    subtitle: 'Get reminded 1 day before appointments',
    icon: 'medkit-outline',
  },
  {
    key: 'weeklyMilestone',
    title: 'Weekly updates',
    subtitle: 'A note each time a new week starts',
    icon: 'star-outline',
  },
  {
    key: 'kickCountReminder',
    title: 'Kick count reminders',
    subtitle: 'Daily reminder at 8pm to log kicks',
    icon: 'footsteps-outline',
  },
];

const shortDate = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

const formatTriggerDate = (notification: Notifications.NotificationRequest): string => {
  const trigger = notification.trigger as any;
  if (!trigger) return 'Unknown';
  // Repeating triggers have no single date — describe the schedule instead.
  if (typeof trigger.hour === 'number' && typeof trigger.minute === 'number') {
    const at = new Date(2000, 0, 1, trigger.hour, trigger.minute).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const DAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
    if (typeof trigger.weekday === 'number') return `${DAYS[trigger.weekday - 1] ?? 'Weekly'} at ${at}`;
    return `Every day at ${at}`;
  }
  // Native date triggers come back as `value` (ms) on newer expo-notifications, `date` on older ones.
  const raw = trigger.date ?? trigger.value ?? trigger.timestamp;
  const date = raw != null ? new Date(raw) : null;
  if (!date || isNaN(date.getTime())) return 'Unknown';
  // "Reminds you": this is when the reminder arrives, not the time of the appointment.
  const day = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `Reminds you ${day} at ${date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
};

/** Scheduled titles carry an emoji prefix ("🏥 Visit Reminder"); the icon tile replaces it here. */
const cleanTitle = (title?: string | null) => (title ?? 'Reminder').replace(/^[^A-Za-z0-9]+/, '') || 'Reminder';

/** "Appointment tomorrow" is only true on the day it arrives, so the list says what it is instead. */
const alertTitle = (n: Notifications.NotificationRequest) =>
  n.identifier.startsWith('visit-') ? 'Appointment reminder' : cleanTitle(n.content.title);

/** Daily ones first, then by date (iOS returns them in no particular order). */
const triggerMillis = (n: Notifications.NotificationRequest): number => {
  const t = n.trigger as any;
  const raw = t?.date ?? t?.value ?? t?.timestamp;
  return raw != null ? new Date(raw).getTime() : 0;
};
const inOrder = (list: Notifications.NotificationRequest[]) => [...list].sort((a, b) => triggerMillis(a) - triggerMillis(b));

const alertLook = (id: string): { icon: IconName } => {
  if (id.startsWith('visit-')) return { icon: 'medkit-outline' };
  if (id.startsWith('weekly-')) return { icon: 'star-outline' };
  if (id === 'kick-reminder') return { icon: 'footsteps-outline' };
  return { icon: 'notifications-outline' };
};

export default function NotificationsScreen() {
  const { pregnancy, hospitalVisits, loading: pregnancyLoading } = usePregnancy();
  const styles = useThemedStyles(makeStyles);
  const toast = useToast();
  const today = useToday();

  const [settings, setSettings] = useState<NotificationSettings>(DEFAULT_NOTIFICATION_SETTINGS);
  const [permissionGranted, setPermissionGranted] = useState<boolean>(true);
  const [requesting, setRequesting] = useState(false);
  const [scheduledList, setScheduledList] = useState<Notifications.NotificationRequest[]>([]);
  const [loading, setLoading] = useState(true);

  // Check permission and load settings on mount
  useEffect(() => {
    const init = async () => {
      try {
        const perm = (await Notifications.getPermissionsAsync()) as any;
        setPermissionGranted(perm.granted || perm.status === 'granted');

        const saved = await loadSettings();
        setSettings(saved);

        const scheduled = await getScheduledNotifications();
        setScheduledList(inOrder(scheduled));
      } catch (err) {
        console.error('Notification init error:', err);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  const handleRequestPermission = useCallback(async () => {
    setRequesting(true);
    try {
      const granted = await requestNotificationPermission();
      setPermissionGranted(granted);
      if (granted) toast.show('Reminders turned on');
      else toast.show('Enable notifications in your device settings to get reminders', 'error');
    } catch (err: any) {
      toast.show(err?.message || 'Could not request permission', 'error');
    } finally {
      setRequesting(false);
    }
  }, [toast]);

  /**
   * Make the device's scheduled reminders match the switches. Runs whenever a
   * switch changes or permission is granted, so there's no separate "apply"
   * step. Visit changes made elsewhere are synced by useReminderSync in the
   * pregnancy layout.
   */
  const syncReminders = useCallback(
    async (next: NotificationSettings) => {
      await syncDeviceReminders(next, {
        active: pregnancy?.status === 'active',
        dueDate: pregnancy?.dueDate ? pregnancy.dueDate.toDate() : null,
        appointments: appointmentDays(hospitalVisits),
      });
      setScheduledList(inOrder(await getScheduledNotifications()));
    },
    // permissionGranted: re-sync right after the user allows notifications.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [permissionGranted, pregnancy, hospitalVisits],
  );

  // Keep reminders in step with permission and visit changes (after settings load).
  useEffect(() => {
    if (loading) return;
    syncReminders(settings).catch((err) => console.warn('Reminder sync failed:', err));
    // settings changes go through handleToggle, which syncs itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, syncReminders]);

  const handleToggle = useCallback(
    async (key: keyof NotificationSettings, value: boolean) => {
      const updated = { ...settings, [key]: value };
      setSettings(updated);
      try {
        await saveSettings(updated);
        await syncReminders(updated);
      } catch (err: any) {
        console.error('Notification toggle error:', err);
        toast.show('Could not update this reminder', 'error');
      }
    },
    [settings, syncReminders, toast],
  );

  // The next appointment whose reminder is still to come: today's has already had its reminder.
  const nextVisit = useMemo(() => {
    const now = new Date();
    return nextAppointment(hospitalVisits, now, (day) => appointmentReminderAt(day) > now);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hospitalVisits, today]);

  if (loading || pregnancyLoading) {
    return (
      <Screen header={{ variant: 'bar', title: TITLE }} scroll={false}>
        <ScreenState loading />
      </Screen>
    );
  }

  if (!pregnancy) {
    return (
      <Screen header={{ variant: 'bar', title: TITLE }} scroll={false}>
        <ScreenState
          icon="notifications-off-outline"
          title="No active pregnancy found"
          body="Set up your pregnancy profile to use notifications."
        />
      </Screen>
    );
  }

  return (
    <Screen header={{ variant: 'bar', title: TITLE }} contentStyle={styles.content}>
      {!permissionGranted ? (
        <Card tone="tinted" tint="orangeTint" style={styles.permissionCard}>
          <View style={styles.permissionRow}>
            <IconTile name="notifications-off-outline" tone="orange" size={36} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="headline">Notifications are off</Text>
              <Text variant="callout" color="textSecondary">
                Turn them on to get visit reminders, weekly updates and kick count nudges.
              </Text>
            </View>
          </View>
          <Button
            title="Turn on notifications"
            icon="notifications-outline"
            fullWidth
            loading={requesting}
            onPress={handleRequestPermission}
          />
        </Card>
      ) : null}

      <View>
        <Card padded={false}>
          {REMINDERS.map((r, i) => (
            <ListRow
              key={r.key}
              icon={r.icon}
              title={r.title}
              subtitle={
                r.key === 'visitReminders' && nextVisit
                  ? `Next: ${shortDate(nextVisit.date)}${nextVisit.title === 'Next appointment' ? '' : ` · ${nextVisit.title}`}`
                  : r.subtitle
              }
              last={i === REMINDERS.length - 1}
              right={
                <Switch
                  value={settings[r.key]}
                  onValueChange={(v) => handleToggle(r.key, v)}
                  accessibilityLabel={r.title}
                />
              }
            />
          ))}
        </Card>
      </View>

      <View>
        <SectionHeader title="Coming up" />
        {scheduledList.length === 0 ? (
          <Card>
            <EmptyState
              icon="notifications-outline"
              title="Nothing scheduled"
              body={
                permissionGranted
                  ? 'Turn on a reminder above and it will show up here.'
                  : 'Turn on notifications to get these reminders.'
              }
            />
          </Card>
        ) : (
          <Card padded={false}>
            {scheduledList.map((notif, i) => {
              const look = alertLook(notif.identifier);
              return (
                <ListRow
                  key={notif.identifier}
                  icon={look.icon}
                  title={alertTitle(notif)}
                  subtitle={formatTriggerDate(notif)}
                  last={i === scheduledList.length - 1}
                />
              );
            })}
          </Card>
        )}
      </View>
    </Screen>
  );
}

const makeStyles = (_: Theme) =>
  StyleSheet.create({
    content: { paddingTop: SPACE.lg },
    permissionCard: { gap: SPACE.md },
    permissionRow: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.md },
  });
