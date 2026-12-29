// The view from above: the ice, the house and its rings, the stones and the trails they leave,
// the sweeping broom, the aim line and its curl preview, the shot particles, and the panels
// down both sides of the sheet.

import { VIEW, SHEET, TEAMS, PALETTE, ZONES, PHYS, RULES, TITLE, SUBTITLE } from './config.js';
import { sheetToScreen, RINGS, inHouse, distanceToButton } from './sheet.js';
import { clamp, lerp, withAlpha, roundRect, powerToSpeed, speedToPower } from './util.js';
import { drawHud } from './hud.js';

const FONT_UI = '"Avenir Next", "Segoe UI", "Helvetica Neue", Arial, sans-serif';
const FONT_DISPLAY = 'Didot, "Bodoni 72", "Playfair Display", Georgia, serif';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;

  function draw(state) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    drawBackdrop(ctx);
    drawRink(ctx, state);
    drawStonesAndTrails(ctx, state);
    drawAimAndShot(ctx, state);
    drawEffects(ctx, state);
    drawIceChips(ctx, state);
    drawHud(ctx, state, { FONT_UI, FONT_DISPLAY });
  }

  return { draw, ctx };
}

// ---------------------------------------------------------------------------------------------
// Arena and ice

function drawBackdrop(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#15344b');
  g.addColorStop(0.45, '#0c2133');
  g.addColorStop(1, '#07131f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Two soft arena spotlights from above.
  for (const cx of [260, 1020]) {
    const lamp = ctx.createRadialGradient(cx, -120, 20, cx, -120, 520);
    lamp.addColorStop(0, 'rgba(150, 210, 240, 0.20)');
    lamp.addColorStop(1, 'rgba(150, 210, 240, 0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(cx - 520, 0, 1040, 520);
  }

  // The ice column down the middle of the frame.
  const L = SHEET.iceLeft;
  const R = SHEET.iceRight;
  ctx.fillStyle = '#0b1a27';
  ctx.fillRect(L - 10, 0, R - L + 20, VIEW.height);

  const ice = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  ice.addColorStop(0, '#e2f1f8');
  ice.addColorStop(0.4, '#cfe5ef');
  ice.addColorStop(1, '#aecbdb');
  ctx.fillStyle = ice;
  ctx.fillRect(L, 0, R - L, VIEW.height);

  // A soft sheen across the sheet.
  const sheen = ctx.createLinearGradient(L, 0, R, 320);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
  sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.04)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(L, 0, R - L, VIEW.height);

  // Side boards of the sheet, with a little shadow inside them.
  const sx = SHEET.centerX - SHEET.halfWidth * SHEET.pxPerM;
  const ex = SHEET.centerX + SHEET.halfWidth * SHEET.pxPerM;
  ctx.fillStyle = 'rgba(20, 56, 80, 0.10)';
  ctx.fillRect(sx - 14, 0, 14, VIEW.height);
  ctx.fillRect(ex, 0, 14, VIEW.height);

  // Pebble: tiny frozen droplets catching the light, placed by a fixed hash.
  for (let i = 0; i < 260; i += 1) {
    const h = (i * 2654435761) >>> 0;
    const px = L + 8 + ((h >>> 8) % 1000) / 1000 * (R - L - 16);
    const py = 8 + ((h >>> 18) % 1000) / 1000 * (VIEW.height - 16);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 255, 255, 0.28)' : 'rgba(60, 110, 140, 0.10)';
    ctx.beginPath();
    ctx.arc(px, py, 0.8 + (i % 4) * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRink(ctx, state) {
  const { match } = state;
  const px = SHEET.pxPerM;
  const top = sheetToScreen(0, SHEET.viewTopY).y;
  const bottom = sheetToScreen(0, SHEET.viewBottomY).y;
  const sx = SHEET.centerX - SHEET.halfWidth * px;
  const ex = SHEET.centerX + SHEET.halfWidth * px;

  ctx.save();
  // Sheet surface: a touch brighter than the surrounding apron.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(sx, top, ex - sx, bottom - top);

  // Centre line (dashed) from the back line to the hog line.
  const backY = sheetToScreen(0, SHEET.backLineY).y;
  const hogY = sheetToScreen(0, SHEET.hogLineY).y;
  ctx.strokeStyle = 'rgba(58, 104, 134, 0.40)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([7, 9]);
  ctx.beginPath();
  ctx.moveTo(SHEET.centerX, backY);
  ctx.lineTo(SHEET.centerX, hogY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Side lines.
  ctx.strokeStyle = 'rgba(40, 98, 140, 0.62)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(sx, top);
  ctx.lineTo(sx, bottom);
  ctx.moveTo(ex, top);
  ctx.lineTo(ex, bottom);
  ctx.stroke();

  // Back line.
  ctx.strokeStyle = 'rgba(40, 98, 140, 0.72)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx, backY);
  ctx.lineTo(ex, backY);
  ctx.stroke();

  // Tee line across the sheet.
  const teeY = sheetToScreen(0, 0).y;
  ctx.strokeStyle = 'rgba(196, 84, 66, 0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx, teeY);
  ctx.lineTo(ex, teeY);
  ctx.stroke();

  // Hog line: thick and red, the line every stone must cross whole.
  ctx.strokeStyle = '#c4523f';
  ctx.lineWidth = 5;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(sx, hogY);
  ctx.lineTo(ex, hogY);
  ctx.stroke();

  // The house: 12-foot, 8-foot, 4-foot rings and the button.
  const c = sheetToScreen(0, 0);
  for (const ring of RINGS) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, ring.r * px, 0, Math.PI * 2);
    ctx.fillStyle = ring.fill;
    ctx.fill();
    ctx.strokeStyle = ring.stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // A glassy highlight over the rings so they sit under the ice.
  const gloss = ctx.createRadialGradient(c.x - 40, c.y - 46, 8, c.x - 20, c.y - 20, 160);
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
  gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.beginPath();
  ctx.arc(c.x, c.y, SHEET.ring12 * px, 0, Math.PI * 2);
  ctx.fillStyle = gloss;
  ctx.fill();

  // Labels painted on the apron beside the lines.
  ctx.font = `700 9px ${FONT_UI}`;
  ctx.fillStyle = 'rgba(30, 78, 110, 0.66)';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('BACK LINE', sx + 6, backY + 12);
  ctx.fillText('TEE LINE', sx + 6, teeY - 11);
  ctx.fillStyle = 'rgba(150, 52, 38, 0.85)';
  ctx.fillText('HOG LINE', sx + 6, hogY + 12);
  ctx.textAlign = 'right';
  ctx.fillText('THAWLINE · SHEET 3', ex - 6, hogY + 12);
  ctx.restore();

  // Ring dimension hint while aiming at the house? No: keep the ice clean like a broadcast view.
  void match;
}

// ---------------------------------------------------------------------------------------------
// Trails, stones, ghost stones

function pathPoints(ctx, pts) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 1) {
    const p = sheetToScreen(pts[i].x, pts[i].y);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
}

function drawSweptRibbon(ctx, pts) {
  // Wide brushed band left by the broom, with rails and chevron strokes along it.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  pathPoints(ctx, pts);
  ctx.strokeStyle = 'rgba(240, 250, 255, 0.30)';
  ctx.lineWidth = 24;
  ctx.stroke();
  pathPoints(ctx, pts);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.lineWidth = 10;
  ctx.stroke();

  // Rails at plus/minus a broom head either side of the path.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 1) {
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = (-dy / len) * 0.17 * side;
      const ny = (dx / len) * 0.17 * side;
      const p = sheetToScreen(pts[i].x + nx, pts[i].y + ny);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Chevrons: the broom's own strokes, every third of a metre or so.
  let acc = 0;
  let nextAt = 0.16;
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1];
    const b = pts[i];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    while (acc + seg >= nextAt) {
      const t = (nextAt - acc) / (seg || 1);
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const p = sheetToScreen(x, y);
      const size = 7.5;
      for (const wing of [-1, 1]) {
        const ax = p.x - ux * size + uy * wing * size * 0.85;
        const ay = p.y + uy * size + ux * wing * size * 0.85;
        const bx = p.x + ux * 1.5;
        const by = p.y + uy * 1.5;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.60)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
      nextAt += 0.24;
    }
    acc += seg;
  }
}

