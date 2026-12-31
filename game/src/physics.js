// Stone physics: sliding friction, spin-driven curl, sweeping, and
// granite-on-granite collisions with spin transfer. Pure functions over plain
// stone objects, so the AI planner and the trajectory preview run the exact
// same simulation as the live game.

import { SHEET, PHYSICS } from './config.js?v=22';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0,
    spin: 0, angle: Math.random() * Math.PI * 2,
    active: true, delivered: false, touched: false,
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

export function speedOf(s) {
  return Math.hypot(s.vx, s.vy);
}

export function anyMoving(stones) {
  return stones.some((s) => s.active && speedOf(s) > 0);
}

// Advance every stone by dt seconds. `sweepingId` is the stone being swept
// (or null): sweeping lowers its friction and straightens its curl.
// Returns collision events [{a, b, impact}] for sound and effects.
export function stepPhysics(stones, dt, sweepingId = null, sweepIntensity = 1) {
  const events = [];
  const steps = Math.max(1, Math.round(dt / PHYSICS.substep));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    for (const s of stones) {
      if (!s.active) continue;
      const speed = speedOf(s);
      if (speed === 0) continue;
      const swept = s.id === sweepingId ? Math.max(0, Math.min(1, sweepIntensity)) : 0;
      // Curl: a turning stone curves toward its direction of rotation,
      // and curves hardest as it slows — the last metres bend the most.
      if (s.spin !== 0) {
        const bend = Math.min(1.7, Math.max(0.45, 2.4 / (speed + 0.7)));
        const a = s.spin * PHYSICS.curlAccel * bend * (1 - swept * (1 - PHYSICS.sweepCurlMul));
        s.vx += (-s.vy / speed) * a * h; // right of travel is (-vy, vx)
        s.vy += (s.vx / speed) * a * h;
      }
      // Friction: constant deceleration, cut by sweeping.
      const decel = PHYSICS.friction * (1 - swept * (1 - PHYSICS.sweepFrictionMul));
      const ns = speed - decel * h;
      if (ns <= PHYSICS.stopSpeed) {
        s.vx = 0; s.vy = 0;
      } else {
        s.vx *= ns / speed; s.vy *= ns / speed;
      }
      s.x += s.vx * h;
      s.y += s.vy * h;
      // Boards: a stone fully past the back line or touching a side board
      // is out of play at once — it never sails off the sheet.
      if (s.x - SHEET.stoneR > SHEET.backX || s.x + SHEET.stoneR < 0
        || Math.abs(s.y) >= SHEET.width / 2 - 0.15) {
        s.active = false;
        s.vx = 0; s.vy = 0;
        events.push({ a: s, b: null, impact: 0, board: true });
        continue;
      }
      s.angle += s.spin * h * 1.6;
      s.spin *= Math.exp(-PHYSICS.spinDecay * h);
    }
    collide(stones, events);
    for (const s of stones) {
      if (!s.active) continue;
      if (s.x - SHEET.stoneR > SHEET.backX || s.x + SHEET.stoneR < 0
        || Math.abs(s.y) >= SHEET.width / 2 - 0.15) {
        s.active = false;
        s.vx = 0; s.vy = 0;
        events.push({ a: s, b: null, impact: 0, board: true });
      }
    }
  }
  return events;
}

function collide(stones, events) {
  const minDist = SHEET.stoneR * 2;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.active) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.active) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= minDist * minDist || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d, ny = dy / d;
      // Separate the overlap so stones never interpenetrate.
      const push = (minDist - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      // Equal masses: exchange the normal velocity components, keeping a
      // little energy loss (restitution) so take-outs feel like granite.
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = (rel * (1 + PHYSICS.restitution)) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      for (const s of [a, b]) {
        const sp = speedOf(s);
        if (sp > 9.8) { s.vx *= 9.8 / sp; s.vy *= 9.8 / sp; }
      }
      // Tangential rub transfers spin: a glancing hit sets the struck
      // stone turning, and the shooter keeps a roll of its own.
      const tx = -ny, ty = nx;
      const tang = (a.vx - b.vx) * tx + (a.vy - b.vy) * ty;
      b.spin += tang * 0.22 + a.spin * 0.18;
      a.spin = a.spin * 0.72 - tang * 0.1;
      a.touched = b.touched = true;
      events.push({ a, b, impact: rel });
    }
  }
}

// Simulate a throw on a cloned sheet until everything rests. Used by the
// trajectory preview (no other stones) and the AI shot planner (full sheet).
export function simulateThrow(stones, thrown, { sweeping = false, maxSeconds = 16 } = {}) {
  const sim = cloneStones(stones);
  const shot = { ...thrown };
  sim.push(shot);
  const path = [{ x: shot.x, y: shot.y }];
  let t = 0;
  while (t < maxSeconds && anyMoving(sim)) {
    stepPhysics(sim, 1 / 120, sweeping ? shot.id : null);
    t += 1 / 120;
    if (path.length === 0 || Math.hypot(shot.x - path[path.length - 1].x, shot.y - path[path.length - 1].y) > 0.35) {
      path.push({ x: shot.x, y: shot.y });
    }
  }
  return { stones: sim, shot, path, seconds: t };
}
