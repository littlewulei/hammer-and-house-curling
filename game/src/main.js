// Hammer & House — game flow: menu, aiming, charging weight, delivery,
// sweeping, AI turns, end scoring with the hammer, extra ends.
// Physics lives in physics.js, rules in rules.js, the AI skip in ai.js and
// all drawing in render.js; this file is the match conductor.

import { SHEET, TEAMS, THROW, MATCH, WEIGHT_ZONES } from './config.js?v=27';
import { makeStone, stepPhysics, simulateThrow, anyMoving, speedOf, cloneStones } from './physics.js?v=27';
import { removeOutOfPlay, scoreHouse, freeGuardFoul, nextHammer } from './rules.js?v=27';
import { planShot, aiShouldSweep } from './ai.js?v=27';
import { drawScene, toWorld, VIEW } from './render.js?v=27';
import { Input } from './input.js?v=27';
import { RinkAudio } from './audio.js?v=27';
import { I18n } from './i18n.js';
import { stageShot } from './shots.js?v=27';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');
const i18n = new I18n();
const audio = new RinkAudio();

const game = {
  mode: 'menu',
  vsAi: true,
  level: 'pro',
  totalEnds: MATCH.defaultEnds,
  end: 1,
  hammer: 1,
  scores: [[], []],
  totals: [0, 0],
  stones: [],
  thrown: [0, 0],
  turnTeam: 0,
  delivered: null,
  shotKind: '',
  snapshotBefore: null,
  aimAngle: 0,
  spinIndex: 2,
  power: 0,
  chargeStartX: 0,
  chargeStartY: 0,
  pullX: 0,
  pullY: 0,
  chargeDir: 1,
  chargeSource: null,
  sweeping: false,
  stamina: 1,
  brushTrail: [],
  banner: null,
  message: '',
  messageUntil: 0,
  started: false,
  modeBeforeMenu: 'aim',
  counting: [],
  liveStones: null,
  aiTimer: 0,
  bannerUntil: 0,
};

const spin = () => THROW.spins[game.spinIndex];
const stonesLeft = (team) => MATCH.stonesPerEnd - game.thrown[team];
const isAiTurn = () => game.vsAi && game.turnTeam === 1;
const teamName = (team) => TEAMS[team].name;

function setBanner(text, color, ms = 2200) {
  game.banner = { text, color };
  game.bannerUntil = performance.now() + ms;
}

function startMatch() {
  game.started = true;
  game.spinIndex = 2;
  game.end = 1;
  game.hammer = 1; // Glacier (the AI in solo play) starts with last stone
  game.scores = [Array(game.totalEnds).fill(null), Array(game.totalEnds).fill(null)];
  game.totals = [0, 0];
  startEnd();
  hideMenu();
}

function startEnd() {
  game.stones = [];
  game.thrown = [0, 0];
  game.counting = [];
  game.brushTrail = [];
  game.turnTeam = 1 - game.hammer;
  game.message = '';
  beginTurn();
}

function beginTurn() {
  game.power = 0;
  game.stamina = 1;
  game.sweeping = false;
  const keepResult = performance.now() < game.messageUntil;
  if (isAiTurn()) {
    game.mode = 'aiwait';
    game.aiTimer = performance.now() + 850;
    if (!keepResult) game.message = i18n.t.aiStone;
  } else {
    game.mode = 'aim';
    game.spinIndex = 2; // every player stone starts with no turn
    if (!keepResult) {
      game.message = stonesLeft(game.turnTeam) === 1 && game.thrown[1 - game.turnTeam] === 8
        ? i18n.t.lastStone : `${teamName(game.turnTeam)} — ${i18n.t.yourStone}`;
    }
  }
}

function deliver(angle, speed, spinValue, kind) {
  game.snapshotBefore = cloneStones(game.stones);
  const stone = makeStone(game.turnTeam, SHEET.hackX, 0);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spinValue;
  stone.delivered = true;
  game.stones.push(stone);
  game.delivered = stone;
  game.shotKind = kind;
  game.thrown[game.turnTeam]++;
  game.mode = 'sliding';
  game.rage = 0;
  game.sweepStage = 0;
  game.sweeping = false;
  game.message = isAiTurn() ? i18n.t.aiPlays(kind) : i18n.t.youPlay(kind);
  audio.ensure();
}