function drawTrails(ctx, state) {
  const { match } = state;
  for (const stone of match.stones) {
    const trail = stone.trail;
    if (!trail || trail.length < 2) continue;
    const team = TEAMS[stone.team];
    // Faint full trace of the run.
    pathPoints(ctx, trail);
    ctx.strokeStyle = withAlpha(team.colorDeep, 0.15);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Split out the stretches the broom worked over.
    let run = [];
    let runStart = null;
    const flush = () => {
      if (run.length >= 2) drawSweptRibbon(ctx, run);
      run = [];
      runStart = null;
    };
    for (let i = 0; i < trail.length; i += 1) {
      const p = trail[i];
      const sweptSeg = i > 0 && (p.s || trail[i - 1].s);
      if (sweptSeg) {
        if (run.length === 0) {
          runStart = trail[i - 1];
          run.push(runStart);
        }
        run.push(p);
      } else {
        flush();
      }
    }
    flush();
    void runStart;
  }
}

function drawStoneShape(ctx, x, y, rot, teamId, opts = {}) {
  const team = TEAMS[teamId];
  const R = SHEET.stoneRadius * SHEET.pxPerM * (opts.scale ?? 1.18);

  // shadow on the ice
  ctx.beginPath();
  ctx.ellipse(x + 2.5, y + 3.5, R * 1.02, R * 0.96, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(12, 36, 54, 0.34)';
  ctx.fill();

  // granite body
  const body = ctx.createRadialGradient(x - R * 0.35, y - R * 0.4, R * 0.1, x, y, R);
  body.addColorStop(0, '#7c8a95');
  body.addColorStop(0.45, '#4a5661');
  body.addColorStop(1, '#232b33');
  ctx.beginPath();
  ctx.arc(x, y, R, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(214, 232, 243, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // the club band
  ctx.beginPath();
  ctx.arc(x, y, R * 0.68, 0, Math.PI * 2);
  ctx.strokeStyle = team.color;
  ctx.lineWidth = R * 0.30;
  ctx.stroke();

  // running edge and the turning handle
  ctx.beginPath();
  ctx.arc(x, y, R * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = team.colorDeep;
  ctx.fill();
  ctx.strokeStyle = team.colorPale;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(rot) * R * 0.32, y + Math.sin(rot) * R * 0.32);
  ctx.strokeStyle = team.colorPale;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 1.9, 0, Math.PI * 2);
  ctx.fillStyle = '#f6fbff';
  ctx.fill();
}

function drawStonesAndTrails(ctx, state) {
  const { match, ui } = state;
  drawTrails(ctx, state);

  // Glow under the stones that are counting, or the one that is moving.
  const measured = state.phase === 'end' || state.phase === 'over' ? (match.endResult || match.lastResult) : null;
  const scoring = new Set(measured ? measured.scoring : []);

  const live = match.stones.filter((s) => s.inPlay);
  for (const stone of live) {
    if (stone.moving) {
      const p = sheetToScreen(stone.x, stone.y);
      const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 44);
      g.addColorStop(0, withAlpha(TEAMS[stone.team].color, 0.42));
      g.addColorStop(1, withAlpha(TEAMS[stone.team].color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 44, 0, Math.PI * 2);
      ctx.fill();
    }
    if (scoring.has(stone.id)) {
      const p = sheetToScreen(stone.x, stone.y);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 25, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(246, 206, 116, 0.95)';
      ctx.lineWidth = 3;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  const sorted = live.slice().sort((a, b) => a.y - b.y);
  for (const stone of sorted) {
    const p = sheetToScreen(stone.x, stone.y);
    drawStoneShape(ctx, p.x, p.y, stone.rot, stone.team, { scale: stone.moving ? 1.2 : 1.16 });
  }

  // The stone in hand, waiting at the release point.
  if (match.inHand && state.phase !== 'end' && state.phase !== 'over') {
    const h = match.inHand;
    const p = sheetToScreen(h.x, h.y);
    const t = state.time ?? 0;
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 20 + pulse * 3, 0, Math.PI * 2);
    ctx.strokeStyle = withAlpha(TEAMS[h.team].color, 0.35 + pulse * 0.3);
    ctx.lineWidth = 2;
    ctx.stroke();
    drawStoneShape(ctx, p.x, p.y, t * 0.6, h.team, { scale: 1.2 });
  }
  void ui;
}

// ---------------------------------------------------------------------------------------------
// Aim, preview, broom and sweep

function drawBroom(ctx, x, y, angle, teamId, t) {
  const team = TEAMS[teamId];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // handle
  ctx.strokeStyle = '#d9c7a4';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(74, -42);
  ctx.stroke();
  ctx.strokeStyle = team.color;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(66, -36);
  ctx.lineTo(86, -48);
  ctx.stroke();
  // head
  const padW = 46;
  const padH = 17;
  ctx.fillStyle = 'rgba(10, 28, 42, 0.35)';
  roundRect(ctx, -padW / 2 + 2, -padH / 2 + 3, padW, padH, 6);
  ctx.fill();
  const grad = ctx.createLinearGradient(0, -padH / 2, 0, padH / 2);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.55, '#e3f0f7');
  grad.addColorStop(1, '#9fbccc');
  ctx.fillStyle = grad;
  roundRect(ctx, -padW / 2, -padH / 2, padW, padH, 6);
  ctx.fill();
  ctx.strokeStyle = team.colorDeep;
  ctx.lineWidth = 2;
  ctx.stroke();
  // bristle lines
  ctx.strokeStyle = 'rgba(40, 80, 105, 0.45)';
  ctx.lineWidth = 1;
  for (let i = -3; i <= 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 5.5, -padH / 2 + 3);
    ctx.lineTo(i * 5.5, padH / 2 - 3);
    ctx.stroke();
  }
  // a little scrub wobble
  const wob = Math.sin(t * 26) * 3;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 1.6;
  for (let k = 0; k < 3; k += 1) {
    ctx.beginPath();
    ctx.arc(-padW / 2 - 6 - k * 6, wob, 9 + k * 2, Math.PI * 0.55, Math.PI * 1.45);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAimAndShot(ctx, state) {
  const { match, ui, time } = state;
  const t = time ?? 0;

  // Aim line, curl preview, ghost rest stone and the broom target while a stone is in hand.
  if (state.phase === 'aim' && match.inHand && ui && ui.aim) {
    const aim = ui.aim;
    const team = TEAMS[match.inHand.team];
    const origin = sheetToScreen(match.inHand.x, match.inHand.y);
    const a = (aim.aimDeg * Math.PI) / 180;
    const farSheet = { x: Math.sin(a) * 11, y: Math.cos(a) * 11 + match.inHand.y };
    const far = sheetToScreen(farSheet.x, farSheet.y);

    ctx.save();
    ctx.setLineDash([9, 8]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(origin.x, origin.y);
    ctx.lineTo(far.x, far.y);
    ctx.stroke();
    ctx.setLineDash([]);
    // arrow head along the aim line
    const ang = Math.atan2(far.y - origin.y, far.x - origin.x);
    const mid = { x: lerp(origin.x, far.x, 0.5), y: lerp(origin.y, far.y, 0.5) };
    ctx.translate(mid.x, mid.y);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-6, -5.5);
    ctx.lineTo(-6, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Curl preview: the real physics path drawn as a dotted team-coloured thread.
    const pre = ui.preview;
    if (pre && pre.trail && pre.trail.length > 1) {
      const pts = pre.trail;
      pathPoints(ctx, pts);
      ctx.strokeStyle = withAlpha(team.color, 0.30);
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.setLineDash([3, 6]);
      pathPoints(ctx, pts);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.setLineDash([]);

      if (pre.alive) {
        const end = sheetToScreen(pre.rest.x, pre.rest.y);
        ctx.beginPath();
        ctx.arc(end.x, end.y, 16, 0, Math.PI * 2);
        ctx.strokeStyle = team.color;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = withAlpha(team.color, 0.18);
        ctx.fill();
        // small resting label, tucked under the ghost ring
        const label = pre.label || 'projected rest';
        ctx.font = `800 11px ${FONT_UI}`;
        const w = ctx.measureText(label).width + 16;
        const lx = end.x + 12;
        const ly = end.y + 14;
        ctx.fillStyle = 'rgba(7, 22, 35, 0.9)';
        roundRect(ctx, lx, ly, w, 20, 10);
        ctx.fill();
        ctx.strokeStyle = withAlpha(team.color, 0.75);
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#eaf6fd';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillText(label, lx + 8, ly + 10.5);
      }
    }

    // Pull-back line while the player drags the stone back to set weight.
    if (aim.dragging && aim.anchor && ui.dragPointer) {
      ctx.save();
      ctx.setLineDash([4, 6]);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(aim.anchor.x, aim.anchor.y);
      ctx.lineTo(ui.dragPointer.x, ui.dragPointer.y);
      ctx.stroke();
      ctx.restore();
    }

    // The broom resting where the mouse points: the skip's target on the ice.
    if (ui.pointer && ui.pointer.onIce) {
      const p = ui.pointer;
      ctx.save();
      ctx.strokeStyle = withAlpha(team.color, 0.95);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        ctx.beginPath();
        ctx.moveTo(p.x + dx * 21, p.y + dy * 21);
        ctx.lineTo(p.x + dx * 28, p.y + dy * 28);
        ctx.stroke();
      }
      ctx.restore();
      // the broom sits just beside the target
      drawBroom(ctx, p.x + 24, p.y + 10, -0.5 + Math.sin(t * 1.6) * 0.05, match.inHand.team, t);
    }

    // Weight pill beside the stone in hand.
    if (state.ui && ui.aim.showWeight !== false) {
      const zone = ZONES.find((z) => aim.power >= z.from && aim.power < z.to) || ZONES[ZONES.length - 1];
      const p = sheetToScreen(match.inHand.x, match.inHand.y);
      const txt = `${zone.name} · ${Math.round(aim.power * 100)}%`;
      ctx.font = `800 13px ${FONT_UI}`;
      const w = ctx.measureText(txt).width + 22;
      const bx = p.x - w / 2;
      const by = p.y - 70;
      ctx.fillStyle = 'rgba(7, 22, 35, 0.88)';
      roundRect(ctx, bx, by, w, 24, 12);
      ctx.fill();
      ctx.strokeStyle = withAlpha(zone.color, 0.9);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#f2fbff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, p.x, by + 12.5);
    }
  }

  // While a stone runs: the broom if sweeping, and a weight readout that follows it.
  if (state.phase === 'slide' && match.curShot) {
    const stone = match.stones.find((s) => s.id === match.curShot.stoneId);
    if (stone && stone.inPlay) {
      const p = sheetToScreen(stone.x, stone.y);
      const speed = Math.hypot(stone.vx, stone.vy);
      const dir = Math.atan2(stone.vy, stone.vx);
      if (stone.sweeping && ui.sweepOn) {
        // Work in screen space: sheet +y is up, screen y grows downward.
        const dirS = Math.atan2(-stone.vy, stone.vx);
        const side = stone.curlDir > 0 ? -1 : 1;
        const perp = dirS + side * Math.PI * 0.5;
        const bx = p.x + Math.cos(perp) * 26 - Math.cos(dirS) * 6;
        const by = p.y + Math.sin(perp) * 26 - Math.sin(dirS) * 6;
        drawBroom(ctx, bx, by, dirS + Math.sin(t * 24) * 0.24, stone.team, t);
        // SWEEP! callout on the open side of the stone
        ctx.save();
        ctx.font = `italic 800 25px ${FONT_UI}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const dx = p.x + (stone.curlDir > 0 ? -66 : 66);
        const dy = p.y - 34;
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(7, 22, 35, 0.8)';
        ctx.strokeText('SWEEP!', dx, dy);
        ctx.fillStyle = '#ffd98a';
        ctx.fillText('SWEEP!', dx, dy);
        ctx.restore();
      }
      // live speed chip beside the moving stone
      ctx.font = `700 11px ${FONT_UI}`;
      const info = `${speed.toFixed(1)} m/s`;
      const tw = ctx.measureText(info).width + 16;
      ctx.fillStyle = 'rgba(7, 22, 35, 0.78)';
      roundRect(ctx, p.x - tw / 2, p.y + 22, tw, 19, 9);
      ctx.fill();
      ctx.fillStyle = '#e9f6fd';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(info, p.x, p.y + 32);
    }
  }
  void speedToPower;
  void powerToSpeed;
  void PHYS;
  void RULES;
  void TITLE;
  void SUBTITLE;
  void PALETTE;
  void clamp;
  void distanceToButton;
  void inHouse;
}

// ---------------------------------------------------------------------------------------------
// Particles, floating callouts, and the small score ribbon on the ice

function drawEffects(ctx, state) {
  const fx = state.fx;
  if (!fx) return;
  for (const p of fx.particles || []) {
    const k = clamp(p.life / p.maxLife, 0, 1);
    const s = sheetToScreen(p.x, p.y);
    ctx.globalAlpha = k;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.size * (0.5 + k * 0.7), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of fx.floaters || []) {
    const k = clamp(f.life / f.maxLife, 0, 1);
    const s = sheetToScreen(f.x, f.y);
    const rise = (1 - k) * 26;
    ctx.globalAlpha = Math.min(1, k * 1.4);
    ctx.font = `${f.weight || 800} ${f.size || 18}px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(6, 20, 32, 0.8)';
    ctx.strokeText(f.text, s.x, s.y - rise);
    ctx.fillStyle = f.color || '#ffffff';
    ctx.fillText(f.text, s.x, s.y - rise);
  }
  ctx.globalAlpha = 1;
}

function drawIceChips(ctx, state) {
  const { match } = state;
  if (state.screen === 'title') return;
  if (state.phase === 'end' || state.phase === 'over') return;
  const cx = (SHEET.iceLeft + SHEET.iceRight) / 2;
  const cy = 701;
  const hammerTeam = TEAMS[match.hammer];
  const segs = [
    { text: `END ${Math.min(match.endNo, match.endsTotal)} OF ${match.endsTotal}`, color: '#f2c879', weight: 800 },
    { text: '   ·   ', color: 'rgba(160, 200, 224, 0.55)', weight: 600 },
    { text: 'HAMMER ', color: 'rgba(196, 222, 238, 0.8)', weight: 700 },
    { text: hammerTeam.short, color: hammerTeam.color, weight: 800 },
    { text: '   ·   ', color: 'rgba(160, 200, 224, 0.55)', weight: 600 },
    { text: 'AURORA ', color: TEAMS.aurora.color, weight: 800 },
    { text: `${match.totals.aurora} – ${match.totals.ember}`, color: '#ffffff', weight: 800 },
    { text: ' EMBER', color: TEAMS.ember.color, weight: 800 },
  ];
  ctx.save();
  ctx.font = `800 12px ${FONT_UI}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  setSpacing(ctx, '1px');
  let total = 0;
  for (const seg of segs) {
    ctx.font = `${seg.weight} 12px ${FONT_UI}`;
    seg.w = ctx.measureText(seg.text).width;
    total += seg.w;
  }
  const bx = cx - total / 2 - 16;
  const bw = total + 32;
  ctx.fillStyle = 'rgba(6, 20, 32, 0.86)';
  roundRect(ctx, bx, cy - 13, bw, 26, 13);
  ctx.fill();
  ctx.strokeStyle = 'rgba(170, 220, 245, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
  let x = bx + 16;
  for (const seg of segs) {
    ctx.font = `${seg.weight} 12px ${FONT_UI}`;
    ctx.fillStyle = seg.color;
    ctx.fillText(seg.text, x, cy + 0.5);
    x += seg.w;
  }
  ctx.restore();
}

function setSpacing(ctx, v) {
  try {
    ctx.letterSpacing = v;
  } catch {
    // ignore where unsupported
  }
}
