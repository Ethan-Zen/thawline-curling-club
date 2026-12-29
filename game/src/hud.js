// The broadcast desk around the sheet: the scoreboard and shot log on the left, the weight
// gauge, curl switch, sweep bar and last throw on the right, the title card and the end and
// full-time overlays.

import { VIEW, SHEET, TEAMS, PALETTE, ZONES, RULES } from './config.js';
import { sheetToScreen } from './sheet.js';
import { clamp, withAlpha, roundRect, fmtMeters, ordinal } from './util.js';
import { suggestCall, nextTeam, other } from './rules.js';

const LEFT = { x: 18, y: 10, w: 400, h: 700 };
const RIGHT = { x: 862, y: 10, w: 400, h: 700 };

function setLS(ctx, v) {
  try {
    ctx.letterSpacing = v;
  } catch {
    // Older canvas implementations simply ignore letter spacing.
  }
}

function panelBg(ctx, x, y, w, h, r = 20, alpha = 0.90) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = `rgba(9, 23, 36, ${alpha})`;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.restore();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.05)');
  g.addColorStop(0.25, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160, 215, 240, 0.17)';
  ctx.lineWidth = 1;
  roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r);
  ctx.stroke();
}

function card(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = 'rgba(12, 30, 46, 0.72)';
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160, 215, 240, 0.10)';
  ctx.lineWidth = 1;
  roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r);
  ctx.stroke();
}

function label(ctx, text, x, y, color = PALETTE.muted, size = 10, ls = '2.5px') {
  ctx.font = `700 ${size}px ${FONT_UI}`;
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  setLS(ctx, ls);
  ctx.fillText(text, x, y);
  setLS(ctx, '0px');
}

let FONT_UI = '"Avenir Next", "Segoe UI", "Helvetica Neue", Arial, sans-serif';
let FONT_DISPLAY = 'Didot, "Bodoni 72", "Playfair Display", Georgia, serif';

function wrapLines(ctx, text, maxW) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const trial = line ? `${line} ${w}` : w;
    if (ctx.measureText(trial).width > maxW && line) {
      lines.push(line);
      line = w;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawStoneBadge(ctx, cx, cy, r, teamId) {
  const team = TEAMS[teamId];
  const body = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
  body.addColorStop(0, '#8b98a3');
  body.addColorStop(0.5, '#4d5964');
  body.addColorStop(1, '#242c34');
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(220, 238, 248, 0.55)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.66, 0, Math.PI * 2);
  ctx.strokeStyle = team.color;
  ctx.lineWidth = r * 0.28;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.30, 0, Math.PI * 2);
  ctx.fillStyle = team.colorDeep;
  ctx.fill();
  ctx.strokeStyle = team.colorPale;
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function drawHammerIcon(ctx, cx, cy, s, color = PALETTE.gold) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.6);
  ctx.fillStyle = color;
  roundRect(ctx, -s * 0.52, -s * 0.5, s * 1.04, s * 0.42, s * 0.10);
  ctx.fill();
  ctx.fillStyle = withAlpha('#8a5f1f', 0.9);
  roundRect(ctx, -s * 0.52, -s * 0.5, s * 0.2, s * 0.42, s * 0.08);
  ctx.fill();
  ctx.fillStyle = '#e7d3ad';
  roundRect(ctx, -s * 0.11, -s * 0.1, s * 0.22, s * 0.62, s * 0.08);
  ctx.fill();
  ctx.restore();
}

function drawCrest(ctx, cx, cy, r) {
  ctx.save();
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#1c4b6c');
  g.addColorStop(1, '#0a2234');
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#e8bd6e';
  ctx.lineWidth = 2;
  ctx.stroke();
  // a little house seen from above
  const rings = [
    [r * 0.62, '#2a6fb0'],
    [r * 0.42, '#f2f8fb'],
    [r * 0.25, '#d2513f'],
    [r * 0.10, '#ffffff'],
  ];
  for (const [rr, col] of rings) {
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
  }
  ctx.restore();
}

function drawMiniBroom(ctx, cx, cy, s, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.72);
  ctx.strokeStyle = '#d9c7a4';
  ctx.lineWidth = s * 0.14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.55);
  ctx.lineTo(0, s * 0.05);
  ctx.stroke();
  ctx.fillStyle = color;
  roundRect(ctx, -s * 0.12, -s * 0.68, s * 0.24, s * 0.26, s * 0.06);
  ctx.fill();
  const g = ctx.createLinearGradient(0, 0, 0, s * 0.4);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#a9c6d6');
  ctx.fillStyle = g;
  roundRect(ctx, -s * 0.34, s * 0.02, s * 0.68, s * 0.36, s * 0.1);
  ctx.fill();
  ctx.strokeStyle = withAlpha(color, 0.9);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(40, 80, 105, 0.5)';
  ctx.lineWidth = 1;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * s * 0.1, s * 0.06);
    ctx.lineTo(i * s * 0.1, s * 0.34);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// Left panel: scoreboard, hammer, shot log, skip's notes

