import assert from "node:assert/strict";
import { test } from "node:test";
import { engineFor, LATEST_ENGINE, MAP_SIZE_BY_SIZE, ORIGINAL_ENGINE } from "../src/engines";
import { corners, Shore } from "../src/engine2/shore";
import { isHeld, parsePinTypesJson, scriptToRun, scriptsIn } from "../src/pintypes";
import { setEngineLine } from "../src/upgrade";
import golden from "./engine1.fingerprints.json";
import released2 from "./engine2.fingerprints.json";
import { cases, cases2, digest, fingerprint, optsFor, SIZES } from "./fingerprint";

const mapSize = (s: string) => (MAP_SIZE_BY_SIZE as Record<string, number>)[s];
const v1 = engineFor(1), v2 = engineFor(2);
const make = (e: typeof v1, terrain: string, size: string, seed: string, ov = {}, extent?: string) => e.generateFull(terrain, seed, optsFor(size, ov, extent ? { extent } : {})) as any;
const spots = (q: any) => digest((q.houses ?? []).map((h: any) => h.centre));

test("engine 1 draws every existing map exactly as 1.2.4 did", () => {
  const all = cases(), known = golden as Record<string, string>;
  assert.equal(all.length, Object.keys(known).length);
  const moved = all.filter((c) => fingerprint(v1 as any, c, mapSize) !== known[c.id]).map((c) => c.id);
  assert.deepEqual(moved, []);
});
test("engine 2 draws every map exactly as 1.3.0 did", () => {
  const all = cases2(), known = released2 as Record<string, string>;
  assert.equal(all.length, Object.keys(known).length);
  assert.deepEqual(all.filter((c) => fingerprint(v2 as any, c, mapSize) !== known[c.id]).map((c) => c.id), []);
});
test("a map with no version, or a nonsense one, is engine 1", () => {
  assert.equal(engineFor(undefined), v1); assert.equal(engineFor(0), v1); assert.equal(engineFor(99), v1);
  assert.equal(ORIGINAL_ENGINE, 1); assert.equal(engineFor(LATEST_ENGINE), v2);
});
test("engine 2 is the same as engine 1 away from water", () => {
  for (const t of ["inland", "mountain"]) for (const s of SIZES) {
    const a = make(v1, t, s, "frostkey"), b = make(v2, t, s, "frostkey");
    for (const k of Object.keys(a)) assert.equal(digest(b[k]), digest(a[k]), `${t} ${s}: ${k}`);
  }
});
test("engine 2 keeps the same river and always gives the same map", () => {
  const a = make(v2, "river", "city", "gan-3"), b = make(v2, "river", "city", "gan-3");
  assert.equal(digest(a), digest(b));
  for (const t of ["river", "coastal", "lake"]) for (const seed of ["ashwick", "frostkey", "chk8"]) {
    assert.equal(digest(make(v1, t, "town", seed).water), digest(make(v2, t, "town", seed).water), `${t} ${seed}`);
    const p = make(v1, t, "city", seed).water[0], q = make(v2, t, "city", seed).water[0];
    assert.ok(Math.hypot(p.x - q.x, p.y - q.y) < 8, `${t} city ${seed} shifted ${Math.hypot(p.x - q.x, p.y - q.y).toFixed(1)} px`);
  }
});
test("nothing in engine 2 stands in the water", () => {
  for (const t of ["river", "coastal", "lake"]) for (const s of ["village", "large_town", "small_city", "city", "metropolis"]) for (const [seed, extent] of [["frostkey"], ["chk7"], ["chk8"], ["chk11"], ["v1", "small"], ["v2", "large"]]) {
    const q = make(v2, t, s, seed, {}, extent), size = mapSize(s), shore = new Shore(q.water), where = `${t} ${s} ${seed}`;
    const dry = (what: string, pts: { x: number; y: number }[]) => { for (const p of pts) if (p.x > 0 && p.y > 0 && p.x < size && p.y < size) assert.ok(shore.at(p).d > -2, `${where}: ${what} is ${(-shore.at(p).d).toFixed(1)} px out`); };
    for (const h of q.houses) dry("a house", corners(h));
    for (const b of q.street_base ?? []) dry("a street", b);
    for (const b of q.parks ?? []) dry("a park", b);
    for (const r of q.walls?.rings ?? []) dry("a wall", r.ring);
    for (const r of q.roads) if (r.class !== "bridge") dry("a road", r.points);
    if (!extent) assert.ok(q.houses.length >= make(v1, t, s, seed).houses.length * 0.7, `${where} lost too many houses`);
  }
});
test("the forest and farm sliders leave the town alone in engine 2", () => {
  for (const t of ["river", "inland"]) for (const s of ["town", "city"]) {
    const base = make(v2, t, s, "ashwick");
    for (const ov of [{ forestDensity: 0 }, { forestDensity: 0.5 }, { forestDensity: 2 }, { farmDensity: 3 }]) { const q = make(v2, t, s, "ashwick", ov); assert.equal(spots(q), spots(base)); assert.equal(digest(q.water), digest(base.water)); }
    const more = make(v2, t, s, "ashwick", { forestDensity: 2 }), some = make(v2, t, s, "ashwick", { forestDensity: 0.5 });
    assert.ok(more.forests.length > base.forests.length && some.forests.length < base.forests.length);
    assert.equal(digest(more.forests.slice(0, base.forests.length)), digest(base.forests));
  }
});
test("landmark switches do not slide the map or move the other landmarks in engine 2", () => {
  for (const seed of ["frostkey", "ashwick", "chk3"]) {
    const base = make(v2, "river", "city", seed);
    for (const k of ["walls", "tower", "market"]) for (const on of [true, false]) assert.equal(digest(make(v2, "river", "city", seed, { [k]: on }).water), digest(base.water), `${seed} ${k} ${on}`);
  }
});
test("settlements climb in size, and vary within a size", () => {
  const seeds = ["a", "b", "c", "d", "e", "f", "g"], medians: number[] = [];
  for (const s of SIZES) {
    const n = seeds.map((k) => make(v2, "inland", s, k, {}, "auto").houses.length).sort((a, b) => a - b);
    medians.push(n[3]);
    assert.ok(n[6] >= n[0] * 1.3, `${s} hardly varies: ${n}`);
    assert.ok(make(v2, "inland", s, "a", {}, "large").houses.length > make(v2, "inland", s, "a", {}, "small").houses.length, s);
  }
  for (let i = 1; i < medians.length; i++) assert.ok(medians[i] > medians[i - 1] * 1.2, `sizes do not climb: ${medians}`);
});
test("an old map moved to engine 2 keeps its extent", () => {
  assert.equal(digest(make(v2, "inland", "town", "a")), digest(make(v2, "inland", "town", "a", {}, "classic")));
});
test("upgrading a note changes one line and nothing else", () => {
  const note = "# Town\n\n```town-forge\nseed: a\n```\ntext\n";
  assert.equal(setEngineLine(note, 2, 4, 2), "# Town\n\n```town-forge\nengine: 2\nseed: a\n```\ntext\n");
  assert.equal(setEngineLine("```town-forge\nseed: a\nengine: 1\n```", 0, 3, 2), "```town-forge\nseed: a\nengine: 2\n```");
  assert.equal(setEngineLine("> ~~~town-forge\n> seed: a\n> ~~~", 0, 2, 2), "> ~~~town-forge\n> engine: 2\n> seed: a\n> ~~~");
  assert.equal(setEngineLine("```town-forge\r\n```\r\n", 0, 1, 2), "```town-forge\r\nengine: 2\r\n```\r\n");
  assert.equal(setEngineLine(note, 0, 4, 2), null);
  // Another map's engine line further down must be left alone.
  const two = "```town-forge\nseed: a\n```\n```town-forge\nengine: 1\n```";
  assert.equal(setEngineLine(two, 0, 2, 2), "```town-forge\nengine: 2\nseed: a\n```\n```town-forge\nengine: 1\n```");
});

test("a name script from pasted settings doesn't run until it is allowed", () => {
  const js = 'return "Bree"';
  const { types } = parsePinTypesJson(JSON.stringify([{ noteType: "Inn", nameMode: "js", nameJs: js, allowed: true, allowedNameScripts: [js] }]));
  const inn = types![0];
  assert.ok(isHeld(inn, []));
  assert.equal(scriptToRun(inn, []), "");
  assert.equal(scriptToRun(inn, scriptsIn(types!)), js);
  assert.equal(scriptToRun({ ...inn, nameJs: js + " " }, [js]), "", "an edited script needs asking about again");
  assert.equal(scriptToRun({ ...inn, nameMode: "builtin" }, [js]), "");
});