// Power 0..1 to release speed, with a finer touch at draw weight.
function powerSpeed() {
  return THROW.minSpeed + Math.pow(game.power, 1.35) * (THROW.maxSpeed - THROW.minSpeed);
}

function weightName(speed) {
  let best = WEIGHT_ZONES[0];
  for (const z of WEIGHT_ZONES) if (Math.abs(z.speed - speed) < Math.abs(best.speed - speed)) best = z;
  return best.name;
}

function settleShot() {
  game.rage = 0;
  game.sweepIntensity = 0;
  audio.setIntensity(0);
  audio.setSlide(0);
  audio.setSweep(false);
  game.sweeping = false;
  const deliveredId = game.delivered?.id;
  const thrownThisEnd = game.thrown[0] + game.thrown[1];
  // Five-rock rule: removing a protected guard restores the sheet and the
  // delivered stone is taken out of play.
  if (freeGuardFoul(game.snapshotBefore, game.stones, game.turnTeam, thrownThisEnd)) {
    game.stones = game.snapshotBefore;
    setBanner(i18n.t.foul, '#ff8a70', 2800);
    game.message = i18n.t.foul;
  } else {
    const removed = removeOutOfPlay(game.stones, deliveredId);
    const mine = game.stones.find((s) => s.id === deliveredId);
    if (mine && !mine.active) {
      game.message = mine.x < SHEET.hogX ? i18n.t.hogged
        : mine.x > SHEET.backX ? i18n.t.throughBack
        : i18n.t.outSide;
      game.messageUntil = performance.now() + 3500;
      setBanner(game.message, '#ff8a70', 2200);
    }
  }
  game.delivered = null;
  if (game.thrown[0] + game.thrown[1] >= MATCH.stonesPerEnd * 2) {
    finishEnd();
  } else {
    game.turnTeam = 1 - game.turnTeam;
    beginTurn();
  }
}

function finishEnd() {
  const score = scoreHouse(game.stones);
  game.scores[0][game.end - 1] = score.team === 0 ? score.points : 0;
  game.scores[1][game.end - 1] = score.team === 1 ? score.points : 0;
  game.totals = [0, 1].map((ti) => game.scores[ti].reduce((a, v) => a + (v ?? 0), 0));
  game.counting = score.counting;
  game.hammer = nextHammer(score, game.hammer);
  if (score.team === -1) {
    setBanner(i18n.t.blank, '#cfe6fb', 3000);
    game.message = i18n.t.blank;
  } else {
    setBanner(i18n.t.scores(teamName(score.team), score.points), TEAMS[score.team].light, 3200);
    game.message = i18n.t.scores(teamName(score.team), score.points);
    audio.chime(!game.vsAi || score.team === 0);
  }
  game.mode = 'enddone';
  showEndButton();
}

function nextEnd() {
  hideEndButton();
  if (game.end >= game.totalEnds) {
    if (game.totals[0] === game.totals[1]) {
      game.totalEnds++;
      game.scores[0].push(null);
      game.scores[1].push(null);
      setBanner(i18n.t.tied, '#ffd23e', 3000);
      game.end++;
      startEnd();
      return;
    }
    const winner = game.totals[0] > game.totals[1] ? 0 : 1;
    setBanner(i18n.t.wins(teamName(winner)), TEAMS[winner].light, 6000);
    game.message = i18n.t.wins(teamName(winner));
    game.mode = 'matchdone';
    showEndButton(i18n.t.playAgain);
    return;
  }
  game.end++;
  startEnd();
}

function aiDeliver() {
  const plan = planShot(game.stones, 1, {
    stonesLeft: stonesLeft(1),
    hammer: game.hammer === 1,
    level: game.level,
  });
  game.spinIndex = THROW.spins.indexOf(plan.spin) >= 0 ? THROW.spins.indexOf(plan.spin) : 2;
  deliver(plan.angle, plan.speed, plan.spin, plan.kind);
}

// ---- per-frame update ----------------------------------------------------

let lastTime = performance.now();
let frameAcc = 0;

