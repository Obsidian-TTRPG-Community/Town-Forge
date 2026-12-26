/*
 * Shared types: geometry, options, and everything a generated map is made of.
 *
 * src/ was reconstructed by decompiling an esbuild bundle, so it arrived with
 * every annotation erased — which is why the plugin review reports thousands of
 * `no-unsafe-*` findings. They almost all trace back to two things: function
 * parameters with no declared type, and class fields assigned in a constructor
 * but never declared. Annotating a module's boundary fixes it and everything
 * downstream of it, so these shared aliases are the foundation for that work.
 *
 * Types only — this file emits no JavaScript and cannot change the bundle.
 */

export type { Extent } from "./engine2/extent";
import type { Extent } from "./engine2/extent";

/** A 2D point. The single most common shape in the codebase. */
export interface Point {
  x: number;
  y: number;
}

/** An open polyline or a closed polygon; the distinction is by use, not type. */
export type Poly = Point[];

/** A seeded random source returning [0, 1). Produced by `makeRng`. */
export type Rng = () => number;

/** Which map edges a feature applies to. */
export interface EdgeFlags {
  N: boolean;
  E: boolean;
  S: boolean;
  W: boolean;
}

/**
 * The preview panel's live control state — what the sliders, dropdowns and
 * tri-state buttons are currently set to. Persisted across `rebuild()` so an
 * in-progress map survives a settings toggle.
 *
 * The tri-state fields (walls/castle/temple/market/barracks/tower) are
 * "auto" | "on" | "off", and `direction` is one of DIRECTIONS; they are typed as
 * string because the values are compared against the exported arrays above
 * rather than a union.
 */
export type Tri = "auto" | "on" | "off";

export interface MapState {
  /** Which generator draws the map; see engines.ts. */
  engine: number;
  extent: Extent;
  terrain: string;
  seed: string;
  name: string;
  mode: string;
  settlement: string;
  roughness: number;
  octaves: number;
  direction: string;
  mountainEdges: EdgeFlags;
  edges: EdgeFlags;
  edgesAuto: boolean;
  farm: number;
  forest: number;
  mountain: number;
  walls: Tri;
  castle: Tri;
  temple: Tri;
  market: Tri;
  barracks: Tri;
  tower: Tri;
}

/** Word lists a pin type draws names from when `nameMode` is "builtin". */
export interface PinNameLists {
  surnames?: string[];
  adjectives?: string[];
  nouns?: string[];
  proper?: string[];
}

/**
 * One configurable pin type: what gets placed on the map and what note is
 * written for it. `anchored` types attach to a real structure Town Forge builds
 * (castle, dock…), `sampled` types scatter over ordinary houses, `both` does
 * either. `nameJs` is the user-authored name hook, used when nameMode is "js".
 */
export interface PinType {
  id: string;
  noteType: string;
  enabled: boolean;
  icon: string;
  layerName: string;
  placement: string;
  countMin: number;
  countMax: number;
  countMode: string;
  nameMode: string;
  anchor?: string;
  nameLists?: PinNameLists;
  nameJs?: string;
  subtypes?: string[];
}

/**
 * Persisted plugin settings (data.json). Named `tfSettings` on the plugin rather
 * than `settings`, because Obsidian 1.13 added a `settings` property to `Plugin`
 * itself and the two would collide — see CHANGELOG 1.2.1.
 */
export interface TownForgeSettings {
  scaleMultiplier: number;
  distanceUnit: string;
  exportFolder: string;
  templateFolder: string;
  pinTypes: PinType[];
  openAfterExport: boolean;
  groupNotesByType: boolean;
  enableZoomMapExport: boolean;
  showTroubleshoot: boolean;
  offerUpgrade: boolean;
  /** Name scripts the user has agreed to run, word for word. See `scriptToRun`. */
  allowedNameScripts?: string[];
}

/**
 * A parsed `town-forge` code block (or the `townforge-*` note properties that
 * stand in for one). Only the first eight keys are always present — the rest are
 * written by `parseConfig` as it encounters the matching lines, so they are
 * optional here.
 */
export interface MapConfig {
  /** Absent on every map made before engine 2, which therefore stays on engine 1. */
  engine?: number;
  /** How far the settlement spreads (engine 2). Absent means engine 1's fixed extent. */
  extent?: Extent;
  terrain: string;
  seed: string;
  size: number;
  roughness: number;
  octaves: number;
  mode: string;
  settlement: string;
  landmarks: Overrides;
  name?: string;
  unit?: string;
  scale?: number;
  seaSide?: string;
  mountainSide?: string;
  peaks?: number;
  forest?: number;
  farms?: number;
  edges?: EdgeFlags;
}

/** A pair of numbers: a direction, a size, or a grid cell, depending on use. */
export type Pair = [number, number];

