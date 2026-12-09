import { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { trackEvent } from '../services/monitoring/analytics';
import { PaywallSource } from '../lib/paywallSource';

/** Opens the paywall and records which upgrade button sent the user there. */
export function useOpenPaywall(source: PaywallSource): () => void {
  const router = useRouter();
  return useCallback(() => {
    trackEvent('plus_cta_tapped', { source });
    router.push({ pathname: '/(pregnancy)/paywall', params: { source } });
  }, [router, source]);
}
