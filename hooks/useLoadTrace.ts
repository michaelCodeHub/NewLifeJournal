import { useEffect, useRef } from 'react';
import { startTrace, type TraceAttributes, type TraceHandle } from '../services/monitoring/networkTrace';

/**
 * Times a screen from mounting until its data is first on screen (`ready`), as a
 * Firebase Performance trace (analytics spec v1: timeline_load,
 * community_feed_load, paywall_offerings_load). Leaving before it's ready
 * records outcome "error". A no-op without the crash-report consent.
 */
export function useLoadTrace(name: string, ready: boolean, attributes: TraceAttributes = {}, enabled = true): void {
  const trace = useRef<TraceHandle | null>(null);
  if (trace.current === null && enabled) trace.current = startTrace(name, attributes);

  useEffect(() => {
    if (ready) trace.current?.stop('success');
  }, [ready]);

  useEffect(() => () => trace.current?.stop('error'), []);
}
