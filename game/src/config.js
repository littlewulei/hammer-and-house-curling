// Sheet geometry, physics constants and team colours for Hammer & House.
// World units are stylised metres: the sheet is compressed lengthwise so the
// whole rink, hack to back line, fits one desktop screen at a readable size.

export const SHEET = {
  length: 30,          // hack end (x=0) to far boards (x=30)
  width: 11,           // side boards at y = -5.5 and y = +5.5
  hackX: 2.0,          // where every stone is delivered from
  hogX: 18.0,          // far hog line: a stone must fully cross it to stay
  teeX: 24.5,          // centre of the house
  teeY: 0,
  backX: 28.3,         // back line: fully past it and the stone is out
  houseR: 3.8,         // 12-foot ring
  rings: [3.8, 2.55, 1.3, 0.45], // 12ft, 8ft, 4ft, button
  stoneR: 0.45,
};

export const PHYSICS = {
  friction: 0.52,        // sliding deceleration, units/s^2 (draw weight ~4.9 u/s)
  sweepFrictionMul: 0.84, // full-speed sweeping cuts friction to 84%: runs farther
  sweepCurlMul: 0.35,     // ...and holds its line, curling about a third as much
  curlAccel: 0.078,       // lateral acceleration from a full turn of spin
  spinDecay: 0.06,        // spin (rad/s of handle turn) bleeds off slowly
  restitution: 0.88,      // granite on granite, lively but not explosive
  stopSpeed: 0.045,       // below this a stone is at rest
  substep: 1 / 240,       // fixed physics step: collisions never tunnel
};

export const THROW = {
  minSpeed: 2.0,   // a soft guard
  maxSpeed: 9.8,   // a peel that clears the house
  maxAimDeg: 7,    // aim is clamped either side of the centre line
  spins: [-1, -0.55, 0, 0.55, 1], // in-turn / out-turn, gentle or full
};

// Weight zones shown on the power meter, as release speeds.
export const WEIGHT_ZONES = [
  { name: 'Guard', speed: 4.35 },
  { name: 'Draw', speed: 4.8 },
  { name: 'Hit', speed: 6.4 },
  { name: 'Takeout', speed: 8.0 },
  { name: 'Peel', speed: 9.6 },
];

export const TEAMS = [
  { id: 0, name: 'Ember', zh: '余烬队', color: '#e8452c', dark: '#9c2413', light: '#ff8a70' },
  { id: 1, name: 'Glacier', zh: '冰川队', color: '#2470c9', dark: '#123f74', light: '#7db4ec' },
];

export const MATCH = {
  stonesPerEnd: 8,     // per team, as in the real game
  freeGuardStones: 5,  // five-rock rule: guards are protected early in the end
  defaultEnds: 8,
};