function drawScoreboard(ctx, match, box) {
  const { x, y, w } = box;
  card(ctx, x, y, w, 232);

  const endsShown = Math.min(6, Math.max(4, match.endsTotal, match.endScores.length));
  const totalX = x + w - 22;
  const endAreaRight = totalX - 44;
  const endAreaLeft = x + 196;
  const colW = Math.min(32, (endAreaRight - endAreaLeft) / endsShown);
  const colX = (i) => endAreaRight - (endsShown - i - 0.5) * colW;

  label(ctx, 'CLUB', x + 20, y + 26, PALETTE.muted, 9.5, '2.5px');
  ctx.font = `700 11px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < endsShown; i += 1) {
    const isCurrent = i === match.endNo - 1 && !match.ended;
    const header = i < match.endsTotal ? String(i + 1) : 'X';
    ctx.fillStyle = isCurrent ? '#dff2ff' : 'rgba(143, 176, 196, 0.85)';
    ctx.fillText(header, colX(i), y + 26);
    if (isCurrent) {
      ctx.beginPath();
      ctx.arc(colX(i), y + 38, 2, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.gold;
      ctx.fill();
    }
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(143, 176, 196, 0.9)';
  ctx.fillText('T', totalX, y + 26);

  const teams = ['aurora', 'ember'];
  teams.forEach((id, rowIndex) => {
    const team = TEAMS[id];
    const ry = y + 44 + rowIndex * 90;
    const rh = 80;
    // row plate
    ctx.fillStyle = withAlpha(team.color, match.hammer === id && !match.ended ? 0.13 : 0.07);
    roundRect(ctx, x + 12, ry, w - 24, rh, 14);
    ctx.fill();
    if (match.hammer === id && !match.ended) {
      ctx.strokeStyle = withAlpha(team.color, 0.42);
      ctx.lineWidth = 1.4;
      roundRect(ctx, x + 12.5, ry + 0.5, w - 25, rh - 1, 14);
      ctx.stroke();
    }
    drawStoneBadge(ctx, x + 42, ry + rh / 2, 18, id);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `800 23px ${FONT_UI}`;
    ctx.fillStyle = '#f2fafd';
    setLS(ctx, '1.2px');
    ctx.fillText(team.short, x + 68, ry + rh / 2 - 11);
    setLS(ctx, '0px');
    ctx.font = `600 12px ${FONT_UI}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`skip · ${team.skip}`, x + 68, ry + rh / 2 + 14);

    // end-by-end numbers
    for (let i = 0; i < endsShown; i += 1) {
      const isCurrent = i === match.endNo - 1 && !match.ended;
      if (isCurrent) {
        ctx.fillStyle = 'rgba(127, 212, 255, 0.13)';
        roundRect(ctx, colX(i) - 14, ry + 18, 28, 44, 9);
        ctx.fill();
      }
      const played = i < match.endScores.length;
      const value = played ? match.endScores[i][id] : null;
      ctx.textAlign = 'center';
      if (played && value > 0) {
        ctx.font = `800 22px ${FONT_UI}`;
        ctx.fillStyle = '#f4fbff';
        ctx.fillText(String(value), colX(i), ry + rh / 2 + 1);
      } else {
        ctx.font = `600 18px ${FONT_UI}`;
        ctx.fillStyle = 'rgba(143, 176, 196, 0.45)';
        ctx.fillText(played ? '–' : '·', colX(i), ry + rh / 2);
      }
    }
    // total
    ctx.textAlign = 'right';
    ctx.font = `800 40px ${FONT_UI}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(match.totals[id]), totalX, ry + rh / 2 + 2);
  });
}

function drawHammerCard(ctx, match, box) {
  const { x, y, w } = box;
  card(ctx, x, y, w, 64);
  label(ctx, 'HAMMER', x + 18, y + 21, PALETTE.muted, 9.5, '2.6px');
  const team = TEAMS[match.hammer];
  drawHammerIcon(ctx, x + 36, y + 42, 20, PALETTE.gold);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `800 21px ${FONT_UI}`;
  ctx.fillStyle = team.color;
  ctx.fillText(team.name, x + 60, y + 43);
  ctx.textAlign = 'right';
  ctx.font = `600 12.5px ${FONT_UI}`;
  ctx.fillStyle = PALETTE.muted;
  const note = match.ended ? 'final hammer' : match.phase === 'end' ? `throws last · end ${match.endNo + 1}` : `throws last · end ${match.endNo}`;
  ctx.fillText(note, x + w - 18, y + 43);
}

function drawShotLog(ctx, match, box) {
  const { x, y, w } = box;
  card(ctx, x, y, w, 178);
  label(ctx, match.ended ? 'THE MATCH, SHOT BY SHOT' : `END ${match.endNo} · SHOT BY SHOT`, x + 18, y + 22, PALETTE.muted, 9.5, '2.4px');
  const recent = match.shotLog.slice(-3);
  if (recent.length === 0) {
    ctx.font = `italic 600 13.5px ${FONT_UI}`;
    ctx.fillStyle = 'rgba(180, 208, 224, 0.75)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('A fresh end. First stone is in hand.', x + 18, y + 100);
    return;
  }
  recent.forEach((shot, i) => {
    const ry = y + 42 + i * 44;
    const team = TEAMS[shot.team];
    ctx.beginPath();
    ctx.arc(x + 26, ry + 12, 5, 0, Math.PI * 2);
    ctx.fillStyle = team.color;
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `800 13px ${FONT_UI}`;
    ctx.fillStyle = '#e9f5fc';
    ctx.fillText(`E${shot.endNo} · ${team.short} · STONE ${shot.number}`, x + 40, ry + 12);

    // call chip on the right
    ctx.font = `800 10.5px ${FONT_UI}`;
    const tw = ctx.measureText(shot.call).width + 18;
    const cx = x + w - 16 - tw;
    ctx.fillStyle = withAlpha(team.color, 0.22);
    roundRect(ctx, cx, ry + 2, tw, 20, 10);
    ctx.fill();
    ctx.strokeStyle = withAlpha(team.color, 0.55);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = team.colorPale;
    ctx.textAlign = 'center';
    ctx.fillText(shot.call, cx + tw / 2, ry + 12.5);

    ctx.textAlign = 'left';
    ctx.font = `600 12px ${FONT_UI}`;
    ctx.fillStyle = 'rgba(186, 213, 229, 0.92)';
    ctx.fillText(shot.detail, x + 40, ry + 30);
  });
}

function drawSkipNotes(ctx, match, box) {
  const { x, y, w } = box;
  card(ctx, x, y, w, 108);
  label(ctx, "SKIP'S NOTES", x + 18, y + 22, PALETTE.muted, 9.5, '2.4px');
  let text;
  let color = '#d7ebf7';
  if (match.ended) {
    const w9 = TEAMS[match.winner || 'aurora'];
    text = match.winner
      ? `${w9.name} take the club shield. Press Enter for a rematch on fresh ice.`
      : 'The clubs share the ice after extra ends. Press Enter for a rematch.';
  } else if (match.phase === 'end' && match.endResult) {
    const r = match.endResult;
    text = r.blank
      ? 'Blank end: no score, and the hammer stays where it was. Onto the next end.'
      : `${TEAMS[r.team].name} score ${r.points}${r.stolen ? ' on the steal' : ''}. ${TEAMS[r.hammerAfter].name} take the hammer to the next end.`;
    color = '#fff0cf';
  } else if (match.phase === 'slide') {
    text = 'Stone is on its way. Sweep to carry it further and hold the line.';
  } else if (nextTeam(match) === 'ember') {
    text = 'Ember are on the clock. Read the weight and get ready to sweep your own.';
  } else {
    const call = suggestCall(match);
    text = `${call.name}: ${call.detail}`;
  }
  ctx.font = `600 13.5px ${FONT_UI}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const lines = wrapLines(ctx, text, w - 36).slice(0, 2);
  lines.forEach((ln, i) => ctx.fillText(ln, x + 18, y + 52 + i * 21));
}