/** The per-map options a `town-forge` block or the panel passes to a generator. */
export interface GenerateOptions {
  mode?: string;
  size?: string;
  extent?: Extent;
  roughness?: number;
  octaves?: number;
  riverWidth?: number;
  lakeSize?: number;
  rangeLen?: number;
  peakCount?: number;
  seaSide?: string;
  mountainSide?: string;
  showForest?: boolean;
  showRoads?: boolean;
  enabledEdges?: EdgeFlags;
  overrides?: Overrides;
}

/** Landmark switches and densities. Undefined means "let the seed decide". */
export interface Overrides {
  walls?: boolean;
  castle?: boolean;
  cathedral?: boolean;
  market?: boolean;
  barracks?: boolean;
  tower?: boolean;
  farmDensity?: number;
  forestDensity?: number;
}
export type LandmarkSwitch = "walls" | "castle" | "cathedral" | "market" | "barracks" | "tower";

/** Terrain noise; see rng.ts. */
export interface NoiseSource {
  sample(x: number, y: number): number;
  fbm(x: number, y: number, octaves: number, persistence: number): number;
}

/** A* costs, indexed [row][column]. Infinity is impassable. */
export type CostGrid = number[][];

/** A point on a mountain ridge: `w` is how wide the slopes spread, `h` the height. */
export interface SpinePoint extends Point { w: number; h: number }
export interface HeightField { H: Float32Array; GW: number; GH: number; cell: number; minx: number; miny: number; maxH: number }
export interface Mountain {
  spines: SpinePoint[][];
  crag: number;
  widthVar: number;
  k: number;
  seed: number;
  /** Heights, worked out on first drawing. */
  _field?: HeightField;
}

export interface Forest { cx: number; cy: number; polygon: Poly; big: boolean }

export interface Road {
  points: Poly;
  /** "arterial", "sub_road" or "bridge" */
  class: string;
  /** "primary", "branch", "sub_road" or "bridge" */
  role?: string;
  /** Which bank of a river it is on. */
  side?: string;
  town_site?: Point;
}
/** A lane to something outside the town. */
export interface Lane { points: Poly }

/** City houses have an outline; village houses are a size and an angle. */
export interface House { centre: Point; size: Pair; angle: number; polygon?: Poly }
export interface Outbuilding { type: string; centre: Point; size: Pair; angle: number }
export interface Farm { polygon: Poly; hatchAngle: number; house?: Point }

export interface Boat { pos: Point; angle: number; len: number }
export interface Dock { quay: Poly; jetties: Poly[]; boats: Boat[]; warehouses: Poly[]; lane: Poly; shorePt: Point; inward: Point }

export interface Gate { pos: Point; angle: number; ringI: number }
export interface WallRing { ring: Poly; gates: Gate[]; towers: Poly; open?: boolean }
export interface CityWalls extends WallRing { rings?: WallRing[] }

/** A round feature: a fountain, an apse, a drill square. */
export interface Disc { pos: Point; r: number }
interface LandmarkBase { centre: Point; /** Ground the landmark takes; houses on it are removed. */ clearPoly: Poly }
export interface Castle extends LandmarkBase { type: "castle"; bailey: Poly; towers: Poly; keep: Poly; gate: Point; gateAngle: number; approach: Poly }
export interface Cathedral extends LandmarkBase { type: "cathedral"; nave: Poly; transept: Poly; apse: Disc; angle: number; outline: Poly }
export interface Market extends LandmarkBase { type: "market"; plaza: Poly; stalls: Poly[]; feature: Disc }
export interface Barracks extends LandmarkBase { type: "barracks"; yard: Poly; halls: Poly[]; drill: Disc; angle: number }
export interface Tower extends LandmarkBase { type: "tower"; radius: number; basePoly: Poly; lane: Poly }
export type Landmark = Castle | Cathedral | Market | Barracks | Tower;
/** Somewhere a new landmark must keep clear of: x, y, radius. */
export type Avoid = [number, number, number];

/**
 * A generated map, built up in stages by `generateFull`: terrain and water first,
 * then roads, then what sits on the blocks. Everything beyond `terrain` is
 * optional and present only for the modes that produce it.
 */
export interface Scene {
  terrain: string;
  size?: string;
  water: Poly | null;
  centreline: Poly | null;
  ridges: Poly[] | null;
  riverWidth?: number;
  mountains?: Mountain[];
  mountainSide?: string;
  townSite?: Point | null;
  roads?: Road[];
  outlanes?: Lane[];
  walls?: CityWalls | null;
  street_base?: Poly[];
  houses?: House[];
  outbuildings?: Outbuilding[];
  footprint?: Poly;
  parks?: Poly[];
  forests?: Forest[];
  farms?: Farm[];
  dock?: Dock | null;
  landmarks?: Landmark[];
}

/** One pin to be written to an exported map. */
export interface Slot {
  pinTypeId: string;
  noteType: string;
  icon: string;
  layerName: string;
  px: Point;
  index: number;
  seed: number;
}
/** A pin with its name decided, ready to become a note and a marker. */
export interface Place { name: string; buildingType: string; noteType: string; layerName: string; px: Point; icon: string; subtype?: string; noteTitle?: string }
