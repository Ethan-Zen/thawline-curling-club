// The four screenshot scenes behind ?shot=cover|sweep|end|title. Each one is a real match state
// produced by playing the game's own throws through the rules and the physics from a fixed seed,
// so the same seed always stages the same frame and every pixel is the live renderer's own work.

import { SHEET, RULES } from './config.js';
import { createMatch, setupThrow, releaseThrow, settleThrow, advanceAfterEnd } from './rules.js';
import { simulateShot, stepWorld } from './physics.js';
import { sheetToScreen, inHouse } from './sheet.js';
import { createRandom } from './random.js';
import { powerToSpeed, speedToPower, clamp } from './util.js';

const DT = 1 / 240;

// Throws tuned offline (aim in degrees, power 0..1, curl direction, optional sweeping window).
const COVER_THROWS = [
  { aimDeg: 9.5, power: 0.26, curlDir: -1, sweepFrom: -1.2 },
  { aimDeg: -11.1, power: 0.26, curlDir: 1, sweepFrom: null },
  { aimDeg: 14.6, power: 0.035, curlDir: -1, sweepFrom: null },
  { aimDeg: -9.9, power: 0.22, curlDir: 1, sweepFrom: null },
  { aimDeg: 16.5, power: 0.27, curlDir: -1, sweepFrom: -1.8 },
];

const COVER_AIM = { aimDeg: -6.4, power: 0.26, curlDir: 1 };

const END_THROWS = [
  { aimDeg: -13.2, power: 0.32, curlDir: 1, sweepFrom: null },
  { aimDeg: 10.8, power: 0.285, curlDir: -1, sweepFrom: null },
  { aimDeg: -1.7, power: 0.03, curlDir: 1, sweepFrom: null },
  { aimDeg: 6.6, power: 0.255, curlDir: -1, sweepFrom: -2.0 },
  { aimDeg: -15.2, power: 0.235, curlDir: 1, sweepFrom: null },
  { aimDeg: 15.1, power: 0.335, curlDir: -1, sweepFrom: null },
  { aimDeg: -11.7, power: 0.275, curlDir: 1, sweepFrom: null },
  { aimDeg: 3.3, power: 0.18, curlDir: -1, sweepFrom: null },
];

const SWEEP_SHOT = { aimDeg: -5.4, power: 0.31, curlDir: 1 };

function stageAt(opts) {
  const m = createMatch(opts.seed);
  m.endNo = opts.endNo;
  m.endsTotal = RULES.ends;
  m.endScores = opts.endScores.map((e) => ({ ...e }));
  m.totals = { aurora: 0, ember: 0 };
  for (const e of m.endScores) {
    m.totals.aurora += e.aurora;
    m.totals.ember += e.ember;
  }
  m.hammer = opts.hammer;
  m.stones = [];
  m.throwIndex = 0;
  m.throwsLeft = { aurora: RULES.stonesPerTeam, ember: RULES.stonesPerTeam };
  m.shotLog = [];
  m.lastShot = null;
  m.endResult = null;
  m.ended = false;
  m.winner = null;
  m.sweepPower = 100;
  setupThrow(m);
  return m;
}

/** Play one scripted throw to rest through the live physics, exactly as the match loop does. */
function runThrow(m, script) {
  const stone = releaseThrow(m, { aimDeg: script.aimDeg, power: script.power, curlDir: script.curlDir });
  const events = [];
  let t = 0;
  let swept = 0;
  const sweeper = (s) => {
    if (script.sweepFrom === null || script.sweepFrom === undefined) return false;
    return s.team === m.curShot.team && s.id === stone.id && s.y > script.sweepFrom;
  };
  while (t < 20) {
    const wrapped = (s) => {
      const on = sweeper(s);
      if (on) swept += DT;
      return on;
    };
    const any = stepWorld(m.stones, DT, wrapped, events);
    t += DT;
    if (!any) break;
  }
  const hits = events.filter((e) => e.type === 'hit');
  return settleThrow(m, hits, swept);
}

function previewShot(m, aimDeg, power, curlDir) {
  const live = m.stones.filter((s) => s.inPlay);
  const res = simulateShot(
    live,
    { team: m.inHand.team, stoneId: 'preview', aimDeg, speed: powerToSpeed(power), curlDir },
    { dt: 1 / 120, maxTime: 10 },
  );
  const t = res.thrown;
  const d = Math.hypot(t.x, t.y);
  let label;
  if (!t.inPlay) {
    label = t.outReason === 'hog' ? 'hogged short' : t.outReason === 'back' ? 'through the back' : 'out wide';
  } else if (inHouse(t.x, t.y)) {
    label = `rest ${d.toFixed(2)} m`;
  } else if (t.y < 0) {
    label = `short ${Math.abs(t.y).toFixed(1)} m`;
  } else {
    label = `long +${t.y.toFixed(1)} m`;
  }
  return { trail: t.trail, alive: t.inPlay, rest: { x: t.x, y: t.y }, label };
}

