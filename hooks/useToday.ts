import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

const midnight = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

/**
 * The current day (local midnight). Changes at midnight, and when the app comes
 * back to the front on another day, so the week, days to go and "Today" don't
 * stay on yesterday while the app is open.
 */
export function useToday(): Date {
  const [today, setToday] = useState(midnight);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      setToday((prev) => (prev.getTime() === midnight().getTime() ? prev : midnight()));
      clearTimeout(timer);
      const now = new Date();
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = setTimeout(check, next.getTime() - now.getTime() + 500);
    };
    check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
    });
    return () => {
      clearTimeout(timer);
      sub?.remove?.();
    };
  }, []);
  return today;
}
