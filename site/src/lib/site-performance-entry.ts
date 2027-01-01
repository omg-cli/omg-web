interface InputTimingCandidate {
  readonly startTime?: number;
  readonly processingStart?: number;
}

interface InteractionTimingCandidate {
  readonly startTime?: number;
  readonly processingEnd?: number;
}

interface LayoutShiftCandidate {
  readonly startTime?: number;
  readonly value?: number;
  readonly hadRecentInput?: boolean;
}

interface NavigationTimingCandidate {
  readonly startTime?: number;
  readonly responseStart?: number;
}

function isFiniteNumber(value: number | undefined): value is number {
  return Number.isFinite(value);
}

/** Duration from start to processing start (first-input / FID-style). */
export function inputDelayMs(entry: InputTimingCandidate): number | undefined {
  if (entry == null) return undefined;
  const { startTime, processingStart } = entry;
  if (!isFiniteNumber(startTime) || !isFiniteNumber(processingStart)) return undefined;
  return Math.max(0, processingStart - startTime);
}

/** Duration from start to processing end (event / INP-style). */
export function interactionMs(entry: InteractionTimingCandidate): number | undefined {
  if (entry == null) return undefined;
  const { startTime, processingEnd } = entry;
  if (!isFiniteNumber(startTime) || !isFiniteNumber(processingEnd)) return undefined;
  return Math.max(0, processingEnd - startTime);
}

/** Layout-shift score, excluding shifts that follow recent input. */
export function layoutShiftDelta(entry: LayoutShiftCandidate): number | undefined {
  if (entry == null) return undefined;
  const { value, hadRecentInput } = entry;
  if (!isFiniteNumber(value) || hadRecentInput !== false) {
    return undefined;
  }
  return value;
}

/** TTFB from the first navigation timing entry. */
export function navigationTtfbMs(
  entries: ReadonlyArray<NavigationTimingCandidate>
): number | undefined {
  const firstEntry = entries[0];
  if (firstEntry == null) return undefined;
  const { startTime, responseStart } = firstEntry;
  if (!isFiniteNumber(startTime) || !isFiniteNumber(responseStart)) return undefined;
  return Math.max(0, responseStart - startTime);
}
