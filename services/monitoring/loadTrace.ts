// Screen-load traces (Firebase Performance): from a screen mounting to it
// first showing its data, e.g. `timeline_load`. Like networkTrace.ts, Perf is
// loaded lazily and everything here is a no-op on web, Expo Go or a build
// without the Firebase config. Collection itself follows the crash-report
// consent (firebaseInit.ts), so nothing is sent without it.
//
// Attributes are limited to `mode` and `outcome` (docs/specs/ANALYTICS_EVENTS_V1.md
// §3) — never anything about what was loaded.
import { useEffect, useRef } from 'react';
import { isNativeMonitoringAvailable, loadPerf } from './nativeModules';
import { logHandledException } from './errorLogger';
import type { PerfTrace } from './networkTrace';

export type LoadOutcome = 'success' | 'error';
export type LoadStatus = 'loading' | LoadOutcome;

export type LoadTrace = {
  /** Records the outcome and time since start, and sends the trace. */
  finish: (outcome: LoadOutcome) => Promise<void>;
  /** Drops the trace (the screen left before its data showed). */
  cancel: () => void;
};

const NOOP: LoadTrace = { finish: async () => undefined, cancel: () => undefined };

export const startLoadTrace = (name: string, attributes: Record<string, string> = {}): LoadTrace => {
  const perf = isNativeMonitoringAvailable() ? loadPerf() : null;
  if (!perf) return NOOP;

  const startedAt = Date.now();
  let settled = false;
  const started: Promise<PerfTrace | null> = perf()
    .startTrace(name)
    .then((trace: PerfTrace) => {
      Object.entries(attributes).forEach(([k, v]) => trace.putAttribute(k, v));
      return trace;
    })
    .catch((err: unknown) => {
      logHandledException(err, { screen: 'monitoring', action: `startTrace:${name}` });
      return null;
    });

  return {
    finish: async (outcome) => {
      if (settled) return;
      settled = true;
      const durationMs = Date.now() - startedAt;
      const trace = await started;
      if (!trace) return;
      try {
        trace.putAttribute('outcome', outcome);
        trace.putMetric('duration_ms', durationMs);
        await trace.stop();
      } catch {
        /* best-effort */
      }
    },
    // A Perf trace that is never stopped is never sent.
    cancel: () => {
      settled = true;
    },
  };
};

/**
 * Times a screen from mount until `status` leaves 'loading' (once per mount).
 * If the screen unmounts first, nothing is recorded.
 */
export const useLoadTrace = (name: string, attributes: Record<string, string>, status: LoadStatus): void => {
  const trace = useRef<LoadTrace | null>(null);
  const finished = useRef(false);

  useEffect(() => {
    finished.current = false;
    trace.current = startLoadTrace(name, attributes);
    return () => {
      if (!finished.current) trace.current?.cancel();
    };
    // Started once per mount; later attribute changes don't restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (status === 'loading' || finished.current || !trace.current) return;
    finished.current = true;
    void trace.current.finish(status);
  }, [status]);
};