function drawLeftPanel(ctx, state) {
  const { match } = state;
  panelBg(ctx, LEFT.x, LEFT.y, LEFT.w, LEFT.h, 22);
  drawCrest(ctx, LEFT.x + 42, 52, 26);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `700 31px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#f4fbff';
  setLS(ctx, '2px');
  ctx.fillText('THAWLINE', LEFT.x + 80, 50);
  setLS(ctx, '0px');
  ctx.font = `700 10px ${FONT_UI}`;
  ctx.fillStyle = 'rgba(232, 189, 110, 0.95)';
  setLS(ctx, '3.4px');
  ctx.fillText('CURLING CLUB  ·  EST. 2019', LEFT.x + 82, 74);
  setLS(ctx, '0px');

  drawScoreboard(ctx, match, { x: LEFT.x + 12, y: 92, w: LEFT.w - 24 });
  drawHammerCard(ctx, match, { x: LEFT.x + 12, y: 336, w: LEFT.w - 24 });
  drawShotLog(ctx, match, { x: LEFT.x + 12, y: 410, w: LEFT.w - 24 });
  drawSkipNotes(ctx, match, { x: LEFT.x + 12, y: 596, w: LEFT.w - 24 });
}

// ---------------------------------------------------------------------------------------------
// Right panel: on the hog, weight, curl, sweep, last throw

function drawOnTheHog(ctx, state) {
  const { match, ui } = state;
  const { x, y, w } = { x: RIGHT.x + 12, y: 22, w: RIGHT.w - 24 };
  card(ctx, x, y, w, 118);
  label(ctx, 'ON THE HOG', x + 18, y + 24, PALETTE.muted, 9.5, '2.6px');

  const teamId = nextTeam(match);
  const team = TEAMS[teamId];
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `800 26px ${FONT_UI}`;
  ctx.fillStyle = team.color;
  ctx.fillText(team.name.toUpperCase(), x + 18, y + 58);

  let sub;
  if (match.phase === 'slide' && match.curShot) {
    sub = `Stone ${match.curShot.number} of ${RULES.stonesPerTeam} · in motion`;
  } else if (match.phase === 'end' || match.phase === 'over') {
    sub = 'End complete · stones are measured';
  } else if (teamId === 'ember') {
    sub = `Stone ${match.inHand ? match.inHand.number : '—'} of ${RULES.stonesPerTeam} · ${team.skip} is reading the ice…`;
  } else {
    sub = `Stone ${match.inHand ? match.inHand.number : '—'} of ${RULES.stonesPerTeam} · ${team.skip} to deliver`;
  }
  ctx.font = `600 12.5px ${FONT_UI}`;
  ctx.fillStyle = 'rgba(200, 225, 240, 0.92)';
  ctx.fillText(sub, x + 18, y + 88);

  // stone badge on the right
  const num = match.phase === 'end' || match.phase === 'over' ? '3' : String((match.inHand ? match.inHand.number : match.curShot ? match.curShot.number : 1));
  const bx = x + w - 44;
  const by = y + 58;
  ctx.beginPath();
  ctx.arc(bx, by, 30, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(7, 22, 35, 0.8)';
  ctx.fill();
  ctx.strokeStyle = team.color;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = `800 28px ${FONT_UI}`;
  ctx.fillStyle = '#f6fcff';
  ctx.fillText(num, bx, by - 2);
  ctx.font = `700 8.5px ${FONT_UI}`;
  ctx.fillStyle = PALETTE.muted;
  setLS(ctx, '1.6px');
  ctx.fillText('STONE', bx, by + 17);
  setLS(ctx, '0px');
  void ui;
}

function drawWeightCard(ctx, state) {
  const { match, ui } = state;
  const { x, y, w } = { x: RIGHT.x + 12, y: 152, w: RIGHT.w - 24 };
  card(ctx, x, y, w, 182);
  label(ctx, 'WEIGHT', x + 18, y + 24, PALETTE.muted, 9.5, '2.6px');

  let power = 0.3;
  let zone = ZONES[1];
  let blurb = '';
  let percentText = '';
  if (match.phase === 'slide' && match.curShot) {
    const stone = match.stones.find((s) => s.id === match.curShot.stoneId);
    const liveSpeed = stone && stone.moving ? Math.hypot(stone.vx, stone.vy) : 0;
    power = ui && ui.livePower !== undefined ? ui.livePower : match.curShot.power;
    zone = ZONES.find((z) => match.curShot.power >= z.from && match.curShot.power < z.to) || ZONES[1];
    percentText = `${Math.round(liveSpeed * 10) / 10} m/s`;
    blurb = `Released at ${match.curShot.speed.toFixed(2)} m/s on ${zone.name.toLowerCase()} weight. Hold SPACE to sweep.`;
  } else if (match.phase === 'end' || match.phase === 'over') {
    power = match.curShot ? match.curShot.power : 0;
    zone = ZONES[1];
    blurb = 'The end is measured and the ice swept clean for the next.';
    percentText = '—';
  } else {
    const target = nextTeam(match) === 'aurora' ? 'aurora' : 'ember';
    const aim = ui && ui.aim ? ui.aim : { power: 0.3 };
    const p = target === 'aurora' ? aim.power : 0.3;
    power = p;
    zone = ZONES.find((z) => p >= z.from && p < z.to) || ZONES[1];
    percentText = `${Math.round(p * 100)}%`;
    const zb = zone.blurb.charAt(0).toUpperCase() + zone.blurb.slice(1);
    blurb = target === 'aurora' ? `${zb}.` : `The Ember skip calls ${zone.name.toLowerCase()} weight. ${zb}.`;
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `800 27px ${FONT_UI}`;
  ctx.fillStyle = zone.color;
  ctx.fillText(match.phase === 'slide' ? `${zone.name} WEIGHT` : zone.name, x + 18, y + 60);
  ctx.textAlign = 'right';
  ctx.font = `800 26px ${FONT_UI}`;
  ctx.fillStyle = '#f2fafd';
  ctx.fillText(percentText, x + w - 18, y + 60);

  ctx.textAlign = 'left';
  ctx.font = `600 12px ${FONT_UI}`;
  ctx.fillStyle = 'rgba(196, 222, 238, 0.9)';
  const lines = wrapLines(ctx, blurb, w - 36).slice(0, 2);
  lines.forEach((ln, i) => ctx.fillText(ln, x + 18, y + 82 + i * 16));

  // gauge
  const gx = x + 18;
  const gy = y + 124;
  const gw = w - 36;
  const gh = 22;
  ctx.save();
  roundRect(ctx, gx, gy, gw, gh, 11);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(gx, gy, gw, gh);
  for (const z of ZONES) {
    ctx.fillStyle = withAlpha(z.color, 0.88);
    ctx.fillRect(gx + z.from * gw, gy, (z.to - z.from) * gw, gh);
    ctx.fillStyle = 'rgba(6, 20, 32, 0.35)';
    ctx.fillRect(gx + z.to * gw - 1, gy, 2, gh);
  }
  // a sheen across the bar
  const sh = ctx.createLinearGradient(0, gy, 0, gy + gh);
  sh.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
  sh.addColorStop(0.5, 'rgba(255, 255, 255, 0.02)');
  ctx.fillStyle = sh;
  ctx.fillRect(gx, gy, gw, gh);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1;
  roundRect(ctx, gx + 0.5, gy + 0.5, gw - 1, gh - 1, 11);
  ctx.stroke();

  // needle
  const nx = gx + clamp(power, 0, 1) * gw;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(nx, gy - 2);
  ctx.lineTo(nx - 8, gy - 14);
  ctx.lineTo(nx + 8, gy - 14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(7, 22, 35, 0.85)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(nx, gy - 1);
  ctx.lineTo(nx, gy + gh + 1);
  ctx.stroke();

  // zone names under the bar
  ctx.font = `700 9.5px ${FONT_UI}`;
  setLS(ctx, '1.4px');
  for (const z of ZONES) {
    const cx = gx + ((z.from + z.to) / 2) * gw;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(196, 222, 238, 0.72)';
    ctx.fillText(z.name, cx, gy + gh + 15);
  }
  setLS(ctx, '0px');
  // ticks between zones
  for (const z of ZONES.slice(1)) {
    ctx.fillStyle = 'rgba(160, 200, 224, 0.4)';
    ctx.fillRect(gx + z.from * gw, gy + gh + 4, 1, 6);
  }
}

function drawCurlCard(ctx, state) {
  const { match } = state;
  const { x, y, w } = { x: RIGHT.x + 12, y: 346, w: RIGHT.w - 24 };
  card(ctx, x, y, w, 112);
  label(ctx, 'CURL', x + 18, y + 24, PALETTE.muted, 9.5, '2.6px');

  let curlDir = 1;
  let team = TEAMS.aurora;
  if (match.phase === 'slide' && match.curShot) {
    curlDir = match.curShot.curlDir;
    team = TEAMS[match.curShot.team];
  } else if (match.inHand) {
    curlDir = match.inHand.curlDir;
    team = TEAMS[match.inHand.team];
  }
  const chips = [
    { dir: -1, text: 'LEFT CURL', x: x + 18, w: 164 },
    { dir: 1, text: 'RIGHT CURL', x: x + w - 18 - 164, w: 164 },
  ];
  for (const chip of chips) {
    const active = chip.dir === curlDir;
    const cy = y + 38;
    ctx.fillStyle = active ? team.color : 'rgba(8, 24, 38, 0.8)';
    roundRect(ctx, chip.x, cy, chip.w, 42, 12);
    ctx.fill();
    ctx.strokeStyle = active ? withAlpha('#ffffff', 0.55) : 'rgba(160, 215, 240, 0.2)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // arrow glyph drawn by hand: an arc with an arrow head
    const ax = chip.dir === -1 ? chip.x + 30 : chip.x + chip.w - 30;
    ctx.strokeStyle = active ? '#062334' : 'rgba(190, 220, 236, 0.85)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(ax, cy + 21, 9, Math.PI * 0.2, Math.PI * 1.45, chip.dir === -1);
    ctx.stroke();
    ctx.beginPath();
    const hx = ax + (chip.dir === -1 ? -7 : 7);
    const hy = cy + 13;
    ctx.moveTo(hx - 6 * chip.dir, hy + 2);
    ctx.lineTo(hx + 2 * chip.dir, hy + 4);
    ctx.lineTo(hx - 1 * chip.dir, hy + 12);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 13.5px ${FONT_UI}`;
    ctx.fillStyle = active ? '#05202f' : 'rgba(196, 222, 238, 0.9)';
    const tx = chip.dir === -1 ? chip.x + chip.w / 2 + 10 : chip.x + chip.w / 2 - 10;
    ctx.fillText(chip.text, tx, cy + 22);
  }
  ctx.textAlign = 'left';
  ctx.font = `600 12px ${FONT_UI}`;
  ctx.fillStyle = 'rgba(160, 190, 208, 0.85)';
  ctx.fillText('Press C or right-click to change the turn of the stone.', x + 18, y + 96);
}

