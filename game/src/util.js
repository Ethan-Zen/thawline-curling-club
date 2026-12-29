import { ZONES } from './config.js';

// Small helpers shared by every module: numbers, angles, colours.

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smooth(t) {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function rad(deg) {
  return (deg * Math.PI) / 180;
}

export function deg(r) {
  return (r * 180) / Math.PI;
}

export function powerToSpeed(power) {
  return 2.85 + 2.55 * clamp(power, 0, 1);
}

export function speedToPower(speed) {
  return clamp((speed - 2.85) / 2.55, 0, 1);
}

export function zoneFor(power) {
  const p = clamp(power, 0, 1);
  for (const z of ZONES) {
    if (p >= z.from && p < z.to) return z;
  }
  return ZONES[ZONES.length - 1];
}

export function withAlpha(hex, alpha) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function fmtMeters(m) {
  if (!Number.isFinite(m)) return '—';
  return `${m.toFixed(2)} m`;
}

export function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}