function update(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (game.banner && now > game.bannerUntil && game.mode !== 'shot') game.banner = null;

  if (game.mode === 'charging' && game.chargeSource === 'space') {
    // Space charges ping-pong, slowly: overshoot and it comes back down.
    game.power += game.chargeDir * dt / 2.8;
    if (game.power >= 1) { game.power = 1; game.chargeDir = -1; }
    if (game.power <= 0) { game.power = 0; game.chargeDir = 1; }
  }
  if (game.mode === 'aiwait' && now >= game.aiTimer) aiDeliver();

  if (game.mode === 'sliding') {
    const stone = game.delivered;
    // Tap to sweep, like building a rage meter: every tap adds heat,
    // heat decays on its own, tap faster to sweep harder.
    if (isAiTurn() && aiShouldSweep(stone, game.shotKind)) {
      game.rage = Math.min(0.62, (game.rage ?? 0) + dt * 0.9);
    }
    game.rage = Math.max(0, (game.rage ?? 0) - dt * 0.38);
    const wantSweep = stone && speedOf(stone) > 0.4 && game.rage > 0.04
      && (!isAiTurn() || aiShouldSweep(stone, game.shotKind));
    game.sweeping = Boolean(wantSweep && game.stamina > 0);
    game.sweepIntensity = game.sweeping ? Math.min(1, game.rage) : 0;
    // Brush animation phase advances at the same cadence as the rubbing,
    // so what you see is exactly how hard you are sweeping.
    game.scrubPhase = (game.scrubPhase ?? 0) + dt * (3 + game.sweepIntensity * 13);
    audio.setIntensity(game.sweepIntensity);
    const stage = game.sweepIntensity > 0.82 ? 3 : game.sweepIntensity > 0.55 ? 2 : game.sweepIntensity > 0.3 ? 1 : 0;
    if (stage > (game.sweepStage ?? 0)) {
      game.sweepStage = stage;
      if (stage === 2) { game.message = 'Sweep! Sweep!'; game.messageUntil = performance.now() + 1200; }
      if (stage === 3) {
        game.message = 'HARD! 🔥 Sweep it home!';
        game.messageUntil = performance.now() + 1600;
        audio.cheer();
      }
    }
    if (stage === 0) game.sweepStage = 0;
    game.stamina = Math.max(0, Math.min(1,
      game.stamina + (game.sweeping ? -dt * 0.22 * game.sweepIntensity : dt * 0.1)));
    if (game.sweeping && stone && now - (game.lastTrailAt ?? 0) > 70) {
      game.lastTrailAt = now;
      spawnBrushTrail(stone);
    }
    const events = stepPhysics(game.stones, dt, game.sweeping ? stone.id : null, game.sweepIntensity ?? 0);
    for (const e of events) if (e.impact > 0.35) audio.clack(e.impact);
    const fastest = Math.max(0, ...game.stones.filter((s) => s.active).map(speedOf));
    audio.setSlide(fastest);
    audio.setSweep(game.sweeping);
    if (!anyMoving(game.stones)) settleShot();
  }

  for (const seg of game.brushTrail) seg.life -= dt * 0.55;
  game.brushTrail = game.brushTrail.filter((s) => s.life > 0);
}

function spawnBrushTrail(stone) {
  const speed = speedOf(stone);
  if (speed === 0) return;
  const ux = stone.vx / speed, uy = stone.vy / speed;
  game.brushTrail.push({
    x: stone.x + ux * 0.8, y: stone.y + uy * 0.8,
    w: 0.85, rot: Math.atan2(uy, ux), life: 1,
  });
  if (game.brushTrail.length > 90) game.brushTrail.shift();
}

function aimPreview() {
  if (game.mode !== 'aim' && game.mode !== 'charging') return null;
  const speed = game.mode === 'charging' ? powerSpeed() : 4.8;
  const dummy = makeStone(game.turnTeam, SHEET.hackX, 0);
  dummy.vx = Math.cos(game.aimAngle) * speed;
  dummy.vy = Math.sin(game.aimAngle) * speed;
  dummy.spin = spin();
  const { path, shot } = simulateThrow(game.stones, dummy);
  return { path, stop: shot };
}

