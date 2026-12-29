// The stone on the ice: friction, curl, collisions, sweeping and the lines stones leave.
// Everything here is plain physics on sheet metres so both the live match and the shot
// preview / AI search can call the same code.

import { PHYS, SHEET } from './config.js';

const TRAIL_STEP = 0.055;

export function createStone(id, team, number) {
  return {
    id,
    team,
    number,
    x: 0,
    y: SHEET.releaseY,
    vx: 0,
    vy: 0,
    rot: 0,
    curlDir: 1,
    moving: false,
    inPlay: true,
    sweeping: false,
    outReason: null,
    trail: [],
  };
}

/** Put a stone in motion from the release point. aimDeg is degrees off the centre line, + to the right. */
export function launchShot(stones, shot) {
  const stone = createStone(shot.stoneId ?? `s${stones.length}`, shot.team, shot.number ?? 0);
  const a = (shot.aimDeg * Math.PI) / 180;
  stone.x = shot.x ?? 0;
  stone.y = shot.y ?? SHEET.releaseY;
  stone.vx = Math.sin(a) * shot.speed;
  stone.vy = Math.cos(a) * shot.speed;
  stone.curlDir = shot.curlDir >= 0 ? 1 : -1;
  stone.moving = true;
  stone.trail = [{ x: stone.x, y: stone.y, s: false }];
  stones.push(stone);
  return stone;
}

function recordTrail(stone, swept) {
  const last = stone.trail[stone.trail.length - 1];
  if (!last || Math.hypot(stone.x - last.x, stone.y - last.y) >= TRAIL_STEP) {
    if (stone.trail.length < 900) stone.trail.push({ x: stone.x, y: stone.y, s: swept });
  }
}

function removeStone(stone, reason, events) {
  stone.inPlay = false;
  stone.moving = false;
  stone.sweeping = false;
  stone.vx = 0;
  stone.vy = 0;
  stone.outReason = reason;
  events.push({ type: 'out', id: stone.id, team: stone.team, x: stone.x, y: stone.y, reason });
}

/**
 * Advance every stone by dt. `sweeper(stone)` says whether that stone is being swept right now.
 * Events are pushed into `events` (hits, stops, stones leaving play). Returns true while any
 * stone is still moving.
 */
export function stepWorld(stones, dt, sweeper, events) {
  const R = SHEET.stoneRadius;
  let movingCount = 0;

  for (const stone of stones) {
    if (!stone.inPlay || !stone.moving) continue;
    const speed = Math.hypot(stone.vx, stone.vy);
    if (speed < PHYS.stopSpeed) {
      stone.moving = false;
      stone.sweeping = false;
      stone.vx = 0;
      stone.vy = 0;
      events.push({ type: 'stop', id: stone.id, team: stone.team, x: stone.x, y: stone.y });
      if (stone.y < SHEET.hogLineY + R) removeStone(stone, 'hog', events);
      continue;
    }
    const swept = sweeper(stone) && speed > PHYS.sweepMin;
    stone.sweeping = swept;
    const a = swept ? PHYS.frictionSwept : PHYS.friction;
    const c = swept ? PHYS.curlSwept : PHYS.curl;

    const ux = stone.vx / speed;
    const uy = stone.vy / speed;
    const nspeed = Math.max(0, speed - a * dt);
    // Curl: a small sideways push perpendicular to travel, the faster the stone the more it bites.
    const lat = c * Math.max(nspeed, PHYS.curlMinSpeed) * dt * stone.curlDir;
    const nvx = ux * nspeed + uy * lat;
    const nvy = uy * nspeed - ux * lat;

    stone.x += 0.5 * (stone.vx + nvx) * dt;
    stone.y += 0.5 * (stone.vy + nvy) * dt;
    stone.vx = nvx;
    stone.vy = nvy;
    stone.rot += (stone.curlDir * nspeed * dt) / SHEET.stoneRadius * 0.55;
    recordTrail(stone, swept);
    movingCount += 1;
  }

  // Collisions between any two stones on the sheet, moving or not.
  for (let pass = 0; pass < 2; pass += 1) {
    let touched = false;
    for (let i = 0; i < stones.length; i += 1) {
      const a = stones[i];
      if (!a.inPlay) continue;
      for (let j = i + 1; j < stones.length; j += 1) {
        const b = stones[j];
        if (!b.inPlay) continue;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d >= 2 * R) continue;
        if (d < 1e-6) {
          dx = 0;
          dy = 1;
          d = 1e-6;
        }
        const nx = dx / d;
        const ny = dy / d;
        const overlap = 2 * R - d;
        a.x -= nx * overlap * 0.5;
        a.y -= ny * overlap * 0.5;
        b.x += nx * overlap * 0.5;
        b.y += ny * overlap * 0.5;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          const impulse = (-(1 + PHYS.restitution) * rel) / 2;
          a.vx -= impulse * nx;
          a.vy -= impulse * ny;
          b.vx += impulse * nx;
          b.vy += impulse * ny;
          const strength = Math.abs(rel);
          if (strength > 0.08) {
            events.push({
              type: 'hit',
              x: a.x + nx * R,
              y: a.y + ny * R,
              strength,
              a: a.id,
              b: b.id,
              teamA: a.team,
              teamB: b.team,
            });
          }
          if (Math.hypot(a.vx, a.vy) > 0.05) a.moving = true;
          if (Math.hypot(b.vx, b.vy) > 0.05) b.moving = true;
          touched = true;
        }
      }
    }
    if (!touched) break;
  }

  // Stones that have left the sheet.
  for (const stone of stones) {
    if (!stone.inPlay) continue;
    if (Math.abs(stone.x) + R > SHEET.halfWidth) removeStone(stone, 'side', events);
    else if (stone.y - R > SHEET.backLineY) removeStone(stone, 'back', events);
  }

  let anyMoving = false;
  for (const stone of stones) {
    if (stone.inPlay && stone.moving) {
      anyMoving = true;
      break;
    }
  }
  return anyMoving;
}

/** A fresh copy of the stones that are still in play, enough to simulate a shot on. */
export function cloneStones(stones) {
  const out = [];
  for (const s of stones) {
    if (!s.inPlay) continue;
    out.push({
      id: s.id,
      team: s.team,
      number: s.number,
      x: s.x,
      y: s.y,
      vx: 0,
      vy: 0,
      rot: s.rot,
      curlDir: s.curlDir,
      moving: false,
      inPlay: true,
      sweeping: false,
      outReason: null,
      trail: s.trail ? s.trail.slice() : [],
    });
  }
  return out;
}

/**
 * Simulate one shot to rest on a copy of the stones. Returns the resulting stones and the
 * thrown stone's trail (for previews and the AI's look-ahead).
 */
export function simulateShot(stones, shot, opts = {}) {
  const dt = opts.dt ?? 1 / 120;
  const maxTime = opts.maxTime ?? 12;
  const work = cloneStones(stones);
  const events = [];
  const launched = launchShot(work, shot);
  const sweeper = opts.sweeper ?? (() => false);
  let t = 0;
  while (t < maxTime) {
    const any = stepWorld(work, dt, sweeper, events);
    t += dt;
    if (!any) break;
  }
  return { stones: work, events, time: t, thrown: launched, alive: launched.inPlay };
}
