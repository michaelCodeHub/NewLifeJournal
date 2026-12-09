/**
 * How far apart contractions are. One rule everywhere (QA F-02): "apart" is
 * measured START to START — from the start of one contraction to the start of
 * the next — which is what "every 5 minutes" in the 5-1-1 rule means and what
 * midwives ask for. The time between one ending and the next starting is the
 * "rest", and is only ever labelled as such.
 */

/** Seconds from the start of one contraction to the start of the next. */
export const apartSeconds = (prevStartMs: number, startMs: number): number => (startMs - prevStartMs) / 1000;

/** Seconds of rest between one contraction ending and the next starting. */
export const restSeconds = (prevEndMs: number, startMs: number): number => Math.max(0, (startMs - prevEndMs) / 1000);

/** Start-to-start gaps, in seconds, for contractions given by their start times (oldest first). */
export const apartIntervals = (startsMs: number[]): number[] =>
  startsMs.slice(1).map((s, i) => apartSeconds(startsMs[i], s));

/** Average start-to-start gap in seconds, or 0 with fewer than two contractions. */
export const averageApartSeconds = (startsMs: number[]): number => {
  const gaps = apartIntervals(startsMs);
  return gaps.length ? gaps.reduce((a, g) => a + g, 0) / gaps.length : 0;
};

/**
 * Average start-to-start spacing (whole seconds) of timed contractions. Always
 * derived from start times, never from a stored interval: contraction sessions
 * saved before Dec 2026 stored `intervalSeconds` / `averageIntervalSeconds`
 * end→start, so history uses this to read old and new sessions alike.
 */
export const averageApartOf = (list: { startTime: { toMillis(): number } }[] | undefined): number =>
  Math.round(averageApartSeconds((list ?? []).map((c) => c.startTime.toMillis())));
