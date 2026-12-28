/**
 * P0 latency measurements (docs/specs/ANALYTICS_EVENTS_V1.md §3):
 * `first_token_ms` on `ai_chat_request` (withNetworkTrace's handle) and
 * `timeline_load` (useLoadTrace). Both must be no-ops without native Perf.
 */
import { renderHook, act } from '@testing-library/react-native';

type FakeTrace = {
  name: string;
  attrs: Record<string, string>;
  metrics: Record<string, number>;
  stopped: boolean;
  putAttribute: (k: string, v: string) => void;
  putMetric: (k: string, v: number) => void;
  stop: () => Promise<void>;
};
const mockTraces: FakeTrace[] = [];
let mockAvailable = true;
const mockPerf = () => ({
  startTrace: async (name: string) => {
    const t: FakeTrace = {
      name,
      attrs: {},
      metrics: {},
      stopped: false,
      putAttribute(k, v) {
        t.attrs[k] = v;
      },
      putMetric(k, v) {
        t.metrics[k] = v;
      },
      async stop() {
        t.stopped = true;
      },
    };
    mockTraces.push(t);
    return t;
  },
});
jest.mock('../../services/monitoring/nativeModules', () => ({
  isNativeMonitoringAvailable: () => mockAvailable,
  loadPerf: () => (mockAvailable ? mockPerf : null),
}));
jest.mock('../../services/monitoring/errorLogger', () => ({ logHandledException: jest.fn() }));

import { withNetworkTrace } from '../../services/monitoring/networkTrace';
import { LoadStatus, startLoadTrace, useLoadTrace } from '../../services/monitoring/loadTrace';

const flush = () => act(async () => {});

beforeEach(() => {
  mockTraces.length = 0;
  mockAvailable = true;
});

describe('withNetworkTrace: first_token_ms', () => {
  it('records the first value only, plus outcome and duration', async () => {
    const result = await withNetworkTrace('ai_chat_request', {}, async (trace) => {
      trace.putMetricOnce('first_token_ms', 1234.4);
      trace.putMetricOnce('first_token_ms', 9999);
      return 'reply';
    });
    expect(result).toBe('reply');
    expect(mockTraces).toHaveLength(1);
    const t = mockTraces[0];
    expect(t.name).toBe('ai_chat_request');
    expect(t.metrics.first_token_ms).toBe(1234);
    expect(typeof t.metrics.duration_ms).toBe('number');
    expect(t.attrs).toEqual({ outcome: 'success' });
    expect(t.stopped).toBe(true);
  });

  it('marks errors and still rethrows', async () => {
    await expect(
      withNetworkTrace('ai_chat_request', {}, async () => {
        throw new Error('boom');
      })
    ).rejects.toThrow('boom');
    expect(mockTraces[0].attrs.outcome).toBe('error');
    expect(mockTraces[0].metrics.first_token_ms).toBeUndefined();
  });

  it('is a no-op without native Perf (web / Expo Go)', async () => {
    mockAvailable = false;
    const result = await withNetworkTrace('ai_chat_request', {}, async (trace) => {
      trace.putMetricOnce('first_token_ms', 10);
      return 42;
    });
    expect(result).toBe(42);
    expect(mockTraces).toHaveLength(0);
  });
});

describe('timeline_load', () => {
  it('startLoadTrace sends mode, outcome and duration once', async () => {
    const trace = startLoadTrace('timeline_load', { mode: 'baby' });
    await trace.finish('success');
    await trace.finish('error');
    expect(mockTraces).toHaveLength(1);
    expect(mockTraces[0].attrs).toEqual({ mode: 'baby', outcome: 'success' });
    expect(typeof mockTraces[0].metrics.duration_ms).toBe('number');
    expect(mockTraces[0].stopped).toBe(true);
  });

  it('useLoadTrace finishes when loading ends, only once per mount', async () => {
    const { rerender } = await renderHook(({ status }: { status: LoadStatus }) =>
      useLoadTrace('timeline_load', { mode: 'pregnancy' }, status), { initialProps: { status: 'loading' as LoadStatus } });
    await flush();
    expect(mockTraces).toHaveLength(1);
    expect(mockTraces[0].stopped).toBe(false);

    await rerender({ status: 'success' });
    await flush();
    expect(mockTraces[0].attrs).toEqual({ mode: 'pregnancy', outcome: 'success' });
    expect(mockTraces[0].stopped).toBe(true);

    await rerender({ status: 'loading' });
    await rerender({ status: 'error' });
    await flush();
    expect(mockTraces).toHaveLength(1);
    expect(mockTraces[0].attrs.outcome).toBe('success');
  });

  it('records error outcome', async () => {
    await renderHook(() => useLoadTrace('timeline_load', { mode: 'baby' }, 'error'));
    await flush();
    expect(mockTraces[0].attrs.outcome).toBe('error');
    expect(mockTraces[0].stopped).toBe(true);
  });

  it('drops the trace if the screen unmounts before data shows', async () => {
    const { unmount } = await renderHook(() => useLoadTrace('timeline_load', { mode: 'baby' }, 'loading'));
    await flush();
    await unmount();
    await flush();
    expect(mockTraces[0].stopped).toBe(false);
  });

  it('is a no-op without native Perf', async () => {
    mockAvailable = false;
    await renderHook(() => useLoadTrace('timeline_load', { mode: 'baby' }, 'success'));
    await flush();
    expect(mockTraces).toHaveLength(0);
  });
});
