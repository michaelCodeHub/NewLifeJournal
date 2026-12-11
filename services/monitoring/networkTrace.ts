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

/** The part of an @react-native-firebase/perf Trace used here. */
export type PerfTrace = {
  putAttribute: (name: string, value: string) => void;
  putMetric: (name: string, value: number) => void;
  stop: () => Promise<null | void>;
};

/**
 * Handed to the wrapped call so it can add metrics while the trace runs
 * (e.g. `first_token_ms`). A no-op when Performance isn't available
 * (web, Expo Go, a build without the Firebase config).
 */
export type TraceHandle = {
  /** Sets a metric; only the first value per name is kept. */
  putMetricOnce: (name: string, value: number) => void;
};

export const withNetworkTrace = async <T>(
  traceName: string,
  attributes: Record<string, string>,
  fn: (trace: TraceHandle) => Promise<T>
): Promise<T> => {
  const perf = isNativeMonitoringAvailable() ? loadPerf() : null;
  const set = new Set<string>();
  let trace: PerfTrace | null = null;

  const handle: TraceHandle = {
    putMetricOnce: (name, value) => {
      if (!trace || set.has(name)) return;
      set.add(name);
      try {
        trace.putMetric(name, Math.max(0, Math.round(value)));
      } catch {
        /* metrics are best-effort */
      }
    },
  };

  if (!perf) {
    return fn(handle);
  }

  try {
    trace = await perf().startTrace(traceName);
    Object.entries(attributes).forEach(([key, value]) => trace!.putAttribute(key, value));
  } catch (err) {
    logHandledException(err, { screen: 'monitoring', action: `startTrace:${traceName}` });
    trace = null;
  }

  const startedAt = Date.now();
  try {
    const result = await fn(handle);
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
