// The sheet as pure geometry: sheet metres to screen pixels and back, the rings, and what
// counts as being in the house.

import { SHEET } from './config.js';

export function sheetToScreen(x, y) {
  return {
    x: SHEET.centerX + x * SHEET.pxPerM,
    y: SHEET.topPx + (SHEET.viewTopY - y) * SHEET.pxPerM,
  };
}

export function screenToSheet(sx, sy) {
  return {
    x: (sx - SHEET.centerX) / SHEET.pxPerM,
    y: SHEET.viewTopY - (sy - SHEET.topPx) / SHEET.pxPerM,
  };
}

export function onIce(p) {
  return Math.abs(p.x) <= SHEET.halfWidth && p.y <= SHEET.viewTopY + 0.2 && p.y >= SHEET.viewBottomY;
}

/** How far a stone's centre is from the button. */
export function distanceToButton(x, y) {
  return Math.hypot(x, y);
}

/** A stone is in the house when its centre is inside the 12-foot ring (touching it counts). */
export function inHouse(x, y) {
  return distanceToButton(x, y) <= SHEET.ring12 + SHEET.stoneRadius;
}

export const RINGS = [
  { r: SHEET.ring12, fill: '#2a6fb0', stroke: '#1d5b96' },
  { r: SHEET.ring8, fill: '#f2f8fb', stroke: '#d5e3ec' },
  { r: SHEET.ring4, fill: '#d2513f', stroke: '#b5402f' },
  { r: SHEET.button, fill: '#f7fbfe', stroke: '#dfe9f0' },
];
