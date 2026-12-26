/*
 * Keeps the town on dry land.
 *
 * Engine 1 only asks whether the CENTRE of a block or house is in the water, so
 * anything straddling the bank was drawn over the river. City blocks were the
 * worst: the footprint is cut in two by straight lines, and where the bank curves
 * inward those lines run straight across the water.
 *
 * Everything here works on a finished layout, so no random numbers are used and
 * nothing away from the water can move.
 */
import type { Point, Poly } from "../types";
import { pointInPolygonNonzero } from "../engine1/geometry";

/** Streets are drawn 4 px wider than their block, and walls stand about 9 px outside it. */
export const BLOCK_CLEARANCE = 16;
export const WALL_CLEARANCE = 5;
export const HOUSE_CLEARANCE = 3;

const CELL = 48;
const FAR = 96;

export function area(poly: Poly): number {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    a += p.x * q.y - q.x * p.y;
  }
  return Math.abs(a) / 2;
}
export function centroid(poly: Poly): Point {
  let a = 0, x = 0, y = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], c = p.x * q.y - q.x * p.y;
    a += c; x += (p.x + q.x) * c; y += (p.y + q.y) * c;
  }
  if (Math.abs(a) < 1e-9) return { ...poly[0] };
  return { x: x / (3 * a), y: y / (3 * a) };
}

export class Shore {
  private readonly cells = new Map<string, number[]>();

  constructor(readonly water: Poly) {
    for (let i = 0; i < water.length; i++) {
      const a = water[i], b = water[(i + 1) % water.length];
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (CELL / 2)));
      let last = "";
      for (let k = 0; k <= n; k++) {
        const key = `${Math.floor((a.x + ((b.x - a.x) * k) / n) / CELL)},${Math.floor((a.y + ((b.y - a.y) * k) / n) / CELL)}`;
        if (key === last) continue;
        last = key;
        const list = this.cells.get(key);
        if (list) { if (list[list.length - 1] !== i) list.push(i); } else this.cells.set(key, [i]);
      }
    }
  }

  /** Height above the waterline: positive on land, negative in the water, with the nearest point on the bank. */
  at(p: Point): { d: number; bank: Point | null } {
    const cx = Math.floor(p.x / CELL), cy = Math.floor(p.y / CELL);
    let best = FAR, bank: Point | null = null;
    for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) {
      const list = this.cells.get(`${x},${y}`);
      if (!list) continue;
      for (const i of list) {
        const a = this.water[i], b = this.water[(i + 1) % this.water.length];
        const ex = b.x - a.x, ey = b.y - a.y, l2 = ex * ex + ey * ey;
        const t = l2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * ex + (p.y - a.y) * ey) / l2));
        const qx = a.x + ex * t, qy = a.y + ey * t, d = Math.hypot(p.x - qx, p.y - qy);
        if (d < best) { best = d; bank = { x: qx, y: qy }; }
      }
    }
    return { d: pointInPolygonNonzero(p, this.water) ? -best : best, bank };
  }

  /** Move a point straight back from the bank until it stands clear of it. */
  push(p: Point, clear: number): Point {
    let q = p;
    for (let k = 0; k < 4; k++) {
      const { d, bank } = this.at(q);
      if (d >= clear || !bank) return q;
      let nx = d < 0 ? bank.x - q.x : q.x - bank.x, ny = d < 0 ? bank.y - q.y : q.y - bank.y;
      const l = Math.hypot(nx, ny);
      if (l < 1e-6) return q;
      nx /= l; ny /= l;
      q = { x: bank.x + nx * (clear + 0.25), y: bank.y + ny * (clear + 0.25) };
    }
    return q;
  }

  /**
   * Straight cuts that trim a shape back from the water, deepest intrusion first.
   * Straight, because a town's waterfront is built that way. Null means there is
   * no sensible shape left.
   */
  cuts(poly: Poly, clear: number, maxCuts = 14): Cut[] | null {
    let cur = poly;
    const out: Cut[] = [];
    for (let k = 0; k <= maxCuts; k++) {
      let worst = clear - 0.75, at: Point | null = null, hit: { d: number; bank: Point | null } | null = null;
      for (const p of outline(cur, 5)) {
        const s = this.at(p);
        if (s.d < worst) { worst = s.d; at = p; hit = s; }
      }
      if (!at || !hit) return out;
      if (!hit.bank || k === maxCuts) return null;
      const s = hit.d < 0 ? -1 : 1, l = Math.hypot(at.x - hit.bank.x, at.y - hit.bank.y);
      if (l < 1e-6) return null;
      const n = { x: (s * (at.x - hit.bank.x)) / l, y: (s * (at.y - hit.bank.y)) / l };
      const cut = { x: hit.bank.x + n.x * clear, y: hit.bank.y + n.y * clear, nx: n.x, ny: n.y };
      out.push(cut);
      cur = applyCut(cur, cut);
      if (cur.length < 3) return null;
    }
    return null;
  }
}

