/*
 * Engine 1's settlement builder in the same order and on the same random numbers,
 * with two differences:
 *
 *  - the layout is trimmed to dry land as soon as the houses are placed, so walls,
 *    landmarks and docks are built against a clean bank;
 *  - switching a landmark on or off no longer reshuffles what comes after it. The
 *    all-automatic town is built first to note where each step starts in the random
 *    sequence, and the requested town starts each step from the same place.
 */
import * as v1 from "../engine1/buildings";
import { pointInPolygon } from "../engine1/geometry";
import { buildCostGrid, findOpenTownsite } from "../engine1/roads";
import type { Plan } from "./extent";
import type { SeekableRng } from "./rng";
import { area, BLOCK_CLEARANCE, bridgeRoads, dryCity, dryHouses, dryWalls, Shore } from "./shore";
import type { Avoid, House, Landmark, LandmarkSwitch, Overrides, Point, Rng, Road, Scene } from "../types";

const CASTLE: Record<string, number> = { small_city: 0.4, city: 0.6, large_city: 0.8, metropolis: 1 };
const CATHEDRAL: Record<string, number> = { small_city: 0.3, city: 0.55, large_city: 0.75, metropolis: 0.9 };
const BARRACKS: Record<string, number> = { small_city: 0.3, city: 0.45, large_city: 0.6, metropolis: 0.75 };
const MARKET_SLOTS: Record<string, number> = { small_city: 1, city: 1, large_city: 2, metropolis: 3 };
const MARKET: Record<string, number> = { small_city: 0.6, city: 0.75, large_city: 0.7, metropolis: 0.7 };
const WALLS: Record<string, number> = { small_city: 0.5, city: 0.65, large_city: 0.8, metropolis: 0.9 };
const SWITCHES: LandmarkSwitch[] = ["walls", "castle", "cathedral", "market", "barracks", "tower"];

/** Copy what the later steps change; share the large things they only read. */
const SHARED = new Set(["water", "centreline", "ridges", "mountains", "forests", "footprint"]);
function copyScene(scene: Scene): Scene {
  const copy = (v: unknown): unknown => (Array.isArray(v) ? v.map(copy) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, copy(x)])) : v);
  return Object.fromEntries(Object.entries(scene).map(([k, v]) => [k, SHARED.has(k) ? v : copy(v)])) as unknown as Scene;
}

export function buildSettlement(rng: SeekableRng, scene: Scene, w: number, h: number, size: string, terrain: string, overrides: Overrides, cropSize: number, plan: Plan) {
  const roads = scene.roads;
  let townSite = roads?.find((r) => r.town_site)?.town_site ?? null;
  if (!townSite) return { houses: [], frame: [] };
  const { zone, lanes, houses: target, arm } = plan, isCity = arm !== null;
  const shore = scene.water ? new Shore(scene.water) : null;

  if (!isCity && terrain === "coastal" && scene.water) {
    let nearest = scene.water[0], nd = Infinity;
    for (const p of scene.water) { const d2 = (p.x - townSite.x) ** 2 + (p.y - townSite.y) ** 2; if (d2 < nd) { nd = d2; nearest = p; } }
    const dmin = Math.hypot(nearest.x - townSite.x, nearest.y - townSite.y), want = zone * 0.5;
    if (dmin < want) {
      const ix = townSite.x - nearest.x, iy = townSite.y - nearest.y, il = Math.hypot(ix, iy) || 1, push = want - dmin, m = Math.min(w, h) * 0.06;
      townSite = { x: Math.max(m, Math.min(w - m, townSite.x + (ix / il) * push)), y: Math.max(m, Math.min(h - m, townSite.y + (iy / il) * push)) };
      for (const road of roads) road.town_site = townSite;
    }
  }
  if (plan.grown && !isCity && scene.forests) {
    // A town that has grown has felled the woods in its middle. Copses at the edge stay.
    scene.forests = scene.forests.filter((f) => Math.hypot(f.cx - townSite.x, f.cy - townSite.y) - Math.sqrt(area(f.polygon) / Math.PI) * 0.6 > zone * 0.8);
  }
  if (!isCity) roads.push(...v1.generateSubRoads(rng, scene, w, h, townSite, zone, lanes, terrain));
  const place = () => isCity ? v1.placeHousesCity(rng, scene, w, h, townSite, zone, arm, target, terrain, size) : v1.placeHouses(rng, scene, w, h, townSite, zone, target, terrain);
  let houses = place();
  if (!houses.length) {
    const { grid, cellW, cellH } = buildCostGrid(scene, w, h);
    const moved = findOpenTownsite(rng, grid, w, h, cellW, cellH, scene, terrain);
    if (moved !== null && (moved.x !== townSite.x || moved.y !== townSite.y)) {
      townSite = moved;
      for (const road of roads) road.town_site = townSite;
      houses = place();
    }
  }
  const untrimmed = houses;
  if (shore) houses = isCity ? dryCity(scene, houses, shore) : dryHouses(houses, shore);
  scene.houses = houses;
  if (plan.grown && !isCity) scene.roads = endLanesAtHouses(roads, houses);
  if (isCity && terrain === "river" && scene.centreline && scene.water) v1.ensureRiverBridge(rng, scene, w, h);

  const args = { townSite, zone, w, h, size, terrain, cropSize, isCity, shore };
  const asked = isCity && SWITCHES.some((k) => overrides?.[k] !== void 0);
  if (!asked) {
    finish(rng, scene, overrides, args, () => {});
    return { houses: scene.houses, frame: frameOf(untrimmed, scene, isCity) };
  }
  const starts = new Map<string, number>(), auto = copyScene(scene);
  finish(rng, auto, { farmDensity: overrides?.farmDensity }, args, (step: string) => starts.set(step, rng.state));
  finish(rng, scene, overrides, args, (step: string) => { if (starts.has(step)) rng.state = starts.get(step); });
  return { houses: scene.houses, frame: frameOf(untrimmed, auto, isCity) };
}

