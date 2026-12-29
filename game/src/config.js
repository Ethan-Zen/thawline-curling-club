// All the numbers a club match runs on: the sheet's real dimensions in metres, the stone and
// the weight scale, the two clubs' colours, and the shapes of the interface.

export const VIEW = { width: 1280, height: 720 };

// The sheet is drawn top-down with the house at the top of the frame. Y runs up the ice:
// tee line at 0, back line at +1.83 m, hog line at -6.40 m, release point at -7.0 m.
export const SHEET = {
  halfWidth: 2.375,
  backLineY: 1.83,
  hogLineY: -6.40,
  releaseY: -7.0,
  ring12: 1.83,
  ring8: 1.22,
  ring4: 0.61,
  button: 0.15,
  stoneRadius: 0.16,
  viewTopY: 2.30,
  viewBottomY: -7.45,
  centerX: 640,
  topPx: 10,
  pxPerM: 72,
  iceLeft: 432,
  iceRight: 848,
};

export const PHYS = {
  friction: 0.90,
  frictionSwept: 0.70,
  curl: 0.115,
  curlSwept: 0.05,
  curlMinSpeed: 0.25,
  restitution: 0.9,
  stopSpeed: 0.035,
  speedAtZero: 2.85,
  speedRange: 2.55,
  sweepDrain: 13,
  sweepRecover: 10,
  sweepMin: 0.35,
  maxAimDeg: 26,
  dragPxForFull: 170,
};

// Weight zones along the power gauge: where a stone released at that setting tends to finish.
export const ZONES = [
  { name: 'GUARD', from: 0.0, to: 0.18, color: '#3f8f9c', blurb: 'stops before the house, a shield in front of the button' },
  { name: 'DRAW', from: 0.18, to: 0.39, color: '#3aa0e0', blurb: 'settles on the rings, from the button to the back four-foot' },
  { name: 'NORMAL', from: 0.39, to: 0.56, color: '#e0a23a', blurb: 'carries through the house, a hit and roll or a chip' },
  { name: 'TAKEOUT', from: 0.56, to: 1.0, color: '#e0574a', blurb: 'enough steam to remove any stone on the sheet' },
];

export const TEAMS = {
  aurora: {
    id: 'aurora',
    name: 'Aurora Anchors',
    short: 'AURORA',
    club: 'Aurora Harbour CC',
    skip: 'Nell Vasko',
    lead: 'Pim Okafor',
    color: '#35b4ea',
    colorDeep: '#1b75ad',
    colorPale: '#bfeaff',
    ink: '#062233',
    motto: 'Low tide, long draws.',
  },
  ember: {
    id: 'ember',
    name: 'Ember Foxes',
    short: 'EMBER',
    club: 'Ember Ridge CC',
    skip: 'Rook Halden',
    lead: 'Saeed Marchetti',
    color: '#f47a4a',
    colorDeep: '#b34e2b',
    colorPale: '#ffd9c4',
    ink: '#31140a',
    motto: 'Never leave the button open.',
  },
};

export const PALETTE = {
  night: '#07131f',
  arenaTop: '#16344b',
  arenaBottom: '#0a1c2b',
  iceTop: '#d7e9f2',
  iceMid: '#c3dce9',
  iceBottom: '#b2cfdf',
  apron: '#9dbccd',
  panel: 'rgba(9, 23, 36, 0.88)',
  panelLine: 'rgba(160, 215, 240, 0.18)',
  ink: '#eef7fc',
  muted: '#8fb0c4',
  gold: '#f2c879',
  goldDeep: '#a8772c',
  red: '#d0503f',
  blue: '#2b6ea6',
  line: '#8aa9ba',
};

export const RULES = {
  stonesPerTeam: 4,
  ends: 4,
  maxExtraEnds: 4,
};

export const TITLE = 'THAWLINE';
export const SUBTITLE = 'CURLING CLUB';