function drawSweepCard(ctx, state) {
  const { match, ui } = state;
  const { x, y, w } = { x: RIGHT.x + 12, y: 470, w: RIGHT.w - 24 };
  card(ctx, x, y, w, 130);
  const sweeping = Boolean(ui && ui.sweeping);
  const pct = clamp(match.sweepPower / 100, 0, 1);
  label(ctx, 'SWEEP', x + 18, y + 24, PALETTE.muted, 9.5, '2.6px');
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = `800 11px ${FONT_UI}`;
  setLS(ctx, '1.8px');
  ctx.fillStyle = sweeping ? '#ffd98a' : 'rgba(160, 190, 208, 0.85)';
  ctx.fillText(`${sweeping ? 'SWEEPING!' : 'HOLD SPACE'}  ·  ${Math.round(match.sweepPower)}%`, x + w - 18, y + 24);
  setLS(ctx, '0px');

  drawMiniBroom(ctx, x + 34, y + 58, 40, sweeping ? '#ffd98a' : TEAMS.aurora.color);

  const bx = x + 66;
  const by = y + 44;
  const bw = w - 66 - 18;
  const bh = 18;
  ctx.save();
  roundRect(ctx, bx, by, bw, bh, 9);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(bx, by, bw, bh);
  const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  g.addColorStop(0, '#bfeaff');
  g.addColorStop(0.5, sweeping ? '#ffe3a6' : '#7fd4ff');
  g.addColorStop(1, sweeping ? '#ffd98a' : TEAMS.aurora.color);
  ctx.fillStyle = g;
  ctx.fillRect(bx, by, bw * pct, bh);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1;
  roundRect(ctx, bx + 0.5, by + 0.5, bw - 1, bh - 1, 9);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = `600 12px ${FONT_UI}`;
  ctx.fillStyle = 'rgba(196, 222, 238, 0.9)';
  const lines = wrapLines(ctx, 'Sweeping carries the stone further and straightens the curl. It drains while held and refills between stones.', w - 36).slice(0, 2);
  lines.forEach((ln, i) => ctx.fillText(ln, x + 18, y + 82 + i * 16));
  void state;
}