/**
 * The houses the map is centred on: engine 1's, before any were trimmed, and from the
 * all-automatic town. So the river sits where it always did, whatever is switched on.
 */
function frameOf(untrimmed: House[], scene: Scene, isCity: boolean) {
  if (!isCity) return untrimmed;
  const cleared = (scene.landmarks ?? []).map((l) => l.clearPoly).filter((p) => p?.length >= 3);
  return untrimmed.filter((q) => !cleared.some((p) => pointInPolygon(q.centre, p))).concat(scene.houses.filter((q) => !q.polygon));
}

/** Lanes are laid before houses, and some reach far past the last one. Stop them there. */
function endLanesAtHouses(roads: Road[], houses: House[]) {
  return roads.flatMap((road: Road) => {
    if (road.role !== "sub_road") return [road];
    // A long empty stretch ends the lane too, even if it comes back round to other houses.
    let last = -1, empty = 0;
    for (let i = 0; i < road.points.length && empty < 95; i++) {
      const p = road.points[i];
      if (i) empty += Math.hypot(p.x - road.points[i - 1].x, p.y - road.points[i - 1].y);
      if (houses.some((q) => Math.hypot(q.centre.x - p.x, q.centre.y - p.y) < 27)) { last = i; empty = 0; }
    }
    if (last < 1) return [];
    let end = last;
    for (let run = 0; end + 1 < road.points.length && run < 14; end++) run += Math.hypot(road.points[end + 1].x - road.points[end].x, road.points[end + 1].y - road.points[end].y);
    return [{ ...road, points: road.points.slice(0, end + 1) }];
  });
}

/** Where and how big: the same for every step. */
interface Site { townSite: Point; zone: number; w: number; h: number; size: string; terrain: string; cropSize: number; isCity: boolean; shore: Shore | null }

function finish(rng: Rng, scene: Scene, overrides: Overrides, { townSite, zone, w, h, size, terrain, cropSize, isCity, shore }: Site, step: (name: string) => void) {
  if (isCity && scene.footprint?.length >= 3) {
    const landmarks = scene.landmarks || [], avoid: Avoid[] = [];
    const add = (lm: Landmark | null, reach: number) => { if (!lm) return; landmarks.push(lm); v1.removeHousesIn(scene, lm.clearPoly); if (reach) avoid.push([lm.centre.x, lm.centre.y, zone * reach]); };
    const roll = (chance: number) => rng() < chance;
    step("castle"); { const r = roll(CASTLE[size] ?? 0.5); if (overrides?.castle ?? r) add(v1.buildCastle(rng, scene, townSite, zone, w, h, overrides?.castle === true), 0.35); }
    step("cathedral"); { const r = roll(CATHEDRAL[size] ?? 0.4); if (overrides?.cathedral ?? r) add(v1.buildCathedral(rng, scene, townSite, zone, w, h, avoid, overrides?.cathedral === true), 0.25); }
    step("barracks"); { const r = roll(BARRACKS[size] ?? 0.4); if (overrides?.barracks ?? r) add(v1.buildBarracks(rng, scene, townSite, zone, w, h, avoid, overrides?.barracks === true), 0.28); }
    for (let i = 0; i < (MARKET_SLOTS[size] ?? 1); i++) {
      step("market" + i);
      const r = roll(MARKET[size] ?? 0.6), want = i === 0 ? overrides?.market ?? r : overrides?.market === false ? false : r;
      if (want) add(v1.buildMarket(rng, scene, townSite, zone, w, h, avoid, i === 0 && overrides?.market === true), 0.2);
    }
    step("tower"); { const r = roll(0.45); if (overrides?.tower ?? r) add(v1.buildTower(rng, scene, townSite, zone, w, h, overrides?.tower === true, cropSize), 0); }
    scene.landmarks = landmarks;
    step("walls");
    const r = roll(WALLS[size] ?? 0.7);
    if (overrides?.walls ?? r) {
      const walls = v1.buildCityWalls(rng, scene, townSite, zone, size, w, h);
      scene.walls = walls && shore ? dryWalls(walls, shore) : walls;
    }
  }
  if (isCity) {
    step("ribbon");
    v1.placeRibbonHouses(rng, scene, townSite, zone, size, w, h, scene.houses);
  }
  step("outbuildings");
  if (size !== "hamlet") v1.placeOutbuildings(rng, scene, townSite, zone, size, w, h);
  if (shore && scene.outbuildings) {
    // Mills belong at the water's edge; everything else steps back from it.
    const mills = scene.outbuildings.filter((b) => b.type === "mill");
    scene.outbuildings = mills.concat(dryHouses(scene.outbuildings.filter((b) => b.type !== "mill"), shore));
  }
  step("dock");
  if (isCity && scene.water) { const dock = v1.buildDock(rng, scene, townSite, zone, size, w, h, terrain); if (dock) scene.dock = dock; }
  step("farms");
  v1.placeFarms(rng, scene, townSite, zone, size, w, h, scene.houses, overrides?.farmDensity ?? 1);
}
export { BLOCK_CLEARANCE, bridgeRoads };