function frame(now) {
  update(now);
  const rageWrap = document.getElementById('rage-wrap');
  if (rageWrap) {
    const show = game.mode === 'sliding';
    rageWrap.style.display = show ? 'flex' : 'none';
    if (show) document.getElementById('rage-fill').style.height = `${Math.min(100, (game.rage ?? 0) * 100)}%`;
  }
  const sweepingStone = game.sweeping && game.delivered && speedOf(game.delivered) > 0
    ? game.delivered : (game.mode === 'shot' ? game.delivered : null);
  drawScene(ctx, {
    t: i18n.t,
    lang: i18n.lang,
    stones: game.stones,
    aim: aimPreview(),
    aimStone: game.mode === 'aim' || game.mode === 'charging'
      ? { id: -1, team: game.turnTeam, x: SHEET.hackX, y: 0, angle: spin() > 0 ? 0.5 : spin() < 0 ? -0.5 : 0 }
      : null,
    brushTrail: game.brushTrail,
    sweepingStone,
    sweepIntensity: game.sweepIntensity ?? 0,
    scrubPhase: game.scrubPhase ?? 0,
    rage: game.mode === 'sliding' ? Math.min(1, game.rage ?? 0) : null,
    counting: game.counting,
    highlightId: game.delivered?.id ?? null,
    end: game.end,
    totalEnds: game.totalEnds,
    hammer: game.hammer,
    scores: game.scores,
    totals: game.totals,
    stonesLeft: [stonesLeft(0), stonesLeft(1)],
    turnTeam: game.turnTeam,
    pull: game.mode === 'charging' && game.chargeSource === 'pointer'
      ? { x: game.pullX, y: game.pullY, power: game.power, label: weightName(powerSpeed()) }
      : null,
    power: game.mode === 'charging' ? game.power
      : game.mode === 'aim' ? Math.pow((4.8 - THROW.minSpeed) / (THROW.maxSpeed - THROW.minSpeed), 1 / 1.35) : 0,
    spin: spin(),
    message: game.message,
    hint: game.mode === 'aim' ? i18n.t.aimHint : game.mode === 'sliding' && !isAiTurn() ? i18n.t.sweepHint : '',
    banner: game.banner,
  });
  requestAnimationFrame(frame);
}

// ---- input wiring --------------------------------------------------------

const input = new Input(canvas, {
  onAim(px, py) {
    if (game.mode === 'charging' && game.chargeSource === 'pointer') {
      // Slingshot, like Angry Birds: drag back away from the house.
      // Drag distance is the weight; drag direction sets the aim —
      // pull down-left to aim up-right and vice versa. Ease the drag
      // back toward the start point to take weight off again.
      const dx = px - game.chargeStartX;
      const dy = py - game.chargeStartY;
      game.pullX = dx;
      game.pullY = dy;
      if (dx >= -10) {
        // Dragging forward (toward the house) never charges or launches.
        game.power = 0;
        return;
      }
      game.power = Math.max(0, Math.min(1, (-dx + Math.abs(dy) * 0.35) / 280));
      const max = (THROW.maxAimDeg * Math.PI) / 180;
      const angle = Math.atan2(-dy, -dx) * 0.55;
      game.aimAngle = Math.max(-max, Math.min(max, angle));
      return;
    }
    if (game.mode !== 'aim') return;
    const [wx, wy] = toWorld(px, py);
    const angle = Math.atan2(wy, Math.max(4, wx - SHEET.hackX));
    const max = (THROW.maxAimDeg * Math.PI) / 180;
    game.aimAngle = Math.max(-max, Math.min(max, angle));
  },
  onPress(px, py, source) {
    audio.ensure();
    if (game.mode === 'sliding' && !isAiTurn()) {
      game.rage = Math.min(1.15, (game.rage ?? 0) + 0.24);
      return;
    }
    if (game.mode === 'aim' && !isAiTurn()) {
      game.mode = 'charging';
      game.power = 0;
      game.chargeStartX = px;
      game.chargeStartY = py;
      game.pullX = 0;
      game.pullY = 0;
      game.chargeDir = 1;
      game.chargeSource = source;
    }
  },
  onRelease(px, py, source) {
    if (game.mode !== 'charging' || source !== game.chargeSource) return;
    if (game.power < 0.04) {
      // Barely pulled: cancel back to aiming instead of dribbling it out.
      game.mode = 'aim';
      game.power = 0;
      return;
    }
    const speed = powerSpeed();
    deliver(game.aimAngle, speed, spin(), weightName(speed));
  },
  onKey(key) {
    if (key === 'q') game.spinIndex = Math.max(0, game.spinIndex - 1);
    if (key === 'e') game.spinIndex = Math.min(THROW.spins.length - 1, game.spinIndex + 1);
    if (key === 'arrowleft') game.aimAngle -= 0.0016;
    if (key === 'arrowright') game.aimAngle += 0.0016;
    if (key === 'm') audio.toggleMute();
    if (key === 'escape') { if (game.mode === 'paused') resumeGame(); else pauseGame(); }
  },
});

// ---- DOM: menu, buttons --------------------------------------------------