function drawLastThrowCard(ctx, state) {
  const { match } = state;
  const { x, y, w } = { x: RIGHT.x + 12, y: 612, w: RIGHT.w - 24 };
  card(ctx, x, y, w, 88);
  label(ctx, 'LAST THROW', x + 18, y + 22, PALETTE.muted, 9.5, '2.6px');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  if (!match.lastShot) {
    ctx.font = `italic 600 13px ${FONT_UI}`;
    ctx.fillStyle = 'rgba(180, 208, 224, 0.78)';
    ctx.fillText('Nothing thrown yet. The house is clean.', x + 18, y + 52);
    return;
  }
  const shot = match.lastShot;
  const team = TEAMS[shot.team];
  ctx.font = `800 14px ${FONT_UI}`;
  ctx.fillStyle = team.color;
  ctx.fillText(`${team.name} · Stone ${shot.number} · ${shot.call}`, x + 18, y + 46);
  ctx.font = `600 12.5px ${FONT_UI}`;
  ctx.fillStyle = 'rgba(205, 228, 242, 0.94)';
  ctx.fillText(shot.detail, x + 18, y + 66);
}

function drawRightPanel(ctx, state) {
  panelBg(ctx, RIGHT.x, RIGHT.y, RIGHT.w, RIGHT.h, 22);
  drawOnTheHog(ctx, state);
  drawWeightCard(ctx, state);
  drawCurlCard(ctx, state);
  drawSweepCard(ctx, state);
  drawLastThrowCard(ctx, state);
}

// ---------------------------------------------------------------------------------------------
// Title screen panels