/** Keep the side of a line that its normal points to. */
export interface Cut { x: number; y: number; nx: number; ny: number }
export function applyCut(poly: Poly, c: Cut): Poly {
  const out: Poly = [];
  const side = (p: Point) => (p.x - c.x) * c.nx + (p.y - c.y) * c.ny;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], sa = side(a), sb = side(b);
    if (sa >= 0) out.push(a);
    if (sa >= 0 !== sb >= 0) { const t = sa / (sa - sb); out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); }
  }
  return out;
}
function outline(poly: Poly, step: number): Poly {
  const out: Poly = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
    for (let k = 0; k < n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }
  return out;
}

export interface House { centre: Point; size: [number, number]; angle: number; polygon?: Poly }
export const corners = (h: House): Poly => h.polygon ?? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
  const x = (u * h.size[0]) / 2, y = (v * h.size[1]) / 2, c = Math.cos(h.angle), s = Math.sin(h.angle);
  return { x: h.centre.x + x * c - y * s, y: h.centre.y + x * s + y * c };
});

/** Trim city blocks to the bank, and the houses and parks in them along the same lines. */
export function dryCity(scene: { street_base?: Poly[]; parks?: Poly[] }, houses: House[], shore: Shore): House[] {
  const trim = (poly: Poly) => {
    const cuts = shore.cuts(poly, BLOCK_CLEARANCE);
    if (!cuts) return { cuts: null, poly: null };
    const cut = cuts.reduce(applyCut, poly);
    return cuts.length && (cut.length < 3 || area(cut) < Math.max(160, area(poly) * 0.25)) ? { cuts: null, poly: null } : { cuts, poly: cut };
  };
  scene.parks = (scene.parks ?? []).map((p) => trim(p).poly).filter((p): p is Poly => !!p);
  const blocks: Poly[] = [], out: House[] = [];
  const left = new Set(houses);
  for (const block of scene.street_base ?? []) {
    const t = trim(block);
    if (t.poly && t.cuts && !t.cuts.length) { blocks.push(block); continue; }
    const mine = [...left].filter((h) => pointInPolygonNonzero(h.centre, block));
    for (const h of mine) left.delete(h);
    if (!t.poly || !t.cuts) continue;
    blocks.push(t.poly);
    for (const h of mine) {
      if (!h.polygon) continue;
      // Hold the houses a little inside the street edge, as everywhere else in the town.
      const p = t.cuts.map((c) => ({ ...c, x: c.x + c.nx * 2.2, y: c.y + c.ny * 2.2 })).reduce(applyCut, h.polygon);
      if (p === h.polygon) out.push(h);
      else if (p.length >= 3 && area(p) > Math.max(26, area(h.polygon) * 0.35)) out.push({ ...h, polygon: p, centre: centroid(p) });
    }
  }
  scene.street_base = blocks;
  return houses.filter((h) => left.has(h)).concat(out);
}