const $ = (id) => document.getElementById(id);

function refreshLabels() {
  const t = i18n.t;
  $('menu-title').textContent = t.title;
  $('menu-subtitle').textContent = t.subtitle;
  $('howto').textContent = t.howTo;
  $('start-btn').textContent = t.start;
  $('mode-ai').textContent = t.vsAi;
  $('mode-2p').textContent = t.twoPlayer;
  $('level-label').textContent = t.difficulty;
  $('ends-label').textContent = t.ends;
  for (const lv of ['club', 'pro', 'champion']) $(`level-${lv}`).textContent = t[lv];
  $('spin-label').textContent = t.turn;
}

function showMenu() {
  game.mode = 'menu';
  audio.suspend();
  game.started = false;
  $('pause').style.display = 'none';
  $('start-btn').textContent = i18n.t.start;
  $('menu').style.display = 'flex';
  document.querySelector('.corner-btns').style.visibility = 'hidden';
  document.querySelector('.spin-btns').style.visibility = 'hidden';
  hideEndButton();
}
function hideMenu() {
  $('menu').style.display = 'none';
  document.querySelector('.corner-btns').style.visibility = 'visible';
  document.querySelector('.spin-btns').style.visibility = 'visible';
}
function pauseGame() {
  if (!game.started || game.mode === 'menu' || game.mode === 'paused') return;
  game.modeBeforeMenu = game.mode;
  game.mode = 'paused';
  audio.suspend();
  $('pause').style.display = 'flex';
  document.querySelector('.corner-btns').style.visibility = 'hidden';
  document.querySelector('.spin-btns').style.visibility = 'hidden';
}

function resumeGame() {
  if (game.mode !== 'paused') return;
  audio.resume();
  $('pause').style.display = 'none';
  document.querySelector('.corner-btns').style.visibility = 'visible';
  document.querySelector('.spin-btns').style.visibility = 'visible';
  game.mode = game.modeBeforeMenu;
  if (game.mode === 'aiwait') game.aiTimer = performance.now() + 850;
}

function showEndButton(label) {
  const btn = $('end-btn');
  btn.textContent = label ?? i18n.t.nextEnd;
  btn.style.display = 'block';
}
function hideEndButton() {
  $('end-btn').style.display = 'none';
}

function wireMenu() {
  const pick = (ids, attr, apply) => {
    for (const id of ids) {
      $(id).addEventListener('click', () => {
        ids.forEach((i) => $(i).classList.toggle('picked', i === id));
        apply($(id).dataset[attr]);
      });
    }
  };
  pick(['mode-ai', 'mode-2p'], 'mode', (v) => { game.vsAi = v === 'ai'; });
  pick(['level-club', 'level-pro', 'level-champion'], 'level', (v) => { game.level = v; });
  pick(['ends-2', 'ends-4', 'ends-8'], 'ends', (v) => { game.totalEnds = Number(v); });
  $('start-btn').addEventListener('click', () => { audio.ensure(); startMatch(); });
  $('resume-btn').addEventListener('click', resumeGame);
  $('pause-restart-btn').addEventListener('click', () => { $('pause').style.display = 'none'; startMatch(); });
  $('quit-btn').addEventListener('click', showMenu);
  $('end-btn').addEventListener('click', () => {
    if (game.mode === 'matchdone') { hideEndButton(); showMenu(); }
    else nextEnd();
  });
  $('mute-btn').addEventListener('click', () => {
    const muted = audio.toggleMute();
    $('mute-btn').textContent = muted ? '✕♪' : '♪';
  });
  $('menu-btn').addEventListener('click', pauseGame);
  $('spin-left').addEventListener('click', () => {
    game.spinIndex = Math.max(0, game.spinIndex - 1);
  });
  $('spin-right').addEventListener('click', () => {
    game.spinIndex = Math.min(THROW.spins.length - 1, game.spinIndex + 1);
  });
}

// ---- boot ----------------------------------------------------------------

wireMenu();
refreshLabels();
const params = new URLSearchParams(location.search);
if (params.has('shot')) {
  // Staged scenes for the entry screenshots: real game state, frozen action.
  stageShot(game, params.get('shot'), i18n);
  if (params.get('shot') !== 'menu') hideMenu();
  refreshLabels();
} else {
  // A welcoming sheet behind the menu.
  stageShot(game, 'backdrop', i18n);
  showMenu();
}
requestAnimationFrame(frame);
window.__game = game;
