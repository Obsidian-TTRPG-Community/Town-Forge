import type { Rng } from "../types";

/** The same number sequence as engine 1's `makeRng`, with a position that can be read and restored. */
export type SeekableRng = Rng & { state: number };

export function makeSeekableRng(seed: number): SeekableRng {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 1831565813) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), 1 | t) >>> 0;
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    t = t >>> 0;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Object.defineProperty(next, "state", { get: () => a, set: (v: number) => { a = v >>> 0; } }) as SeekableRng;
}
