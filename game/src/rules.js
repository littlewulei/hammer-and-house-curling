// Curling rules: what stays in play, the free-guard zone, end scoring and
// the hammer. Kept apart from physics so the AI can score hypothetical
// positions with the same code that scores real ends.

import { SHEET, MATCH } from './config.js';

export function distToTee(s) {
  return Math.hypot(s.x - SHEET.teeX, s.y - SHEET.teeY);
}

export function inHouse(s) {
  return distToTee(s) <= SHEET.houseR + SHEET.stoneR;
}

// In the free-guard zone: between hog line and tee line, outside the house.
export function isGuard(s) {
  return s.active && s.x > SHEET.hogX && s.x < SHEET.teeX && !inHouse(s)
    && Math.abs(s.y) < SHEET.width / 2;
}

// Remove stones that are out of play after everything comes to rest:
// fully past the back line, touching a side board, or (for the delivered
// stone) failing to cross the hog line without touching another stone.
// Returns the removed stones.
export function removeOutOfPlay(stones, deliveredId = null) {
  const removed = [];
  for (const s of stones) {
    if (!s.active) continue;
    const pastBack = s.x - SHEET.stoneR > SHEET.backX;
    const offSide = Math.abs(s.y) + SHEET.stoneR >= SHEET.width / 2;
    const shortOfHog = s.id === deliveredId && !s.touched
      && s.x + SHEET.stoneR <= SHEET.hogX;
    if (pastBack || offSide || shortOfHog) {
      s.active = false;
      removed.push(s);
    }
  }
  return removed;
}

// Score the house as it stands: the team with the stone closest to the tee
// scores one for each of its stones closer than the opponent's best.
// Returns { team, points, counting: [stoneIds], closest } — team -1 = blank.
export function scoreHouse(stones) {
  const inPlay = stones.filter((s) => s.active && inHouse(s))
    .sort((a, b) => distToTee(a) - distToTee(b));
  if (inPlay.length === 0) return { team: -1, points: 0, counting: [], closest: null };
  const winner = inPlay[0].team;
  const counting = [];
  for (const s of inPlay) {
    if (s.team !== winner) break;
    counting.push(s.id);
  }
  return { team: winner, points: counting.length, counting, closest: inPlay[0] };
}

// Positional value of a sheet for one team, for AI planning: counting stones
// dominate, then shot stone, guards and buried stones add smaller value.
export function evaluatePosition(stones, team) {
  const score = scoreHouse(stones);
  let value = 0;
  if (score.team === team) value += score.points * 10;
  else if (score.team !== -1) value -= score.points * 10;
  for (const s of stones) {
    if (!s.active) continue;
    const d = distToTee(s);
    const mine = s.team === team;
    if (inHouse(s)) {
      const closeness = Math.max(0, 4.2 - d);
      value += (mine ? 1 : -1) * closeness * 1.15;
      // A stone behind a friendly guard is hard to remove: worth extra.
      if (mine && stones.some((g) => g.team === team && isGuard(g)
        && Math.abs(g.y - s.y) < 1.1 && g.x < s.x)) value += 1.6;
    } else if (isGuard(s)) {
      // Centre guards protect the house; corner guards set up draws.
      value += (mine ? 1 : -1) * (Math.abs(s.y) < 1.4 ? 2.1 : 1.2);
    }
  }
  return value;
}

// Five-rock rule check: before the sixth stone of the end, the delivered
// team may not remove an opponent guard from the free-guard zone.
// `before` is a snapshot of {id, x, y, active}; returns true on a foul.
export function freeGuardFoul(before, stones, deliveredTeam, stonesThrownThisEnd) {
  if (stonesThrownThisEnd > MATCH.freeGuardStones) return false;
  for (const prev of before) {
    if (prev.team === deliveredTeam || !prev.active) continue;
    const wasGuard = prev.x > SHEET.hogX && prev.x < SHEET.teeX
      && Math.hypot(prev.x - SHEET.teeX, prev.y) > SHEET.houseR + SHEET.stoneR;
    if (!wasGuard) continue;
    const now = stones.find((s) => s.id === prev.id);
    if (!now || !now.active || now.x >= SHEET.teeX || Math.abs(now.y) >= SHEET.width / 2) {
      return true;
    }
  }
  return false;
}

// Who throws first next end: the team that scored gives up the hammer;
// a blank end keeps it where it is.
export function nextHammer(score, hammer) {
  if (score.team === -1) return hammer;
  return 1 - score.team;
}
