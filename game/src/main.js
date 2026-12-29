// Boot and the one loop: the match runs in fixed 1/240 s physics steps, the phase moves from
// aim to slide to the end overlay and on to the next end, and the renderer paints the frame.
//
// Query flags: ?seed=N fixes the first match; ?shot=cover|sweep|end|title stages that screenshot
// scene instead of playing, paints it twice and sets window.__shotReady.

import { SHEET, PHYS, TEAMS, RULES } from './config.js';
import { createMatch, releaseThrow, settleThrow, advanceAfterEnd, nextTeam } from './rules.js';
import { stepWorld } from './physics.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot, previewShot } from './shots.js';
import { chooseAiShot } from './ai.js';
import { screenToSheet, inHouse } from './sheet.js';
import { clamp, deg, powerToSpeed, speedToPower } from './util.js';

const DT = 1 / 240;
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const baseSeed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 1e9) + 1;

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();

let view = null;
let input = null;
let matchSeed = baseSeed;
let aiTimer = 0;
let aimCache = '';

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function emptyFx() {
  return { particles: [], floaters: [] };
}

function previewCacheKey(aimDeg, power, curlDir) {
  return `${aimDeg.toFixed(2)}|${power.toFixed(3)}|${curlDir}`;
}

// ---------------------------------------------------------------------------------------------
// Phases

function enterAim() {
  const m = view.match;
  view.phase = 'aim';
  const h = m.inHand;
  view.ui.aim = {
    aimDeg: h.aimDeg,
    power: h.power,
    curlDir: h.curlDir,
    dragging: false,
    anchor: null,
    showWeight: true,
  };
  view.ui.pointer = null;
  view.ui.dragPointer = null;
  view.ui.sweeping = false;
  view.ui.sweepOn = false;
  view.ui.preview = previewShot(m, h.aimDeg, h.power, h.curlDir);
  aimCache = previewCacheKey(h.aimDeg, h.power, h.curlDir);
  announce(`End ${m.endNo}. ${TEAMS[h.team].name}, stone ${h.number} of ${RULES.stonesPerTeam}. Move the mouse to aim, hold and drag back to set weight.`);
}

function enterAi() {
  view.phase = 'ai';
  view.ui.aim = null;
  view.ui.preview = null;
  view.ui.pointer = null;
  view.ui.sweeping = false;
  view.ui.sweepOn = false;
  aiTimer = 0.85;
  announce(`Ember Foxes are reading the ice.`);
}

function beginMatch(seed) {
  const match = createMatch(seed);
  view = {
    match,
    screen: 'play',
    phase: match.phase,
    time: 0,
    ui: { aim: null, pointer: null, preview: null, sweeping: false, sweepOn: false, livePower: undefined },
    fx: emptyFx(),
    acc: 0,
    endTimer: 0,
    overTimer: 0,
    curHits: [],
    sweptSeconds: 0,
  };
  if (match.phase === 'aim') enterAim();
  else enterAi();
}

function startPlaying() {
  audio.unlock();
  audio.click();
  matchSeed = Math.floor(Math.random() * 1e9) + 1;
  beginMatch(matchSeed);
}

function rematch() {
  matchSeed = (Math.imul(matchSeed, 1664525) + 1013904223) >>> 0;
  beginMatch(matchSeed || 1);
}

// ---------------------------------------------------------------------------------------------
// Throwing

function afterRelease() {
  const m = view.match;
  const cur = m.curShot;
  cur.hits = [];
  view.curHits = cur.hits;
  view.sweptSeconds = 0;
  view.acc = 0;
  view.phase = 'slide';
  view.ui.aim = null;
  view.ui.preview = null;
  view.ui.pointer = null;
  view.ui.dragPointer = null;
  view.ui.sweepOn = false;
  view.ui.sweeping = false;
  view.fx.floaters.length = 0;
  aimCache = '';
  audio.unlock();
  audio.release(cur.speed);
  announce(`${TEAMS[cur.team].name} deliver. Hold SPACE to sweep.`);
}

function throwFromAim() {
  const aim = view.ui.aim;
  if (!aim) return;
  releaseThrow(view.match, {
    aimDeg: aim.aimDeg,
    power: Math.max(0.05, aim.power),
    curlDir: aim.curlDir,
  });
  afterRelease();
}

function spawnParticles(x, y, count, color, speed, life) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.25 + Math.random() * 0.9);
    view.fx.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: life * (0.5 + Math.random() * 0.6),
      maxLife: life,
      size: 1.1 + Math.random() * 2.2,
      color,
    });
  }
};

function spawnFloater(x, y, text, color, size) {
  view.fx.floaters.push({ x, y: y + 0.28, text, color, size: size || 17, weight: 800, life: 1.1, maxLife: 1.1 });
}