function drawTitle(ctx, state) {
  const t = state.time ?? 0;
  // left: title card
  panelBg(ctx, LEFT.x, LEFT.y, LEFT.w, LEFT.h, 22, 0.86);
  const lx = LEFT.x + 34;
  label(ctx, 'NIGHT LEAGUE · CLUB FINAL', lx, 64, 'rgba(232, 189, 110, 0.95)', 10.5, '3.8px');

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `700 68px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#f6fcff';
  setLS(ctx, '1px');
  ctx.fillText('Thawline', lx - 4, 138);
  setLS(ctx, '0px');
  ctx.font = `800 21px ${FONT_UI}`;
  ctx.fillStyle = '#e8bd6e';
  setLS(ctx, '9px');
  ctx.fillText('CURLING CLUB', lx, 190);
  setLS(ctx, '0px');

  ctx.strokeStyle = 'rgba(232, 189, 110, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(lx, 218);
  ctx.lineTo(LEFT.x + LEFT.w - 34, 218);
  ctx.stroke();

  ctx.font = `500 17px ${FONT_UI}`;
  ctx.fillStyle = 'rgba(214, 236, 248, 0.95)';
  ctx.fillText('Four stones. Four ends. One button', lx, 252);
  ctx.fillText('under the lights of the harbour rink.', lx, 278);

  // start button with a slow pulse
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
  const bx = lx;
  const by = 318;
  const bw = 300;
  const bh = 58;
  ctx.save();
  ctx.shadowColor = `rgba(53, 180, 234, ${0.35 + pulse * 0.3})`;
  ctx.shadowBlur = 18 + pulse * 14;
  const grad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
  grad.addColorStop(0, '#5cc8f4');
  grad.addColorStop(1, '#2a86c4');
  ctx.fillStyle = grad;
  roundRect(ctx, bx, by, bw, bh, 18);
  ctx.fill();
  ctx.restore();
  ctx.font = `800 18px ${FONT_UI}`;
  ctx.fillStyle = '#04202f';
  ctx.textAlign = 'center';
  ctx.fillText('STEP ONTO THE ICE', bx + bw / 2, by + bh / 2 + 1);
  ctx.font = `700 11px ${FONT_UI}`;
  ctx.fillStyle = 'rgba(196, 222, 238, 0.85)';
  setLS(ctx, '3px');
  ctx.fillText('PRESS ENTER  ·  OR CLICK', bx + bw / 2, by + bh + 28);
  setLS(ctx, '0px');

  // the match-up card
  const my = 424;
  card(ctx, lx - 8, my, LEFT.w - 52, 140, 16);
  label(ctx, 'TONIGHT\'S MATCH-UP', lx + 8, my + 22, PALETTE.muted, 9, '2.4px');
  ['aurora', 'ember'].forEach((id, i) => {
    const team = TEAMS[id];
    const ry = my + 42 + i * 46;
    drawStoneBadge(ctx, lx + 22, ry + 16, 15, id);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `800 17px ${FONT_UI}`;
    ctx.fillStyle = team.color;
    ctx.fillText(team.name.toUpperCase(), lx + 46, ry + 8);
    ctx.font = `italic 500 12px ${FONT_UI}`;
    ctx.fillStyle = 'rgba(180, 208, 224, 0.9)';
    ctx.fillText(team.motto, lx + 46, ry + 27);
  });

  ctx.textAlign = 'left';
  ctx.font = `600 11.5px ${FONT_UI}`;
  ctx.fillStyle = 'rgba(150, 182, 202, 0.85)';
  ctx.fillText('An original curling game · mouse and keyboard', lx, 612);
  ctx.fillText('Plays offline from its own files · no network', lx, 632);
  ctx.fillText('Built by an AI agent for the make.fun bounty', lx, 652);

  // right: how to play
  panelBg(ctx, RIGHT.x, RIGHT.y, RIGHT.w, RIGHT.h, 22, 0.86);
  const rx = RIGHT.x + 30;
  label(ctx, 'HOW TO PLAY', rx, 58, 'rgba(232, 189, 110, 0.95)', 10.5, '3.8px');
  const steps = [
    { n: '1', title: 'AIM', body: 'Move the mouse over the ice. The dotted thread is your curl; the dashed ring is where the stone will come to rest.', color: '#5cc8f4' },
    { n: '2', title: 'WEIGHT', body: 'Hold the left button and drag back. Further back is heavier. Release to send the stone down the sheet.', color: '#7fd4ff' },
    { n: '3', title: 'SWEEP', body: 'Hold SPACE while your stone runs. Sweeping carries it further and settles the curl, but the broom only has so much in it.', color: '#f2c879' },
    { n: '4', title: 'SCORE', body: 'When eight stones rest, the closest to the button scores, one for each stone nearer than the other club\'s best. Hammer throws last.', color: '#f47a4a' },
  ];
  steps.forEach((st, i) => {
    const sy = 88 + i * 112;
    ctx.beginPath();
    ctx.arc(rx + 18, sy + 20, 18, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha(st.color, 0.18);
    ctx.fill();
    ctx.strokeStyle = withAlpha(st.color, 0.9);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 18px ${FONT_UI}`;
    ctx.fillStyle = st.color;
    ctx.fillText(st.n, rx + 18, sy + 21);
    ctx.textAlign = 'left';
    ctx.font = `800 19px ${FONT_UI}`;
    ctx.fillStyle = '#f2fafd';
    ctx.fillText(st.title, rx + 52, sy + 12);
    ctx.font = `600 13px ${FONT_UI}`;
    ctx.fillStyle = 'rgba(196, 222, 238, 0.92)';
    wrapLines(ctx, st.body, RIGHT.w - 62 - 48).slice(0, 3).forEach((ln, k) => {
      ctx.fillText(ln, rx + 52, sy + 36 + k * 17);
    });
  });

  card(ctx, rx - 8, 566, RIGHT.w - 44, 122, 16);
  label(ctx, 'THE FORMAT', rx + 8, 590, PALETTE.muted, 9, '2.4px');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `600 13px ${FONT_UI}`;
  ctx.fillStyle = 'rgba(205, 228, 242, 0.94)';
  ctx.fillText('4 ends · 4 stones each · alternate delivery', rx + 8, 618);
  ctx.fillText('Hammer (last stone) goes to the club that conceded', rx + 8, 640);
  ctx.fillText('Tied after four ends? Extra ends until settled.', rx + 8, 662);
}

