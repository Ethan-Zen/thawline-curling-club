// The Ember skip: looks at the house, imagines a spread of draws, guards, hits and take-outs
// with the same physics the match uses, and picks the throw that leaves Ember best placed.

import { PHYS, SHEET } from './config.js';
import { simulateShot } from './physics.js';
import { measureHouse, nextTeam, other } from './rules.js';
import { distanceToButton } from './sheet.js';
import { clamp, speedToPower } from './util.js';

function candidatePoints(stones, team) {
  const opp = other(team);
  const pts = [{ x: 0, y: 0 }];
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    pts.push({ x: Math.sin(a) * 0.95, y: Math.cos(a) * 0.95 });
  }
  for (const s of stones) {
    if (!s.inPlay) continue;
    if (s.team === opp) {
      pts.push({ x: s.x, y: s.y });
      pts.push({ x: s.x + 0.07, y: s.y - 0.05 });
      pts.push({ x: s.x - 0.07, y: s.y + 0.05 });
    } else if (distanceToButton(s.x, s.y) < 1.6) {
      pts.push({ x: s.x + 0.12, y: s.y - 0.1 });
    }
  }
  pts.push({ x: 0, y: -4.4 }, { x: -0.85, y: -4.0 }, { x: 0.85, y: -4.0 }, { x: -1.2, y: -2.4 }, { x: 1.2, y: -2.4 });
  return pts;
}

export function buildCandidates(match) {
  const team = nextTeam(match);
  const live = match.stones.filter((s) => s.inPlay);
  const seen = new Set();
  const list = [];
  const add = (aimDeg, power, curlDir) => {
    if (!Number.isFinite(aimDeg) || aimDeg < -PHYS.maxAimDeg || aimDeg > PHYS.maxAimDeg) return;
    if (power < 0.04 || power > 1) return;
    const key = `${aimDeg.toFixed(2)}|${power.toFixed(3)}|${curlDir}`;
    if (seen.has(key)) return;
    seen.add(key);
    list.push({ aimDeg, power, curlDir });
  };
  for (const t of candidatePoints(live, team)) {
    const dy = t.y - SHEET.releaseY;
    const d = Math.hypot(t.x, dy);
    const base = (Math.atan2(t.x, dy) * 180) / Math.PI;
    const drawSpeed = Math.sqrt(2 * PHYS.friction * d);
    const takeSpeed = Math.sqrt(2 * PHYS.friction * d + 2.6 * 2.6);
    for (const curl of [1, -1]) {
      add(base, speedToPower(drawSpeed), curl);
      add(base - curl * 0.9, speedToPower(drawSpeed), curl);
      add(base + curl * 0.9, speedToPower(drawSpeed), curl);
      add(base, speedToPower(takeSpeed), curl);
      add(base - curl * 1.2, speedToPower(takeSpeed), curl);
    }
  }
  for (let a = -10; a <= 10; a += 2.5) {
    for (const p of [0.2, 0.28, 0.36, 0.45, 0.56, 0.68, 0.82]) {
      add(a, p, 1);
      add(a, p, -1);
    }
  }
  return list;
}

function valueOf(resultStones, team) {
  const m = measureHouse(resultStones);
  const opp = other(team);
  const ownBest = m.best[team];
  const oppBest = m.best[opp];
  let v = (m[team] - m[opp]) * 5;
  if (ownBest < Infinity && oppBest < Infinity) v += clamp(oppBest - ownBest, -1.4, 1.4) * 1.15;
  else if (ownBest < Infinity) v += 0.7;
  else if (oppBest < Infinity) v -= 0.7;
  v += m.rows.filter((r) => r.team === team).length * 0.28;
  v -= m.rows.filter((r) => r.team === opp).length * 0.22;
  return v;
}

/** Pick the throw for the side about to deliver. Deterministic for a given match state. */
export function chooseAiShot(match) {
  const team = nextTeam(match);
  const live = match.stones.filter((s) => s.inPlay);
  const candidates = buildCandidates(match);
  let best = null;
  for (const c of candidates) {
    const shot = {
      team,
      stoneId: `ai-${match.endNo}-${match.throwIndex}`,
      aimDeg: c.aimDeg,
      speed: 2.85 + 2.55 * c.power,
      curlDir: c.curlDir,
    };
    const res = simulateShot(live, shot, { dt: 1 / 100, maxTime: 10 });
    const v = valueOf(res.stones, team) + (match.rng() - 0.5) * 0.12;
    if (best === null || v > best.value) best = { ...c, effort: 0, value: v };
  }
  return best;
}
