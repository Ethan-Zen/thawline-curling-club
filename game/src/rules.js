// Match rules: the order of throws, hammer and last stone, what an end scores, how the scoreboard
// moves, and the plain-English call the skip sends down for each throw.

import { RULES, SHEET } from './config.js';
import { createRandom } from './random.js';
import { launchShot } from './physics.js';
import { inHouse, distanceToButton } from './sheet.js';
import { speedToPower } from './util.js';

export function other(team) {
  return team === 'aurora' ? 'ember' : 'aurora';
}

export function createMatch(seed = 1) {
  const rng = createRandom(seed);
  const firstHammer = rng() < 0.5 ? 'aurora' : 'ember';
  const match = {
    seed,
    rng,
    endNo: 1,
    endsTotal: RULES.ends,
    extraEnds: 0,
    endScores: [],
    totals: { aurora: 0, ember: 0 },
    hammer: firstHammer,
    phase: 'aim',
    stones: [],
    nextStoneId: 1,
    throwIndex: 0,
    throwsLeft: { aurora: RULES.stonesPerTeam, ember: RULES.stonesPerTeam },
    inHand: null,
    curShot: null,
    lastShot: null,
    shotLog: [],
    sweepPower: 100,
    endResult: null,
    winner: null,
    banner: null,
    ended: false,
  };
  setupThrow(match);
  return match;
}

export function throwTeam(match, index) {
  return index % 2 === 0 ? other(match.hammer) : match.hammer;
}

export function nextTeam(match) {
  return throwTeam(match, match.throwIndex);
}

/** Whose throw is it, and which of their stones (1-based). */
export function throwLabel(match, index = match.throwIndex) {
  return {
    team: throwTeam(match, index),
    number: Math.floor(index / 2) + 1,
  };
}

/** Put the next stone in hand, ready to be aimed. */
export function setupThrow(match) {
  const { team, number } = throwLabel(match);
  match.phase = team === 'aurora' ? 'aim' : 'ai';
  match.inHand = { team, number, x: 0, y: SHEET.releaseY, aimDeg: 0, power: 0.3, curlDir: team === 'aurora' ? 1 : -1 };
  match.curShot = null;
  match.sweepPower = Math.min(100, match.sweepPower + 0);
}

/** Let the stone go: speed comes from power (0..1) or an explicit speed. */
export function releaseThrow(match, shot) {
  const { team, number } = throwLabel(match);
  const speed = shot.speed ?? 2.85 + 2.55 * Math.max(0, Math.min(1, shot.power));
  const stone = launchShot(match.stones, {
    stoneId: `e${match.endNo}-${match.throwIndex}-${team}`,
    team,
    number,
    aimDeg: shot.aimDeg,
    speed,
    curlDir: shot.curlDir,
  });
  match.curShot = {
    team,
    number,
    index: match.throwIndex,
    aimDeg: shot.aimDeg,
    speed,
    power: speedToPower(speed),
    curlDir: shot.curlDir,
    stoneId: stone.id,
    hits: [],
    swept: 0,
    releasedAt: 0,
  };
  match.throwsLeft[team] -= 1;
  match.inHand = null;
  match.phase = 'slide';
  return stone;
}

/** Read the ice after a throw has come to rest. */
export function describeThrow(match, hits, sweptSeconds) {
  const shot = match.curShot;
  const stone = match.stones.find((s) => s.id === shot.stoneId);
  const hitsCount = hits ? hits.length : 0;
  const zone = shot.power < 0.18 ? 'GUARD' : shot.power < 0.39 ? 'DRAW' : shot.power < 0.56 ? 'NORMAL' : 'TAKEOUT';
  let call = zone;
  let detail = '';
  let kind = 'draw';
  if (!stone || !stone.inPlay) {
    const why = stone ? stone.outReason : 'side';
    if (hitsCount > 0) {
      call = hitsCount >= 2 ? 'TAKEOUT' : 'HIT';
      detail = why === 'hog' ? 'hogged short of the line' : why === 'back' ? 'carried through the back' : 'slid out off the side';
      kind = 'hit';
    } else {
      call = 'MISS';
      detail = why === 'hog' ? 'hogged short of the line' : why === 'back' ? 'too heavy, through the back' : 'drifting wide, out off the side';
      kind = 'miss';
    }
  } else {
    const d = distanceToButton(stone.x, stone.y);
    if (hitsCount > 0) {
      call = hitsCount >= 2 ? 'TAKEOUT' : 'HIT';
      detail = `made contact, rests ${d.toFixed(2)} m from the button`;
      kind = 'hit';
    } else if (inHouse(stone.x, stone.y)) {
      call = zone;
      detail = `rests ${d.toFixed(2)} m from the button`;
      kind = 'draw';
    } else if (stone.y < -SHEET.ring12) {
      call = 'GUARD';
      detail = `sits ${(-stone.y).toFixed(1)} m short of the tee`;
      kind = 'guard';
    } else {
      call = 'NORMAL';
      detail = `stops ${(-stone.y).toFixed(1)} m short of the button`;
      kind = 'draw';
    }
  }
  if (sweptSeconds > 2) detail += ' · swept';
  return {
    team: shot.team,
    endNo: match.endNo,
    number: shot.number,
    call,
    detail,
    kind,
    power: shot.power,
    sweptSeconds: sweptSeconds || 0,
    stoneId: shot.stoneId,
  };
}

