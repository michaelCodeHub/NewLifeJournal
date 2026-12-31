import { useEffect, useMemo } from 'react';
import { usePregnancy } from '../context/PregnancyContext';
import { appointmentDays } from '../lib/journal';
import { useToday } from './useToday';
import { loadNotificationSettings, syncReminders } from '../services/notificationService';

/**
 * Keeps the device's local reminders in step with the journal: a future visit
 * or a "next appointment" gets its reminder as soon as it's saved (from Visits,
 * Timeline or anywhere else), moved or deleted ones lose theirs, and everything stops
 * once the baby has arrived. Mounted once in the pregnancy layout. The
 * Reminders screen calls syncReminders itself when a switch changes.
 */
export function useReminderSync() {
  const { pregnancy, hospitalVisits } = usePregnancy();
  const active = pregnancy?.status === 'active';
  const dueMillis = pregnancy?.dueDate?.toMillis?.() ?? null;
  // Re-sync once a day too, so the rolling "You're now week N" window moves forward.
  const today = useToday().toDateString();

  // eslint-disable-next-line react-hooks/exhaustive-deps -- `today`: which days are still ahead changes at midnight
  const appointments = useMemo(() => appointmentDays(hospitalVisits), [hospitalVisits, today]);
  // Only re-sync when something a reminder depends on changes, not on every snapshot.
  const key = useMemo(
    () => `${active}|${dueMillis}|${today}|` + appointments.map((d) => d.getTime()).join(','),
    [active, dueMillis, today, appointments]
  );

  useEffect(() => {
    if (!pregnancy) return;
    let cancelled = false;
    loadNotificationSettings()
      .then((settings) =>
        cancelled ? undefined : syncReminders(settings, { active, appointments, dueDate: dueMillis ? new Date(dueMillis) : null })
      )
      .catch((err) => console.warn('Reminder sync failed:', err));
    return () => {
      cancelled = true;
    };
    // `key` captures everything in `appointments`/`active` that matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, pregnancy?.id]);
}
