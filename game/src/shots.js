// Staged scenes for the entry screenshots (?shot=cover|aim|end|menu).
// Each builds a real mid-match position with the game's own stones, trails
// and scoreboard, frozen at the dramatic moment — the same code that draws
// live play draws these, nothing is composited.

import { SHEET } from './config.js?v=27';
import { makeStone } from './physics.js?v=27';
import { scoreHouse } from './rules.js?v=27';

function place(game, team, x, y, angle = 0.6) {
  const s = makeStone(team, x, y);
  s.angle = angle;
  s.delivered = true;
  game.stones.push(s);
  return s;
}

function brushTrailBehind(game, x0, y0, x1, y1) {
  const n = 26;
  for (let i = 0; i < n; i++) {
    const f = i / n;
    game.brushTrail.push({
      x: x0 + (x1 - x0) * f,
      y: y0 + (y1 - y0) * f + Math.sin(f * 9) * 0.16,
      w: 0.85, rot: Math.atan2(y1 - y0, x1 - x0), life: 0.35 + f * 0.65,
    });
  }
}

// A house full of stones from both teams, guards up, one stone on its way.
function crowdedHouse(game) {
  place(game, 0, SHEET.teeX - 0.55, 0.5, 0.4);    // Ember shot stone
  place(game, 1, SHEET.teeX + 1.15, -0.95, 2.2);  // Glacier counting
  place(game, 0, SHEET.teeX + 1.5, 1.15, 1.1);
  place(game, 1, SHEET.teeX - 1.7, -1.5, 2.9);
  place(game, 0, SHEET.teeX + 2.3, -1.7, 0.2);
  place(game, 1, SHEET.teeX - 2.6, 1.9, 1.8);
  place(game, 0, 20.7, 0.25, 2.6);                // centre guard
  place(game, 1, 21.4, -1.85, 0.9);               // corner guard
}

function scoreboard(game, end, hammer, ember, glacier) {
  game.end = end;
  game.totalEnds = 8;
  game.hammer = hammer;
  game.scores = [
    [...ember, ...Array(8 - ember.length).fill(null)],
    [...glacier, ...Array(8 - glacier.length).fill(null)],
  ];
  game.totals = [ember.reduce((a, b) => a + b, 0), glacier.reduce((a, b) => a + b, 0)];
}

export function stageShot(game, name, i18n) {
  game.mode = 'shot';
  game.stones = [];
  game.brushTrail = [];
  game.counting = [];
  game.delivered = null;
  game.banner = null;
  game.message = '';

  if (name === 'cover' || name === 'backdrop') {
    // End 5, Ember up 4–3, Glacier has the hammer and is sweeping a draw
    // in behind the centre guard. Everything the game is, in one frame.
    scoreboard(game, 5, 1, [2, 0, 2, 0], [0, 1, 0, 2]);
    crowdedHouse(game);
    game.thrown = [6, 5];
    game.turnTeam = 1;
    const sliding = place(game, 1, 22.15, 0.95, 1.2);
    sliding.vx = 3.1; sliding.vy = -0.22; sliding.spin = -1;
    game.delivered = sliding;
    game.sweeping = true;
    brushTrailBehind(game, 18.6, 1.55, 22.7, 0.9);
    game.banner = { text: i18n.t.sweeping, color: '#ffd23e' };
    game.message = i18n.t.aiPlays('Draw');
    game.spinIndex = 2;
  } else if (name === 'aim') {
    // Aiming the draw: trajectory dots bending with the curl, weight meter
    // in the draw zone, take-out on offer if you charge harder.
    scoreboard(game, 3, 0, [1, 0], [0, 2]);
    crowdedHouse(game);
    game.thrown = [4, 5];
    game.turnTeam = 0;
    game.mode = 'aim';
    game.aimAngle = -0.021;
    game.spinIndex = 4;
    game.message = `Ember — ${i18n.t.yourStone}`;
  } else if (name === 'end') {
    // End complete: counting stones ringed in gold, score on the board.
    scoreboard(game, 6, 0, [2, 0, 2, 0, 1, 2], [0, 1, 0, 2, 0, 0]);
    crowdedHouse(game);
    place(game, 0, SHEET.teeX - 0.1, -1.15, 1.4);
    place(game, 1, SHEET.teeX + 3.1, 0.6, 2.4);
    game.thrown = [8, 8];
    game.turnTeam = 0;
    const score = scoreHouse(game.stones);
    game.counting = score.counting;
    game.banner = { text: i18n.t.scores('Ember', 2), color: '#ff8a70' };
    game.message = i18n.t.scores('Ember', 2);
  } else if (name === 'menu') {
    scoreboard(game, 1, 1, [], []);
    crowdedHouse(game);
    game.thrown = [3, 3];
    game.turnTeam = 0;
    brushTrailBehind(game, 19.2, -1.2, 23.4, -0.7);
    game.mode = 'menu';
  }
}
