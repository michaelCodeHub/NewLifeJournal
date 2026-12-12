import { useEffect } from 'react';
import Constants from 'expo-constants';
import { useAuth } from '../context/AuthContext';
import { useSubscription } from '../context/SubscriptionContext';
import { BABY_MODE_ENABLED } from '../constants/features';
import { planOf, setAnalyticsUserProperties } from '../services/monitoring/analytics';
import { setCrashKeys } from '../services/monitoring/errorLogger';
import { useConsent } from '../services/monitoring/consent';

/**
 * Keeps the analytics user properties (`mode`, `plan`) and the crash report keys
 * (`mode`, `plan`, app version) in step with the person's journal and plan.
 * No user id anywhere (anonymous by design). Both only apply with consent;
 * re-applied when consent is turned on.
 */
export function AnalyticsState() {
  const { userProfile } = useAuth();
  const { isPremium } = useSubscription();
  const consent = useConsent();
  const current = userProfile?.currentMode;
  const mode = current === 'baby' && BABY_MODE_ENABLED ? 'baby' : current ? 'pregnancy' : undefined;
  const plan = planOf(isPremium);

  useEffect(() => {
    if (mode) setAnalyticsUserProperties({ mode, plan });
  }, [mode, plan, consent.analytics]);

  useEffect(() => {
    setCrashKeys({ mode, plan, app_version: Constants.expoConfig?.version });
  }, [mode, plan, consent.crashReports]);

  return null;
}