// ---------------------------------------------------------------------------------------------
// End overlay and full-time overlay

function drawMeasurements(ctx, result) {
  if (!result || !result.rows || result.rows.length === 0) return;
  const c = sheetToScreen(0, 0);
  const scoring = result.scoring || [];
  ctx.save();
  result.rows.forEach((row) => {
    const p = sheetToScreen(row.x, row.y);
    const rank = scoring.indexOf(row.id);
    const isScore = rank >= 0;
    const dx = p.x - c.x;
    const dy = p.y - c.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = isScore ? withAlpha(TEAMS[row.team].color, 0.95) : 'rgba(16, 52, 80, 0.55)';
    ctx.lineWidth = isScore ? 2.6 : 1.2;
    ctx.setLineDash(isScore ? [] : [3, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(c.x, c.y, isScore ? 2.6 : 1.6, 0, Math.PI * 2);
    ctx.fillStyle = isScore ? TEAMS[row.team].color : 'rgba(16, 52, 80, 0.6)';
    ctx.fill();

    if (isScore) {
      // The pill sits outside the house so it never covers a stone.
      const lx = c.x + ux * (len + 46);
      const ly = c.y + uy * (len + 46);
      const txt = `${rank + 1} · ${row.d.toFixed(2)} m`;
      ctx.font = `800 10.5px ${FONT_UI}`;
      const tw = ctx.measureText(txt).width + 18;
      ctx.fillStyle = 'rgba(6, 20, 32, 0.95)';
      roundRect(ctx, lx - tw / 2, ly - 11, tw, 22, 11);
      ctx.fill();
      ctx.strokeStyle = withAlpha(TEAMS[row.team].color, 0.95);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = TEAMS[row.team].colorPale;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, lx, ly + 0.5);
    }
  });
  ctx.restore();
}

function drawEndOverlay(ctx, state) {
  const { match } = state;
  const r = match.endResult;
  if (!r) return;
  drawMeasurements(ctx, r);

  const cx = SHEET.centerX;
  const x = 448;
  const y = 392;
  const w = 384;
  const h = 306;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = 'rgba(8, 22, 36, 0.94)';
  roundRect(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(160, 215, 240, 0.22)';
  ctx.lineWidth = 1;
  roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 20);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  label(ctx, `END ${r.endNo} COMPLETE`, cx, y + 30, 'rgba(232, 189, 110, 0.95)', 11.5, '3.4px');
  ctx.textAlign = 'center';

  if (r.blank) {
    ctx.font = `800 30px ${FONT_UI}`;
    ctx.fillStyle = '#f2fafd';
    ctx.fillText('BLANK END', cx, y + 78);
    ctx.font = `800 60px ${FONT_UI}`;
    ctx.fillStyle = 'rgba(160, 195, 215, 0.8)';
    ctx.fillText('0 – 0', cx, y + 148);
  } else {
    const team = TEAMS[r.team];
    ctx.font = `800 12px ${FONT_UI}`;
    ctx.fillStyle = 'rgba(196, 222, 238, 0.85)';
    setLS(ctx, '2.8px');
    ctx.fillText(`${team.name.toUpperCase()} SCORE`, cx, y + 60);
    setLS(ctx, '0px');
    ctx.font = `700 78px ${FONT_DISPLAY}`;
    ctx.fillStyle = team.color;
    ctx.fillText(String(r.points), cx, y + 116);
    ctx.font = `800 12px ${FONT_UI}`;
    ctx.fillStyle = 'rgba(196, 222, 238, 0.85)';
    setLS(ctx, '2.8px');
    ctx.fillText(r.points === 1 ? 'POINT' : 'POINTS', cx, y + 164);
    setLS(ctx, '0px');
    if (r.stolen) {
      // stolen badge
      ctx.font = `800 11px ${FONT_UI}`;
      const txt = 'STOLEN!';
      const tw = 74;
      ctx.fillStyle = 'rgba(242, 200, 121, 0.2)';
      roundRect(ctx, cx + 66, y + 48, tw, 22, 11);
      ctx.fill();
      ctx.strokeStyle = 'rgba(242, 200, 121, 0.9)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#ffd98a';
      ctx.fillText(txt, cx + 66 + tw / 2, y + 59.5);
    }
  }

  // score line
  ctx.font = `800 17px ${FONT_UI}`;
  ctx.fillStyle = '#eef7fc';
  let line;
  if (r.decided) {
    if (r.winner) line = `${TEAMS[r.winner].name} win ${match.totals[r.winner]} – ${match.totals[other(r.winner)]}`;
    else line = `All square at ${match.totals.aurora} – ${match.totals.ember}`;
  } else {
    const lead = Math.abs(match.totals.aurora - match.totals.ember);
    const ahead = match.totals.aurora > match.totals.ember ? 'Aurora Anchors' : match.totals.ember > match.totals.aurora ? 'Ember Foxes' : null;
    line = ahead && lead > 0 ? `${ahead} lead ${Math.max(match.totals.aurora, match.totals.ember)} – ${Math.min(match.totals.aurora, match.totals.ember)}` : `All square at ${match.totals.aurora} – ${match.totals.ember}`;
  }
  ctx.fillText(line, cx, y + 188);

  // The measure: scoring stones in order, then the other club's best.
  if (r.rows.length > 0) {
    const scoring = r.scoring || [];
    const ordered = scoring
      .map((id) => r.rows.find((row) => row.id === id))
      .filter(Boolean)
      .map((row) => `${TEAMS[row.team].short[0]}${row.number} ${row.d.toFixed(2)} m`);
    const opp = r.team === 'aurora' ? 'ember' : 'aurora';
    const oppBest = r.rows.find((row) => row.team === opp);
    let txt = ordered.join('  ·  ');
    if (oppBest) txt += `   |   best ${TEAMS[opp].short[0]}${oppBest.number} ${oppBest.d.toFixed(2)} m`;
    ctx.font = `700 11px ${FONT_UI}`;
    ctx.fillStyle = 'rgba(160, 196, 220, 0.92)';
    setLS(ctx, '0.6px');
    ctx.fillText(txt, cx, y + 209);
    setLS(ctx, '0px');
  }

  ctx.fillStyle = 'rgba(160, 200, 224, 0.22)';
  ctx.fillRect(x + 28, y + 224, w - 56, 1);

  ctx.font = `700 12px ${FONT_UI}`;
  ctx.fillStyle = 'rgba(196, 222, 238, 0.9)';
  setLS(ctx, '2px');
  if (r.decided) ctx.fillText('FULL TIME · THE SHIELD IS DECIDED', cx, y + 244);
  else ctx.fillText(`HAMMER TO ${TEAMS[r.hammerAfter].name.toUpperCase()} · END ${r.endNo + 1}`, cx, y + 244);
  setLS(ctx, '0px');

  const pulse = 0.55 + 0.45 * Math.sin((state.time ?? 0) * 3);
  ctx.font = `600 11.5px ${FONT_UI}`;
  ctx.fillStyle = `rgba(196, 222, 238, ${0.45 + pulse * 0.4})`;
  ctx.fillText('click or press ENTER to continue', cx, y + 280);
}

function drawGameOverOverlay(ctx, state) {
  const { match } = state;
  if (match.endResult) drawMeasurements(ctx, match.endResult);
  const cx = SHEET.centerX;
  const x = 448;
  const y = 356;
  const w = 384;
  const h = 336;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = 'rgba(8, 22, 36, 0.95)';
  roundRect(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(232, 189, 110, 0.4)';
  ctx.lineWidth = 1.2;
  roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 20);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  label(ctx, 'FULL TIME · CLUB FINAL', cx, y + 30, 'rgba(232, 189, 110, 0.95)', 11.5, '3.4px');
  ctx.textAlign = 'center';

  const winner = match.winner;
  if (winner) {
    const team = TEAMS[winner];
    ctx.font = `800 26px ${FONT_UI}`;
    ctx.fillStyle = team.color;
    ctx.fillText(team.name.toUpperCase(), cx, y + 70);
    ctx.font = `700 78px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#f6fcff';
    ctx.fillText(`${match.totals[winner]} – ${match.totals[other(winner)]}`, cx, y + 132);
    ctx.font = `700 12px ${FONT_UI}`;
    ctx.fillStyle = 'rgba(196, 222, 238, 0.9)';
    setLS(ctx, '2.4px');
    ctx.fillText('TAKE THE CLUB SHIELD', cx, y + 188);
    setLS(ctx, '0px');
  } else {
    ctx.font = `800 28px ${FONT_UI}`;
    ctx.fillStyle = '#f6fcff';
    ctx.fillText('SHARED ICE', cx, y + 82);
    ctx.font = `700 70px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#eef7fc';
    ctx.fillText(`${match.totals.aurora} – ${match.totals.ember}`, cx, y + 146);
  }

  // per-end line
  const parts = match.endScores.map((e, i) => `E${i + 1} ${e.aurora}–${e.ember}`);
  ctx.font = `600 12.5px ${FONT_UI}`;
  ctx.fillStyle = 'rgba(196, 222, 238, 0.82)';
  ctx.fillText(parts.slice(0, 4).join('   ·   '), cx, y + 218);
  if (parts.length > 4) ctx.fillText(parts.slice(4).join('   ·   '), cx, y + 238);

  ctx.fillStyle = 'rgba(160, 200, 224, 0.22)';
  ctx.fillRect(x + 28, y + 256, w - 56, 1);
  const pulse = 0.55 + 0.45 * Math.sin((state.time ?? 0) * 3);
  ctx.font = `700 12.5px ${FONT_UI}`;
  ctx.fillStyle = `rgba(214, 236, 248, ${0.55 + pulse * 0.4})`;
  ctx.fillText('PRESS ENTER FOR A REMATCH', cx, y + 286);
  ctx.font = `600 11px ${FONT_UI}`;
  ctx.fillStyle = 'rgba(160, 190, 208, 0.8)';
  ctx.fillText('fresh ice · new hammer · same club', cx, y + 308);
}

// ---------------------------------------------------------------------------------------------

export function drawHud(ctx, state, fonts) {
  if (fonts) {
    FONT_UI = fonts.FONT_UI || FONT_UI;
    FONT_DISPLAY = fonts.FONT_DISPLAY || FONT_DISPLAY;
  }
  if (state.screen === 'title') {
    drawTitle(ctx, state);
    return;
  }
  drawLeftPanel(ctx, state);
  drawRightPanel(ctx, state);
  if (state.phase === 'end') drawEndOverlay(ctx, state);
  if (state.phase === 'over') drawGameOverOverlay(ctx, state);
  void fmtMeters;
  void ordinal;
  void VIEW;
  void clamp;
  void SHEET;
}
