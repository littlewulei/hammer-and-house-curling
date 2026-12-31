// AI skip: plans a shot the way a human skip calls one — it names candidate
// shots (draw, guard, freeze, take-out, peel), simulates each on a cloned
// sheet with the real physics, and plays the one leaving the best position.
// Difficulty is execution error and how greedily it picks from the list.

import { SHEET, THROW } from './config.js?v=21';
import { makeStone, simulateThrow } from './physics.js?v=21';
import { evaluatePosition, removeOutOfPlay, scoreHouse, distToTee } from './rules.js?v=21';

export const DIFFICULTY = {
  club: { label: 'Club', angleErr: 0.010, speedErr: 0.16, pickTop: 5, sweeps: false },
  pro: { label: 'Pro', angleErr: 0.005, speedErr: 0.08, pickTop: 3, sweeps: true },
  champion: { label: 'Champion', angleErr: 0.0022, speedErr: 0.035, pickTop: 1, sweeps: true },
};

function gauss() {
  return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
}

// Release parameters that send a stone to rest near (tx, ty): pick spin so
// the curl works toward the target, aim off by the expected curl, and set
// speed from the friction equation.
function drawTo(tx, ty) {
  const dist = Math.hypot(tx - SHEET.hackX, ty);
  const spin = ty > 0.15 ? 1 : ty < -0.15 ? -1 : (Math.random() < 0.5 ? 1 : -1);
  const curl = 0.9 * spin;
  const aimY = ty - curl;
  return {
    angle: Math.atan2(aimY, tx - SHEET.hackX),
    speed: Math.sqrt(2 * 0.52 * dist) * 1.005,
    spin,
  };
}

// A hit on a target stone: aim at its centre, offset for curl, with weight
// chosen by how far the target must travel.
function hitOn(target, speed) {
  const spin = target.y > 0 ? -1 : 1; // curl into the stone, not away
  const aimY = target.y - 0.55 * spin * (speed > 7 ? 0.6 : 1);
  return { angle: Math.atan2(aimY, target.x - SHEET.hackX), speed, spin };
}

function candidates(stones, team, stonesLeft, hammer) {
  const list = [];
  const opp = stones.filter((s) => s.active && s.team !== team);
  const mine = stones.filter((s) => s.active && s.team === team);
  const score = scoreHouse(stones);
  const lastStone = stonesLeft === 1;

  // Draws: to the button, behind cover, and to the wings of the house.
  const drawSpots = [
    [SHEET.teeX, 0], [SHEET.teeX - 0.9, 0.7], [SHEET.teeX - 0.9, -0.7],
    [SHEET.teeX + 1.1, 0.9], [SHEET.teeX + 1.1, -0.9],
    [SHEET.teeX - 1.8, 1.6], [SHEET.teeX - 1.8, -1.6],
  ];
  for (const g of mine.filter((s) => s.x < SHEET.teeX - 1)) {
    drawSpots.push([g.x + 2.2, g.y]); // bury one behind our own guard
  }
  for (const [x, y] of drawSpots) list.push({ kind: 'Draw', ...drawTo(x, y) });

  // Guards: centre guard to protect, corner guards to build behind.
  if (!lastStone) {
    for (const [x, y] of [[20.6, 0], [20.9, 1.7], [20.9, -1.7], [21.6, 0.4], [21.6, -0.4]]) {
      list.push({ kind: 'Guard', ...drawTo(x, y) });
    }
  }

  // Hits on every opponent stone that matters, at three weights.
  for (const t of opp) {
    if (distToTee(t) > SHEET.houseR + 2.2 && t.x < SHEET.hogX + 1) continue;
    list.push({ kind: 'Takeout', ...hitOn(t, 7.6) });
    list.push({ kind: 'Hit and roll', ...hitOn(t, 6.2) });
    if (t.x < SHEET.teeX) list.push({ kind: 'Peel', ...hitOn(t, 9.2) });
    // Freeze: draw weight onto the front of their stone.
    list.push({ kind: 'Freeze', ...drawTo(t.x - SHEET.stoneR * 2 + 0.1, t.y) });
  }

  // With hammer and last stone, a draw for the win is always on the list;
  // without hammer, clearing the house to blank is a real option.
  if (lastStone && !hammer && score.team !== team) {
    for (const t of opp.filter((s) => distToTee(s) <= SHEET.houseR + SHEET.stoneR)) {
      list.push({ kind: 'Blank the end', ...hitOn(t, 9.4) });
    }
  }
  return list;
}

// Plan one shot. Returns { angle, speed, spin, kind } with execution error
// applied for the difficulty level.
export function planShot(stones, team, { stonesLeft, hammer, level }) {
  const diff = DIFFICULTY[level] ?? DIFFICULTY.pro;
  const before = evaluatePosition(stones, team);
  const scored = [];
  for (const cand of candidates(stones, team, stonesLeft, hammer)) {
    const shot = makeStone(team, SHEET.hackX, 0);
    shot.vx = Math.cos(cand.angle) * cand.speed;
    shot.vy = Math.sin(cand.angle) * cand.speed;
    shot.spin = cand.spin;
    shot.delivered = true;
    const { stones: after } = simulateThrow(stones, shot, { sweeping: diff.sweeps });
    removeOutOfPlay(after, shot.id);
    let value = evaluatePosition(after, team) - before;
    // Late in the end with hammer, points now beat position later.
    if (stonesLeft <= 2 && hammer) {
      const sc = scoreHouse(after);
      if (sc.team === team) value += sc.points * 2.5;
    }
    scored.push({ ...cand, value });
  }
  scored.sort((a, b) => b.value - a.value);
  const pool = scored.slice(0, Math.min(diff.pickTop, scored.length));
  const pick = pool[Math.floor(Math.random() * pool.length)];
  return {
    kind: pick.kind,
    angle: pick.angle + gauss() * diff.angleErr,
    speed: Math.min(THROW.maxSpeed, Math.max(THROW.minSpeed, pick.speed + gauss() * diff.speedErr)),
    spin: pick.spin,
  };
}

// Should the AI sweep its own stone right now? Sweep a draw that is dying
// short of the house; never sweep a take-out (it only straightens it off).
export function aiShouldSweep(shot, kind) {
  if (!shot || shot.vx <= 0) return false;
  const speed = Math.hypot(shot.vx, shot.vy);
  if (kind === 'Draw' || kind === 'Guard' || kind === 'Freeze') {
    const restX = shot.x + (speed * speed) / (2 * 0.52);
    return restX < SHEET.teeX - 0.4 && shot.x > SHEET.hogX - 6;
  }
  return false;
}
