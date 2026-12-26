/*
 * Which generator draws a map.
 *
 * A map block without an `engine` line was written before there was a choice, so
 * it is engine 1, now and always. New maps say `engine: 2`. When engine 2 has been
 * released, it is frozen as well, and the next change to a layout is engine 3.
 */
import { generateFull as full1 } from "./engine1/generate";
import { generateLandscape } from "./engine1/landscape";
import { renderFull as draw1, renderScene as scene1 } from "./engine1/render";
import { generateFull as full2 } from "./engine2/generate";
import { renderFull as draw2, renderScene as scene2 } from "./engine2/render";
import type { Scene } from "./types";

export { MAP_SIZE_BY_SIZE } from "./engine1/buildings";

export const ORIGINAL_ENGINE = 1;
export const LATEST_ENGINE = 2;

type Draw = (ctx: CanvasRenderingContext2D, scene: Scene, w: number, h: number, title: string, mapDistance?: number, unit?: string, name?: string) => void;
export interface Engine {
  generateFull: (terrain: string, seed: string, opts: Record<string, unknown>) => Scene & Record<string, any>;
  generateLandscape: (terrain: string, seed: string, w: number, h: number, opts: Record<string, unknown>) => Scene;
  renderFull: Draw;
  renderScene: Draw;
}
const ENGINES: Record<number, Engine> = {
  1: { generateFull: full1 as Engine["generateFull"], generateLandscape: generateLandscape as Engine["generateLandscape"], renderFull: draw1 as Draw, renderScene: scene1 as Draw },
  // Landscape-only maps have no town to correct, so they differ only in how the bank is drawn.
  2: { generateFull: full2 as Engine["generateFull"], generateLandscape: generateLandscape as Engine["generateLandscape"], renderFull: draw2 as Draw, renderScene: scene2 as Draw },
};
export const engineFor = (n: number | undefined): Engine => ENGINES[n ?? ORIGINAL_ENGINE] ?? ENGINES[ORIGINAL_ENGINE];
