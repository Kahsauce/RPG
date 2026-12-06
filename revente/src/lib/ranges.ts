export type Interval = [number, number];

export const normalizeQuery = (q: string) => q.trim().toLowerCase().replace(/\s+/g, ' ');

/** Fusionne des tranches qui se chevauchent ou se touchent. */
export function merge(intervals: Interval[]): Interval[] {
  const sorted = intervals
    .filter(([a, b]) => b > a)
    .map(([a, b]) => [a, b] as Interval)
    .sort((x, y) => x[0] - y[0]);
  const out: Interval[] = [];
  for (const cur of sorted) {
    const last = out[out.length - 1];
    if (last && cur[0] <= last[1]) last[1] = Math.max(last[1], cur[1]);
    else out.push(cur);
  }
  return out;
}

/**
 * Retire de la tranche demandée les tranches déjà recherchées.
 * Ex. déjà fait [0,100], demande [0,234] => [[100,234]].
 */
export function uncovered(request: Interval, done: Interval[]): Interval[] {
  let [lo] = request;
  const hi = request[1];
  if (hi <= lo) return [];
  const out: Interval[] = [];
  for (const [a, b] of merge(done)) {
    if (b <= lo) continue;
    if (a >= hi) break;
    if (a > lo) out.push([lo, a]);
    lo = Math.max(lo, b);
    if (lo >= hi) break;
  }
  if (lo < hi) out.push([lo, hi]);
  return out;
}
