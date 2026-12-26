/*
 * Turns a map into a short fingerprint: every coordinate the generator produced
 * and every drawing instruction the renderer issued, rounded to 1/1000 px so a
 * last-digit difference between JavaScript engines cannot fail the test.
 */
import { createHash } from "node:crypto";

export interface Case { id: string; terrain: string; seed: string; opts: Record<string, unknown>; landscape?: boolean }

const BASE = { roughness: 0.6, octaves: 5, riverWidth: 0.06, lakeSize: 0.3, rangeLen: 0.65, peakCount: 6 };
export const TERRAINS = ["inland", "coastal", "river", "lake", "mountain"];
export const SIZES = ["hamlet", "village", "small_town", "town", "large_town", "small_city", "city", "large_city", "metropolis"];

/** The option object a `town-forge` block produces. */
export const optsFor = (size: string, overrides: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) =>
  ({ ...BASE, mode: "full", size, showForest: true, showRoads: true, overrides, ...extra });

export function cases(): Case[] {
  const out: Case[] = [];
  const add = (terrain: string, size: string, seed: string, ov = {}, ex = {}, tag = "") => out.push({ id: `${terrain}/${size}/${seed}${tag}`, terrain, seed, opts: optsFor(size, ov, ex) });
  for (const t of TERRAINS) for (const s of SIZES) for (const seed of ["frostkey", "ashwick", "gan-3"]) add(t, s, seed);
  const variants: [string, object, object?][] = [
    ["forest-0", { forestDensity: 0 }], ["forest-2.5", { forestDensity: 2.5 }], ["farms-0", { farmDensity: 0 }], ["farms-3", { farmDensity: 3 }],
    ["all-on", { walls: true, castle: true, cathedral: true, market: true, barracks: true, tower: true }],
    ["all-off", { walls: false, castle: false, cathedral: false, market: false, barracks: false, tower: false }],
    ["edges-NE", {}, { enabledEdges: { N: true, E: true, S: false, W: false } }], ["mountains-NW", {}, { mountainSide: "NW", peakCount: 9 }], ["rough", {}, { roughness: 1, octaves: 3 }],
  ];
  for (const [tag, ov, ex] of variants) for (const t of ["river", "coastal", "inland"]) for (const s of ["town", "city"]) add(t, s, "frostkey", ov, ex, "/" + tag);
  for (const side of ["N", "E", "S", "W"]) add("coastal", "large_town", "ashwick", {}, { seaSide: side }, "/sea-" + side);
  for (const t of TERRAINS) for (const seed of ["frostkey", "ashwick"]) out.push({ id: `${t}/landscape/${seed}`, terrain: t, seed, opts: { ...BASE }, landscape: true });
  return out;
}

/** Engine 2 was released in 1.3.0: a spread of its maps, with and without an extent. */
export function cases2(): Case[] {
  const out: Case[] = [];
  for (const t of TERRAINS) for (const s of SIZES) for (const [seed, extent] of [["frostkey", undefined], ["ashwick", "auto"], ["gan-3", "large"]] as const)
    out.push({ id: `${t}/${s}/${seed}/${extent ?? "none"}`, terrain: t, seed, opts: optsFor(s, {}, extent ? { extent } : {}) });
  const variants: [string, object][] = [["forest-0.5", { forestDensity: 0.5 }], ["forest-2.5", { forestDensity: 2.5 }], ["farms-3", { farmDensity: 3 }],
    ["all-on", { walls: true, castle: true, cathedral: true, market: true, barracks: true, tower: true }], ["all-off", { walls: false, castle: false, cathedral: false, market: false, barracks: false, tower: false }]];
  for (const [tag, ov] of variants) for (const t of ["river", "coastal", "inland"]) for (const s of ["town", "city"]) out.push({ id: `${t}/${s}/${tag}`, terrain: t, seed: "frostkey", opts: optsFor(s, ov, { extent: "auto" }) });
  for (const t of TERRAINS) out.push({ id: `${t}/landscape`, terrain: t, seed: "frostkey", opts: { ...BASE }, landscape: true });
  return out;
}

const round = (_k: string, v: unknown) => (typeof v === "number" ? (Number.isFinite(v) ? Math.round(v * 1000) / 1000 + 0 : String(v)) : ArrayBuffer.isView(v) ? undefined : v);
export const digest = (v: unknown) => createHash("sha256").update(JSON.stringify(v, round) ?? "").digest("hex").slice(0, 16);

/** A stand-in canvas that writes down what it is told to draw. */
export function recorder() {
  const log: unknown[] = [];
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (_t, k: string) => (...a: unknown[]) => { log.push([k, ...a.filter((x) => typeof x !== "function")]);
      if (k === "measureText") return { width: String(a[0]).length * 10 };
      if (/^create.*Gradient$/.test(k)) return { addColorStop: (...s: unknown[]) => log.push(["stop", ...s]) }; },
    set: (_t, k: string, v) => { log.push([k, typeof v === "string" || typeof v === "number" ? v : "object"]); return true; },
  });
  return { ctx, log };
}

export interface Engine {
  generateFull(terrain: string, seed: string, opts: unknown): any;
  generateLandscape(terrain: string, seed: string, w: number, h: number, opts: unknown): any;
  renderFull(ctx: unknown, scene: unknown, w: number, h: number, title: string, dist?: number, unit?: string, name?: string): void;
  renderScene(ctx: unknown, scene: unknown, w: number, h: number, title: string, dist?: number, unit?: string): void;
}
export function fingerprint(e: Engine, c: Case, mapSize: (s: string) => number) {
  const { ctx, log } = recorder();
  if (c.landscape) { const s = e.generateLandscape(c.terrain, c.seed, 512, 512, c.opts), scene = digest(s); e.renderScene(ctx, s, 512, 512, c.terrain, 10, "miles"); return `${scene}-${digest(log)}`; }
  const s = e.generateFull(c.terrain, c.seed, c.opts), n = mapSize(c.opts.size as string), scene = digest(s);
  e.renderFull(ctx, s, n, n, c.terrain, 6, "miles", "Test");
  return `${scene}-${digest(log)}`;
}
