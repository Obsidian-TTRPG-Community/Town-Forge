/*
 * How far a settlement spreads.
 *
 * Engine 1 gives each size one radius and a fixed number of lanes. Houses only
 * stand beside lanes, and the lanes ran out long before the intended number of
 * houses was reached: a town aimed for 50 and got about 20, hardly more than a
 * village. The next step up, a small city, then had over 500.
 *
 * Here each size has a range, chosen by the seed or by the map's owner, with
 * enough lanes to fill it, and the ranges climb steadily from hamlet to metropolis.
 */
import { ARM_LENGTH_BY_SIZE, HOUSE_TARGET_BY_SIZE, SUB_ROAD_COUNT_BY_SIZE, ZONE_RADIUS_BY_SIZE } from "../engine1/buildings";
import { hash32 } from "../engine1/rng";
import { makeSeekableRng } from "./rng";

/** `classic` is engine 1's fixed extent, and what a block means when it does not say. */
export const EXTENTS = ["auto", "small", "average", "large", "classic"] as const;
export type Extent = (typeof EXTENTS)[number];
export interface Plan { zone: number; lanes: number; houses: number; arm: number | null; /** false for engine 1's fixed extent */ grown: boolean }

interface Range { zone: [number, number]; lanes: [number, number]; houses: [number, number] }
const RANGES: Record<string, Range> = {
  hamlet: { zone: [80, 115], lanes: [1, 3], houses: [3, 11] },
  village: { zone: [112, 165], lanes: [3, 10], houses: [11, 32] },
  small_town: { zone: [165, 225], lanes: [8, 15], houses: [28, 70] },
  town: { zone: [220, 290], lanes: [13, 21], houses: [55, 125] },
  large_town: { zone: [285, 365], lanes: [18, 30], houses: [100, 230] },
  // Cities fill their ground with blocks, so only the radius matters.
  small_city: { zone: [92, 138], lanes: [0, 0], houses: [0, 0] },
  city: { zone: [138, 192], lanes: [0, 0], houses: [0, 0] },
  large_city: { zone: [192, 246], lanes: [0, 0], houses: [0, 0] },
  metropolis: { zone: [246, 298], lanes: [0, 0], houses: [0, 0] },
};

export function planFor(size: string, extent: Extent | undefined, seed: string): Plan {
  const by = (t: Record<string, number | null>, d: number) => t[size] ?? d;
  const arm = (ARM_LENGTH_BY_SIZE as Record<string, number | null>)[size] ?? null;
  const zone = by(ZONE_RADIUS_BY_SIZE, 150), r = RANGES[size];
  if (!r || !extent || extent === "classic") return { zone, lanes: by(SUB_ROAD_COUNT_BY_SIZE, 2), houses: by(HOUSE_TARGET_BY_SIZE, 15), arm, grown: false };
  const rng = makeSeekableRng(hash32(`${seed}:extent`));
  const roll = rng(), crowd = rng() - 0.5;
  const t = extent === "small" ? roll * 0.2 : extent === "large" ? 0.8 + roll * 0.2 : extent === "average" ? 0.4 + roll * 0.2 : roll;
  const at = ([lo, hi]: [number, number], k: number) => lo + (hi - lo) * Math.max(0, Math.min(1, k));
  // Two places of one extent can still differ: one huddled along many lanes, one strung out along a few.
  const spread = at(r.zone, t), houses = Math.round(r.houses[0] * Math.pow(r.houses[1] / (r.houses[0] || 1), t) || 0);
  return { zone: spread, lanes: Math.round(at(r.lanes, t + crowd * 0.5)), houses, arm: arm === null ? null : (arm * spread) / zone, grown: true };
}