/** Step village houses back from the water, or drop one that has nowhere to go. */
export function dryHouses(houses: House[], shore: Shore): House[] {
  const out: House[] = [];
  const wet: House[] = [];
  const depth = (h: House) => { let worst = Infinity, bank: Point | null = null, at = h.centre; for (const p of outline(corners(h), 4)) { const s = shore.at(p); if (s.d < worst) { worst = s.d; bank = s.bank; at = p; } } return { worst, bank, at }; };
  for (const h of houses) (depth(h).worst < HOUSE_CLEARANCE ? wet : out).push(h);
  for (const h of wet) {
    let cur: House | null = h;
    for (let k = 0; k < 4 && cur; k++) {
      const { worst, at } = depth(cur);
      if (worst >= HOUSE_CLEARANCE - 0.5) break;
      const to = shore.push(at, HOUSE_CLEARANCE), dx = to.x - at.x, dy = to.y - at.y;
      const next: House = { ...cur, centre: { x: cur.centre.x + dx, y: cur.centre.y + dy } };
      if (cur.polygon) next.polygon = cur.polygon.map((p) => ({ x: p.x + dx, y: p.y + dy }));
      cur = Math.hypot(next.centre.x - h.centre.x, next.centre.y - h.centre.y) > 26 ? null : next;
    }
    if (!cur || depth(cur).worst < HOUSE_CLEARANCE - 1) continue;
    const r = Math.hypot(...cur.size) / 2;
    if (out.some((o) => Math.hypot(o.centre.x - cur.centre.x, o.centre.y - cur.centre.y) < (r + Math.hypot(...o.size) / 2) * 0.72)) continue;
    out.push(cur);
  }
  return out;
}

interface Gate { pos: Point; angle: number; ringI: number }
interface Ring { ring: Poly; gates: Gate[]; towers: Poly; open?: boolean }
export type Walls = Ring & { rings?: Ring[] };
/** Bring city walls that wandered into the water back onto the bank. */
export function dryWalls(walls: Walls, shore: Shore): Walls {
  const fix = (r: Ring): Ring => {
    const moved = r.ring.map((p) => shore.push(p, WALL_CLEARANCE));
    // A stretch between two dry points can still cut a corner over the water.
    const ring: Poly = [];
    moved.forEach((p, i) => {
      ring.push(p);
      if (r.open && i === moved.length - 1) return;
      const q = moved[(i + 1) % moved.length], gap = Math.hypot(q.x - p.x, q.y - p.y), n = Math.ceil(gap / 5);
      for (let k = 1; k < n; k++) {
        const m = { x: p.x + ((q.x - p.x) * k) / n, y: p.y + ((q.y - p.y) * k) / n };
        if (shore.at(m).d < WALL_CLEARANCE - 2) ring.push(shore.push(m, WALL_CLEARANCE));
      }
    });
    return { ...r, ring, towers: r.towers.map((p) => shore.push(p, WALL_CLEARANCE)), gates: r.gates.map((g) => ({ ...g, pos: shore.push(g.pos, WALL_CLEARANCE) })) };
  };
  const rings = (walls.rings ?? [walls]).map(fix);
  return { ...walls, ...rings[0], rings };
}

interface Road { points: Poly; class?: string; role?: string }
/** A road that runs over water becomes a bridge there. One that runs out into it stops at the bank. */
export function bridgeRoads<T extends Road>(roads: T[], shore: Shore, longest: number): T[] {
  const out: T[] = [];
  for (const road of roads) {
    if (road.class === "bridge" || road.points.length < 2) { out.push(road); continue; }
    const pts: Poly = [];
    road.points.forEach((p, i) => { const q = road.points[i + 1]; pts.push(p); if (q) { const n = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 8); for (let k = 1; k < n; k++) pts.push({ x: p.x + ((q.x - p.x) * k) / n, y: p.y + ((q.y - p.y) * k) / n }); } });
    const wet = pts.map((p) => shore.at(p).d < -1);
    if (!wet.some(Boolean)) { out.push(road); continue; }
    let run: Poly = [];
    const land = () => { if (run.length > 1) out.push({ ...road, points: run }); run = []; };
    for (let i = 0; i < pts.length; i++) {
      if (!wet[i]) { run.push(pts[i]); continue; }
      let j = i; while (j < pts.length && wet[j]) j++;
      const a = pts[i - 1], b = pts[j];
      land();
      if (a && b && Math.hypot(b.x - a.x, b.y - a.y) <= longest) out.push({ ...road, points: [a, b], class: "bridge", role: "bridge" });
      i = j - 1;
    }
    land();
  }
  return out;
}
