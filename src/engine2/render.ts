/* Engine 2's drawing: engine 1's look, with a beach and shallows that follow the bank cleanly. */
import { PALETTE, ROAD_COL, STREET_COL, bufferPolygon, drawBarracks, drawCastle, drawCathedral, drawContourMountain, drawDock, drawFarms, drawForests, drawMarket, drawOutbuildings, drawSmallHouse, drawTower, drawVignetteAndTitle, pathPoly, pickRoofColours, rgbLift, strokePolyline } from "../engine1/render";
import type { Scene } from "../types";

export function drawBase(ctx: CanvasRenderingContext2D, scene: Scene, w: number, h: number) {
  ctx.fillStyle = PALETTE.grassBase;
  ctx.fillRect(0, 0, w, h);
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.6);
  g.addColorStop(0, "rgba(175,195,130,0.55)");
  g.addColorStop(1, "rgba(175,195,130,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  if (scene.water) {
    const water = scene.water;
    const beachDist = Math.min(w, h) * 0.02;
    // Drawn as round-jointed strokes along the bank. Engine 1 offset the outline point
    // by point, which folds back on itself at tight bends and leaves slivers.
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = PALETTE.beach;
    ctx.lineWidth = beachDist * 2;
    pathPoly(ctx, water);
    ctx.stroke();
    ctx.fillStyle = PALETTE.waterLight;
    pathPoly(ctx, water);
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = PALETTE.waterDeep;
    ctx.lineWidth = Math.min(w, h) * 16e-3;
    pathPoly(ctx, water);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = "rgba(0,0,0,0.45)";
    ctx.lineWidth = 1.2;
    pathPoly(ctx, water);
    ctx.stroke();
    if (scene.centreline && scene.terrain === "river") {
      ctx.strokeStyle = "rgba(140,178,198,0.6)";
      ctx.lineWidth = Math.max(2, Math.min(w, h) * 6e-3);
      ctx.beginPath();
      ctx.moveTo(scene.centreline[0].x, scene.centreline[0].y);
      for (let i = 1; i < scene.centreline.length; i++) {
        ctx.lineTo(scene.centreline[i].x, scene.centreline[i].y);
      }
      ctx.stroke();
    }
  }
  if (scene.mountains && scene.mountains.length) {
    for (const mtn of scene.mountains)
      drawContourMountain(ctx, mtn, scene.water ?? void 0);
  } else if (scene.ridges) {
    for (const ridge of scene.ridges) {
      const rings = 4;
      for (let k = 0; k < rings; k++) {
        const ring = k === 0 ? ridge : bufferPolygon(ridge, -Math.min(w, h) * 0.012 * k);
        const shade = 1 - k * 0.12;
        ctx.fillStyle = `rgba(${Math.round(160 * shade)},${Math.round(144 * shade)},${Math.round(116 * shade)},0.95)`;
        pathPoly(ctx, ring);
        ctx.fill();
        ctx.strokeStyle = PALETTE.mtnOut;
        ctx.lineWidth = 1;
        pathPoly(ctx, ring);
        ctx.stroke();
      }
    }
  }
}
export function renderFull(ctx: CanvasRenderingContext2D, scene: Scene, w: number, h: number, title: string, mapDistance = 8, distanceUnit = "miles", name: string) {
  drawBase(ctx, scene, w, h);
  let excludeZone;
  if (scene.footprint && scene.footprint.length >= 3) {
    excludeZone = bufferPolygon(scene.footprint, 22);
  } else if (scene.walls && scene.walls.ring && scene.walls.ring.length >= 3) {
    excludeZone = bufferPolygon(scene.walls.ring, 22);
  }
  const dockExclude = scene.dock ? { c: scene.dock.shorePt, r: 46 } : void 0;
  drawForests(ctx, scene, excludeZone, dockExclude);
  if (scene.farms && scene.farms.length)
    drawFarms(ctx, scene.farms);
  const isCity = scene.street_base && scene.street_base.length || scene.footprint && scene.footprint.length;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const road of scene.roads) {
    if (road.class === "bridge")
      continue;
    const isArterial = road.role === "primary" || road.role === "branch";
    ctx.strokeStyle = ROAD_COL;
    ctx.lineWidth = isArterial ? 7 : 4;
    strokePolyline(ctx, road.points);
  }
  if (scene.outlanes && scene.outlanes.length) {
    ctx.strokeStyle = ROAD_COL;
    ctx.lineWidth = 4;
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    for (const lane of scene.outlanes) {
      if (lane.points.length < 2)
        continue;
      const p = lane.points;
      ctx.beginPath();
      ctx.moveTo(p[0].x, p[0].y);
      if (p.length === 2) {
        ctx.lineTo(p[1].x, p[1].y);
      } else {
        for (let i = 1; i < p.length - 1; i++) {
          const mx = (p[i].x + p[i + 1].x) / 2;
          const my = (p[i].y + p[i + 1].y) / 2;
          ctx.quadraticCurveTo(p[i].x, p[i].y, mx, my);
        }
        ctx.lineTo(p[p.length - 1].x, p[p.length - 1].y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  if (scene.street_base && scene.street_base.length) {
    ctx.fillStyle = STREET_COL;
    for (const block of scene.street_base) {
      const expanded = bufferPolygon(block, 4);
      pathPoly(ctx, expanded);
      ctx.fill();
    }
  }
  if (scene.parks) {
    ctx.fillStyle = "rgb(150,173,112)";
    for (const park of scene.parks) {
      const inner = bufferPolygon(park, -1);
      pathPoly(ctx, inner);
      ctx.fill();
    }
  }
  for (const road of scene.roads) {
    if (road.class !== "bridge")
      continue;
    ctx.strokeStyle = "rgb(150,130,98)";
    ctx.lineWidth = 9;
    strokePolyline(ctx, road.points);
    ctx.strokeStyle = "rgba(60,45,30,0.6)";
    ctx.lineWidth = 1.5;
    strokePolyline(ctx, road.points);
  }
  if (scene.houses && scene.houses.length) {
    if (isCity) {
      ctx.fillStyle = "rgba(35,26,18,0.28)";
      for (const hh of scene.houses) {
        if (!hh.polygon || hh.polygon.length < 3)
          continue;
        ctx.beginPath();
        ctx.moveTo(hh.polygon[0].x + 1.2, hh.polygon[0].y + 1.6);
        for (let i = 1; i < hh.polygon.length; i++)
          ctx.lineTo(hh.polygon[i].x + 1.2, hh.polygon[i].y + 1.6);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = "rgb(40,28,20)";
      ctx.lineWidth = 0.7;
      for (const hh of scene.houses) {
        if (!hh.polygon || hh.polygon.length < 3)
          continue;
        const seed = Math.floor(Math.abs(hh.centre.x * 7.3 + hh.centre.y * 13.7));
        const [light] = pickRoofColours(seed);
        ctx.fillStyle = rgbLift(light, 8);
        pathPoly(ctx, hh.polygon);
        ctx.fill();
        ctx.stroke();
      }
    } else {
      for (const hh of scene.houses) {
        drawSmallHouse(ctx, hh.centre, hh.size, hh.angle);
      }
    }
  }
  if (scene.outbuildings && scene.outbuildings.length)
    drawOutbuildings(ctx, scene.outbuildings);
  if (scene.walls) {
    const wls = scene.walls;
    const ringsToDraw = wls.rings && wls.rings.length ? wls.rings : [{ ring: wls.ring, gates: wls.gates, towers: wls.towers, open: false }];
    for (const wr of ringsToDraw) {
      if (!wr.ring || wr.ring.length < 2)
        continue;
      ctx.strokeStyle = "rgb(120,112,96)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(wr.ring[0].x, wr.ring[0].y);
      for (let i = 1; i < wr.ring.length; i++)
        ctx.lineTo(wr.ring[i].x, wr.ring[i].y);
      if (!wr.open)
        ctx.closePath();
      ctx.stroke();
      ctx.strokeStyle = "rgba(60,52,40,0.7)";
      ctx.lineWidth = 1;
      ctx.stroke();
      for (const g of wr.gates) {
        ctx.fillStyle = STREET_COL;
        ctx.beginPath();
        ctx.arc(g.pos.x, g.pos.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "rgb(110,102,86)";
      ctx.strokeStyle = "rgba(50,44,34,0.8)";
      ctx.lineWidth = 1;
      for (const t of wr.towers) {
        ctx.beginPath();
        ctx.arc(t.x, t.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }
  if (scene.landmarks) {
    for (const lm of scene.landmarks) {
      if (lm.type === "castle")
        drawCastle(ctx, lm);
      else if (lm.type === "cathedral")
        drawCathedral(ctx, lm);
      else if (lm.type === "market")
        drawMarket(ctx, lm);
      else if (lm.type === "barracks")
        drawBarracks(ctx, lm);
      else if (lm.type === "tower")
        drawTower(ctx, lm);
    }
  }
  if (scene.dock)
    drawDock(ctx, scene.dock);
  drawVignetteAndTitle(ctx, w, h, name && name.trim() ? name : title, mapDistance, distanceUnit);
}
export function renderScene(ctx: CanvasRenderingContext2D, scene: Scene, w: number, h: number, title: string, mapDistance = 8, distanceUnit = "miles") {
  drawBase(ctx, scene, w, h);
  drawForests(ctx, scene);
  drawVignetteAndTitle(ctx, w, h, title, mapDistance, distanceUnit);
}