function baseFx() {
  return { particles: [], floaters: [] };
}

function coverMatch() {
  const m = stageAt({
    seed: 11,
    endNo: 4,
    endScores: [
      { aurora: 0, ember: 2 },
      { aurora: 2, ember: 0 },
      { aurora: 0, ember: 1 },
    ],
    hammer: 'aurora',
  });
  for (const script of COVER_THROWS) runThrow(m, script);
  return m;
}

function stageCover() {
  const m = coverMatch();
  m.inHand.aimDeg = COVER_AIM.aimDeg;
  m.inHand.power = COVER_AIM.power;
  m.inHand.curlDir = COVER_AIM.curlDir;
  const preview = previewShot(m, COVER_AIM.aimDeg, COVER_AIM.power, COVER_AIM.curlDir);
  // The broom rests on the line the skip called: straight down the aim, seven metres out.
  const aimRad = (COVER_AIM.aimDeg * Math.PI) / 180;
  const targetY = 0.95;
  const pointerSheet = { x: Math.tan(aimRad) * (targetY - SHEET.releaseY), y: targetY };
  const pointer = sheetToScreen(pointerSheet.x, pointerSheet.y);
  const fx = baseFx();
  return {
    match: m,
    screen: 'play',
    phase: 'aim',
    time: 1.35,
    ui: {
      aim: {
        aimDeg: COVER_AIM.aimDeg,
        power: COVER_AIM.power,
        curlDir: COVER_AIM.curlDir,
        dragging: false,
        anchor: null,
        showWeight: true,
      },
      pointer: { x: pointer.x, y: pointer.y, onIce: true },
      preview,
      sweeping: false,
      sweepOn: false,
    },
    fx,
  };
}

function stageSweep() {
  const m = coverMatch();
  const script = { aimDeg: SWEEP_SHOT.aimDeg, power: SWEEP_SHOT.power, curlDir: SWEEP_SHOT.curlDir, sweepFrom: -4.4 };
  const stone = releaseThrow(m, { aimDeg: script.aimDeg, power: script.power, curlDir: script.curlDir });
  const events = [];
  let t = 0;
  let sweptTime = 0;
  const target = -2.35;
  while (t < 12) {
    const sweeper = (s) => {
      const on = s.id === stone.id && s.y > script.sweepFrom && s.y < 1.4;
      if (on && s.id === stone.id) sweptTime += DT;
      return on;
    };
    const any = stepWorld(m.stones, DT, sweeper, events);
    t += DT;
    if (!any) break;
    if (stone.y >= target) break;
  }
  m.sweepPower = clamp(100 - sweptTime * 13, 0, 100);
  const speed = Math.hypot(stone.vx, stone.vy);
  const fx = baseFx();
  const rng = createRandom(77);
  // ice chips kicked up along the brushed track behind the stone
  for (let i = 0; i < 46; i += 1) {
    const back = 0.15 + rng() * 1.9;
    const side = (rng() - 0.5) * 0.5;
    fx.particles.push({
      x: stone.x + side + stone.curlDir * back * 0.06,
      y: stone.y - back,
      vx: (rng() - 0.5) * 0.5,
      vy: 0.2 + rng() * 0.4,
      life: 0.25 + rng() * 0.55,
      maxLife: 0.8,
      size: 1.2 + rng() * 1.8,
      color: i % 3 === 0 ? 'rgba(255, 255, 255, 0.95)' : 'rgba(214, 240, 255, 0.78)',
    });
  }
  return {
    match: m,
    screen: 'play',
    phase: 'slide',
    time: 2.1,
    ui: {
      aim: null,
      pointer: null,
      preview: null,
      sweeping: true,
      sweepOn: true,
      livePower: speedToPower(speed),
    },
    fx,
  };
}

function stageEnd() {
  const m = stageAt({
    seed: 23,
    endNo: 3,
    endScores: [
      { aurora: 0, ember: 2 },
      { aurora: 1, ember: 0 },
    ],
    hammer: 'ember',
  });
  for (const script of END_THROWS) runThrow(m, script);
  return {
    match: m,
    screen: 'play',
    phase: 'end',
    time: 0.4,
    ui: { aim: null, pointer: null, preview: null, sweeping: false, sweepOn: false },
    fx: baseFx(),
  };
}

function stageTitle() {
  const cover = stageCover();
  return {
    match: cover.match,
    screen: 'title',
    phase: 'title',
    time: 1.1,
    ui: { aim: null, pointer: null, preview: null, sweeping: false, sweepOn: false },
    fx: baseFx(),
  };
}

export function stageShot(name) {
  if (name === 'sweep') return stageSweep();
  if (name === 'end') return stageEnd();
  if (name === 'title') return stageTitle();
  if (name === 'cover') return stageCover();
  return stageTitle();
}

export { previewShot };
void advanceAfterEnd;
void SHEET;
