// How many threads Amboola 2.1 and 4.4 use on the processor (no graphics chip).
//
// A browser allows more than one only on a cross-origin isolated page (sw.js makes the
// app's pages isolated in Chrome and Edge). Then it's 4 with 4 cores or more, and one
// fewer than the cores below that, so a small device keeps a core for the page. Measured
// with Amboola 2.1 on a 4-core computer (a 60-token answer): 1 thread 173 s, 2 (the
// engine's own choice there: half the cores, at most 4) 88 s, 3 63 s and 4 47 s, and with
// 4 the page's timers still ran on time (13 ms late at most, in two runs). More than 4
// wasn't measured.
export const MOST_THREADS = 4;

export function threadsFor(cores, isolated) {
  if (!isolated) return 1;
  const n = Math.floor(Number(cores) || 1);
  return n >= MOST_THREADS ? MOST_THREADS : Math.max(1, n - 1);
}
