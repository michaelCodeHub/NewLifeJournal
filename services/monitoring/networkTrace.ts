// Wraps a network round-trip (currently used for the AI chat request) in a
// named Firebase Performance trace, so it's distinguishable from the
// automatic Firestore/HTTP instrumentation that @react-native-firebase/perf
// already captures for every fetch() call in the app.
//
// Perf is loaded lazily via loadPerf() (see nativeModules.ts) rather than a
// top-level `import` — a static import throws immediately in any
// environment without the native module linked (Expo Go, web, or a
// dev-client build predating the config plugins).
import { isNativeMonitoringAvailable, loadPerf } from './nativeModules';
import { logHandledException } from './errorLogger';
import { getConsent } from './consent';

/** Performance data only with the "Send crash reports" consent (analytics spec v1). */
const perfIfAllowed = () => (getConsent().crashReports && isNativeMonitoringAvailable() ? loadPerf() : null);

/** Trace attributes are limited to these, with no health values. */
export interface TraceAttributes {
  mode?: 'pregnancy' | 'baby';
}

export interface TraceHandle {
  /** A named number on the trace, e.g. first_token_ms. */
  metric: (name: string, value: number) => void;
  /** Ends the trace once (later calls do nothing). */
  stop: (outcome: 'success' | 'error') => void;
}

/**
 * A manual trace for things that aren't one awaited call (screen loads, the AI
 * reply's first token). Records duration_ms and outcome; a no-op without consent.
 */
export function startTrace(name: string, attributes: TraceAttributes = {}): TraceHandle {
  const perf = perfIfAllowed();
  const startedAt = Date.now();
  const metrics: Record<string, number> = {};
  let stopped = false;
  const trace = perf
    ? perf()
        .startTrace(name)
        .then((t) => {
          for (const [k, v] of Object.entries(attributes)) if (v) t.putAttribute(k, v);
          return t;
        })
        .catch(() => null)
    : Promise.resolve(null);
  return {
    metric: (metric, value) => {
      if (!stopped) metrics[metric] = Math.round(value);
    },
    stop: (outcome) => {
      if (stopped) return;
      stopped = true;
      const duration = Date.now() - startedAt;
      trace
        .then((t) => {
          if (!t) return;
          t.putAttribute('outcome', outcome);
          t.putMetric('duration_ms', duration);
          for (const [k, v] of Object.entries(metrics)) t.putMetric(k, v);
          return t.stop();
        })
        .catch(() => undefined);
    },
  };
}

export const withNetworkTrace = async <T>(
  traceName: string,
  attributes: Record<string, string>,
  fn: () => Promise<T>
): Promise<T> => {
  const perf = perfIfAllowed();
  if (!perf) {
    return fn();
  }

  let trace: Awaited<ReturnType<ReturnType<typeof perf>['startTrace']>> | null = null;
  try {
    trace = await perf().startTrace(traceName);
    Object.entries(attributes).forEach(([key, value]) => trace!.putAttribute(key, value));
  } catch (err) {
    logHandledException(err, { screen: 'monitoring', action: `startTrace:${traceName}` });
    trace = null;
  }

  const startedAt = Date.now();
  try {
    const result = await fn();
    if (trace) {
      trace.putAttribute('outcome', 'success');
      trace.putMetric('duration_ms', Date.now() - startedAt);
      await trace.stop();
    }
    return result;
  } catch (err) {
    if (trace) {
      trace.putAttribute('outcome', 'error');
      trace.putMetric('duration_ms', Date.now() - startedAt);
      await trace.stop().catch(() => undefined);
    }
    throw err;
  }
};