function processEvents(events, cur) {
  for (const e of events) {
    if (e.type === 'hit') {
      cur.hits.push({ strength: e.strength });
      audio.hit(e.strength);
      spawnParticles(e.x, e.y, 6 + Math.min(10, Math.floor(e.strength * 3)), 'rgba(226, 244, 255, 0.9)', 0.7 + e.strength * 0.25, 0.45);
    } else if (e.type === 'out') {
      audio.out();
      const why = e.reason === 'hog' ? 'HOGGED' : e.reason === 'back' ? 'THROUGH THE BACK' : 'OUT WIDE';
      spawnFloater(e.x, Math.max(-7.1, Math.min(1.7, e.y)), why, '#ffd9a0', 16);
    } else if (e.type === 'stop') {
      audio.drop();
    }
  }
}

function finishThrow() {
  audio.sweep(false);
  const m = view.match;
  const summary = settleThrow(m, view.curHits, view.sweptSeconds);
  view.curHits = [];
  if (m.phase === 'end') {
    view.phase = 'end';
    view.endTimer = 0;
    view.ui.aim = null;
    view.ui.preview = null;
    view.ui.pointer = null;
    view.ui.sweeping = false;
    view.ui.sweepOn = false;
    view.ui.livePower = undefined;
    audio.chime();
    if (m.endResult && m.endResult.decided) setTimeout(() => audio.fanfare(), 700);
    const r = m.endResult;
    announce(r.blank ? `End ${r.endNo} is blank.` : `${TEAMS[r.team].name} score ${r.points}.`);
  } else if (m.phase === 'aim') {
    enterAim();
  } else {
    enterAi();
  }
  void summary;
}

function advanceEnd() {
  const m = view.match;
  advanceAfterEnd(m);
  if (m.phase === 'over') {
    view.phase = 'over';
    view.overTimer = 0;
    announce(m.winner ? `${TEAMS[m.winner].name} win ${m.totals[m.winner]} to ${m.totals[m.winner === 'aurora' ? 'ember' : 'aurora']}.` : 'The clubs share the ice.');
  } else if (m.phase === 'aim') {
    enterAim();
  } else {
    enterAi();
  }
}

// ---------------------------------------------------------------------------------------------
// Aiming with the pointer

function toggleCurl() {
  const aim = view.ui.aim;
  if (!aim || aim.dragging) return;
  aim.curlDir = -aim.curlDir;
  view.match.inHand.curlDir = aim.curlDir;
  aimCache = '';
  audio.click();
}

function beginDrag() {
  const aim = view.ui.aim;
  if (!aim || aim.dragging) return;
  updateAim(0);
  aim.dragging = true;
  aim.anchor = { x: input.state.mouse.x, y: input.state.mouse.y };
  view.dragStartY = aim.anchor.y;
  view.dragAimDeg = aim.aimDeg;
  view.dragPointer = { x: aim.anchor.x, y: aim.anchor.y };
}

function endDrag() {
  const aim = view.ui.aim;
  if (!aim || !aim.dragging) return;
  aim.dragging = false;
  aim.anchor = null;
  view.ui.dragPointer = null;
  if (aim.power >= 0.05) {
    throwFromAim();
  } else {
    audio.click();
  }
}

function updateAim(dt) {
  const m = view.match;
  const aim = view.ui.aim;
  if (view.phase !== 'aim' || !aim || !m.inHand) return;
  const h = m.inHand;
  const mouse = input.state.mouse;
  const sheet = screenToSheet(mouse.x, mouse.y);
  const onIce = Math.abs(sheet.x) <= SHEET.halfWidth + 0.25 && sheet.y > SHEET.viewBottomY - 0.2 && sheet.y < SHEET.viewTopY;

  if (aim.dragging) {
    aim.power = clamp((mouse.y - view.dragStartY) / PHYS.dragPxForFull, 0, 1);
    aim.aimDeg = view.dragAimDeg;
    view.ui.dragPointer = { x: mouse.x, y: mouse.y };
    const anchorSheet = screenToSheet(aim.anchor.x, aim.anchor.y);
    view.ui.pointer = { x: aim.anchor.x, y: aim.anchor.y, onIce: true, sheetX: anchorSheet.x, sheetY: anchorSheet.y };
  } else {
    view.ui.pointer = { x: mouse.x, y: mouse.y, onIce, sheetX: sheet.x, sheetY: sheet.y };
    if (onIce && sheet.y > SHEET.releaseY + 0.55) {
      const ang = clamp(deg(Math.atan2(sheet.x - h.x, sheet.y - h.y)), -PHYS.maxAimDeg, PHYS.maxAimDeg);
      aim.aimDeg = ang;
    }
  }
  if (Math.abs(aim.aimDeg - h.aimDeg) > 0.0001 || Math.abs(aim.power - h.power) > 0.0001 || aim.curlDir !== h.curlDir) {
    h.aimDeg = aim.aimDeg;
    h.power = aim.power;
    h.curlDir = aim.curlDir;
  }
  const key = previewCacheKey(aim.aimDeg, aim.power, aim.curlDir);
  if (key !== aimCache) {
    aimCache = key;
    view.ui.preview = previewShot(m, aim.aimDeg, aim.power, aim.curlDir);
  }
  void dt;
}

// ---------------------------------------------------------------------------------------------
// Per-frame update