/** The last stone has come to rest: record the throw, then either set up the next one or score the end. */
export function settleThrow(match, hits = [], sweptSeconds = 0) {
  const summary = describeThrow(match, hits, sweptSeconds);
  summary.index = match.throwIndex;
  match.lastShot = summary;
  match.shotLog.push(summary);
  if (match.shotLog.length > 8) match.shotLog.shift();
  match.curShot = null;
  match.throwIndex += 1;
  if (match.throwIndex >= RULES.stonesPerTeam * 2) {
    resolveEnd(match);
  } else {
    setupThrow(match);
  }
  return summary;
}

/** Score the stones on the sheet at the end of an end. */
export function measureHouse(stones) {
  const live = stones.filter((s) => s.inPlay && inHouse(s.x, s.y));
  const rows = live
    .map((s) => ({ id: s.id, team: s.team, number: s.number, x: s.x, y: s.y, d: distanceToButton(s.x, s.y) }))
    .sort((a, b) => a.d - b.d);
  const best = { aurora: Infinity, ember: Infinity };
  for (const row of rows) best[row.team] = Math.min(best[row.team], row.d);
  const result = {
    aurora: 0,
    ember: 0,
    team: null,
    points: 0,
    blank: true,
    rows,
    best,
    scoring: [],
  };
  if (rows.length === 0) return result;
  const closest = rows[0];
  result.team = closest.team;
  const opponent = other(closest.team);
  const oppBest = best[opponent];
  result.scoring = rows.filter((r) => r.team === closest.team && r.d < oppBest).map((r) => r.id);
  result.points = result.scoring.length;
  result[closest.team] = result.points;
  result.blank = result.points === 0;
  return result;
}

export function resolveEnd(match) {
  const measured = measureHouse(match.stones);
  const hammerBefore = match.hammer;
  const hammerAfter = measured.blank ? match.hammer : other(measured.team);
  const score = { endNo: match.endNo, aurora: measured.aurora, ember: measured.ember, hammerBefore };
  match.endScores.push(score);
  match.totals.aurora += measured.aurora;
  match.totals.ember += measured.ember;
  match.hammer = hammerAfter;
  const lastScheduled = match.endNo >= match.endsTotal;
  const tied = match.totals.aurora === match.totals.ember;
  const outOfExtra = match.extraEnds >= RULES.maxExtraEnds;
  let decided = false;
  let winner = null;
  if (lastScheduled && !tied) {
    decided = true;
    winner = match.totals.aurora > match.totals.ember ? 'aurora' : 'ember';
  } else if (lastScheduled && tied && outOfExtra) {
    decided = true;
    winner = null;
  }
  match.endResult = {
    endNo: match.endNo,
    ...measured,
    hammerBefore,
    hammerAfter,
    stolen: !measured.blank && measured.team !== hammerBefore,
    decided,
    winner,
    totals: { ...match.totals },
  };
  match.phase = 'end';
  return match.endResult;
}

/** After the end overlay: either raise the next end's stones or close the match. */
export function advanceAfterEnd(match) {
  const res = match.endResult;
  if (!res) return;
  if (res.decided) {
    match.phase = 'over';
    match.winner = res.winner;
    match.ended = true;
    return;
  }
  if (match.endNo >= match.endsTotal) {
    match.extraEnds += 1;
    match.endsTotal += 1;
  }
  match.endNo += 1;
  match.stones = [];
  match.throwIndex = 0;
  match.throwsLeft = { aurora: RULES.stonesPerTeam, ember: RULES.stonesPerTeam };
  match.lastShot = null;
  match.endResult = null;
  match.sweepPower = 100;
  setupThrow(match);
}

/** A readable skip's call for the stone about to be thrown. */
export function suggestCall(match) {
  const team = nextTeam(match);
  const opp = other(team);
  const m = measureHouse(match.stones);
  const oppBest = m.best[opp];
  const ownBest = m.best[team];
  const opponentsInHouse = m.rows.filter((r) => r.team === opp).length;
  const ownInHouse = m.rows.filter((r) => r.team === team).length;
  const throwsLeft = RULES.stonesPerTeam * 2 - match.throwIndex;
  const hammer = match.hammer === team;

  if (hammer && throwsLeft <= 3 && oppBest < Infinity) {
    if (ownBest < oppBest) {
      return {
        name: 'DRAW TO THE FOUR-FOOT',
        detail: 'You hold the shot with hammer still to come: build around it.',
        zone: 'DRAW',
      };
    }
    return {
      name: 'DRAW TO THE BUTTON',
      detail: 'Hammer in hand. Draw the button and sit shot.',
      zone: 'DRAW',
    };
  }
  if (oppBest < 0.55 || opponentsInHouse >= 2) {
    return {
      name: opponentsInHouse >= 2 ? 'DOUBLE TAKE-OUT' : 'TAKEOUT',
      detail: opponentsInHouse >= 2
        ? 'Two stones sit close: hit and roll to clear them both.'
        : `The other club has the shot stone ${oppBest.toFixed(2)} m from the button. Remove it.`,
      zone: 'TAKEOUT',
    };
  }
  if (ownBest < Infinity && opponentsInHouse === 0) {
    return {
      name: 'GUARD',
      detail: 'You hold the shot. Slide a guard in front to shield it.',
      zone: 'GUARD',
    };
  }
  if (ownInHouse === 0 && opponentsInHouse === 0) {
    return {
      name: 'COME-AROUND DRAW',
      detail: 'Open ice. Curl one into the four-foot and set the tone for the end.',
      zone: 'DRAW',
    };
  }
  return {
    name: 'DRAW TO THE FOUR-FOOT',
    detail: 'Build the house: draw behind the guards and sit on the rings.',
    zone: 'DRAW',
  };
}

/** One-line summary of the board for the HUD score bug. */
export function boardLine(match) {
  return `AURORA ${match.totals.aurora} — ${match.totals.ember} EMBER`;
}