function handleActions() {
  const actions = input.take();
  for (const a of actions) {
    if (a.type === 'mute') {
      audio.toggleMuted();
      continue;
    }
    if (a.type === 'restart') {
      if (view.screen === 'play') {
        matchSeed = (Math.imul(matchSeed, 1664525) + 1013904223) >>> 0 || 1;
        beginMatch(matchSeed);
      }
      continue;
    }
    if (view.screen === 'title') {
      if (a.type === 'confirm' || a.type === 'down') startPlaying();
      continue;
    }
    if (view.phase === 'end') {
      if ((a.type === 'confirm' || a.type === 'down') && view.endTimer > 0.35) advanceEnd();
      continue;
    }
    if (view.phase === 'over') {
      if ((a.type === 'confirm' || a.type === 'down') && view.overTimer > 0.4) rematch();
      continue;
    }
    if (view.phase === 'aim') {
      if (a.type === 'curl' || a.type === 'right') toggleCurl();
      else if (a.type === 'down') beginDrag();
      else if (a.type === 'up') endDrag();
    }
  }
}

function updateEffects(dt) {
  const fx = view.fx;
  for (let i = fx.particles.length - 1; i >= 0; i -= 1) {
    const p = fx.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    if (p.life <= 0) fx.particles.splice(i, 1);
  }
  for (let i = fx.floaters.length - 1; i >= 0; i -= 1) {
    const f = fx.floaters[i];
    f.life -= dt;
    if (f.life <= 0) fx.floaters.splice(i, 1);
  }
}

function updateSlide(dt) {
  const m = view.match;
  const cur = m.curShot;
  if (!cur) return;
  view.acc += dt;
  const sweepHeld = input.spaceHeld();
  let guard = 0;
  while (view.acc >= DT && view.phase === 'slide' && guard < 60) {
    guard += 1;
    view.acc -= DT;
    const canSweep = sweepHeld && m.sweepPower > 0 && cur.team === 'aurora' && cur.swept < 9;
    let curSwept = false;
    const sweeper = (s) => {
      if (!canSweep) return false;
      const on = s.team === 'aurora';
      if (on && s.id === cur.stoneId) curSwept = true;
      return on;
    };
    const events = [];
    const any = stepWorld(m.stones, DT, sweeper, events);
    processEvents(events, cur);
    if (curSwept) {
      cur.swept += DT;
      view.sweptSeconds += DT;
      m.sweepPower = Math.max(0, m.sweepPower - PHYS.sweepDrain * DT);
      const stone = m.stones.find((s) => s.id === cur.stoneId);
      if (stone && stone.inPlay && Math.random() < 0.5) {
        spawnParticles(stone.x + (Math.random() - 0.5) * 0.45, stone.y - 0.25, 1, 'rgba(240, 250, 255, 0.9)', 0.35, 0.4);
      }
    }
    if (!any) {
      finishThrow();
      return;
    }
  }
  const stone = m.stones.find((s) => s.id === cur.stoneId);
  view.ui.sweepOn = sweepHeld && cur.team === 'aurora' && m.sweepPower > 0;
  view.ui.sweeping = Boolean(stone && stone.moving && stone.sweeping);
  view.ui.livePower = stone ? speedToPower(Math.hypot(stone.vx, stone.vy)) : 0;
  audio.sweep(view.ui.sweeping);
}

function update(dt) {
  view.time += dt;
  updateEffects(dt);

  if (view.screen === 'title') {
    handleActions();
    return;
  }

  handleActions();

  if (view.phase === 'aim') {
    view.match.sweepPower = Math.min(100, view.match.sweepPower + PHYS.sweepRecover * dt);
    updateAim(dt);
  } else if (view.phase === 'ai') {
    view.match.sweepPower = Math.min(100, view.match.sweepPower + PHYS.sweepRecover * dt);
    aiTimer -= dt;
    if (aiTimer <= 0 && view.match.phase === 'ai' && view.match.inHand) {
      const shot = pickAiShot(view.match);
      if (shot) {
        releaseThrow(view.match, { aimDeg: shot.aimDeg, power: shot.power, curlDir: shot.curlDir });
        afterRelease();
      }
    }
  } else if (view.phase === 'slide') {
    updateSlide(dt);
  } else if (view.phase === 'end') {
    view.endTimer += dt;
    if (view.endTimer > 6.5) advanceEnd();
  } else if (view.phase === 'over') {
    view.overTimer += dt;
  }
}

function pickAiShot(match) {
  try {
    return chooseAiShot(match);
  } catch {
    return { aimDeg: 0, power: 0.3, curlDir: -1 };
  }
}

// ---------------------------------------------------------------------------------------------
// Boot

if (shotName) {
  view = stageShot(shotName);
  let painted = 0;
  const paint = () => {
    renderer.draw(view);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  view = stageShot('title');
  view.time = 0;
  input = createInput(canvas);
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    update(dt);
    renderer.draw(view);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  void inHouse;
  void nextTeam;
  void powerToSpeed;
}
