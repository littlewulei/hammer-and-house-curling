// Canvas rendering: the sheet from above — pebbled ice, painted house,
// granite stones with coloured handles, brush trails, sweepers, and a
// scoreboard in the sport's own spirit (ends across the top, hammer marked,
// stones remaining as pips). Everything is drawn; there are no image files.

import { SHEET, TEAMS, WEIGHT_ZONES, THROW } from './config.js?v=20';

export const VIEW = { w: 1280, h: 800, scale: 40, ox: 40, oy: 432 };

export function toScreen(x, y) {
  return [VIEW.ox + x * VIEW.scale, VIEW.oy + y * VIEW.scale];
}
export function toWorld(px, py) {
  return [(px - VIEW.ox) / VIEW.scale, (py - VIEW.oy) / VIEW.scale];
}

let iceCanvas = null;

function makeIce() {
  const c = document.createElement('canvas');
  c.width = VIEW.w; c.height = VIEW.h;
  const g = c.getContext('2d');
  // Arena backdrop: dark boards and crowd shadow around the sheet.
  const bg = g.createLinearGradient(0, 0, 0, VIEW.h);
  bg.addColorStop(0, '#101826');
  bg.addColorStop(0.5, '#16233a');
  bg.addColorStop(1, '#0c1422');
  g.fillStyle = bg;
  g.fillRect(0, 0, VIEW.w, VIEW.h);

  const [sx0, sy0] = toScreen(0, -SHEET.width / 2);
  const [sx1, sy1] = toScreen(SHEET.length, SHEET.width / 2);
  // Wooden boards framing the ice.
  g.fillStyle = '#5a3d24';
  roundRect(g, sx0 - 16, sy0 - 16, sx1 - sx0 + 32, sy1 - sy0 + 32, 14);
  g.fill();
  g.fillStyle = '#77522f';
  roundRect(g, sx0 - 10, sy0 - 10, sx1 - sx0 + 20, sy1 - sy0 + 20, 10);
  g.fill();
  // Ice surface with a cool gradient and a sheen down the middle.
  const ice = g.createLinearGradient(sx0, sy0, sx0, sy1);
  ice.addColorStop(0, '#dceefb');
  ice.addColorStop(0.5, '#f4faff');
  ice.addColorStop(1, '#d3e7f8');
  g.fillStyle = ice;
  g.fillRect(sx0, sy0, sx1 - sx0, sy1 - sy0);
  // Pebbled texture: thousands of tiny frozen droplets, seeded so the
  // sheet looks the same every visit.
  let seed = 1234567;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < 5200; i++) {
    const x = sx0 + rand() * (sx1 - sx0);
    const y = sy0 + rand() * (sy1 - sy0);
    g.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(140,180,220,0.28)';
    g.beginPath();
    g.arc(x, y, 0.8 + rand() * 1.3, 0, Math.PI * 2);
    g.fill();
  }
  // Rink name painted under the ice near the hack.
  g.save();
  g.translate(...toScreen(13.8, 0));
  g.font = '800 44px Georgia, serif';
  g.textAlign = 'center';
  g.fillStyle = 'rgba(36,90,150,0.16)';
  g.fillText('G R A N I T E   H A L L', 0, 14);
  g.restore();

  drawHouseAt(g, 5.5, 0.55); // the far house, as on a real sheet
  drawHouseAt(g, SHEET.teeX, 1);
  drawLines(g);
  return c;
}

function drawHouseAt(g, teeX, alpha) {
  g.save();
  g.globalAlpha = alpha;
  const [cx, cy] = toScreen(teeX, SHEET.teeY);
  const ringColors = ['#2470c9', '#f7fbff', '#d23b2e', '#f7fbff'];
  SHEET.rings.forEach((r, i) => {
    g.beginPath();
    g.arc(cx, cy, r * VIEW.scale, 0, Math.PI * 2);
    g.fillStyle = ringColors[i];
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(20,50,90,0.35)';
    g.stroke();
  });
  g.beginPath();
  g.arc(cx, cy, 5, 0, Math.PI * 2);
  g.fillStyle = '#123f74';
  g.fill();
  g.restore();
}

function drawLines(g) {
  const [, top] = toScreen(0, -SHEET.width / 2);
  const [, bottom] = toScreen(0, SHEET.width / 2);
  const vline = (x, color, width, dash = []) => {
    const [px] = toScreen(x, 0);
    g.beginPath();
    g.setLineDash(dash);
    g.moveTo(px, top);
    g.lineTo(px, bottom);
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke();
    g.setLineDash([]);
  };
  // Centre line the length of the sheet.
  const [lx] = toScreen(0, 0);
  const [rx] = toScreen(SHEET.length, 0);
  const [, cy] = toScreen(0, 0);
  g.beginPath();
  g.setLineDash([10, 8]);
  g.moveTo(lx, cy); g.lineTo(rx, cy);
  g.lineWidth = 2;
  g.strokeStyle = 'rgba(36,90,150,0.35)';
  g.stroke();
  g.setLineDash([]);
  vline(SHEET.hogX, '#d23b2e', 9);            // hog line
  vline(SHEET.teeX, 'rgba(18,63,116,0.55)', 3); // tee line
  vline(SHEET.backX, 'rgba(18,63,116,0.55)', 3); // back line
  // Hacks: the footholds stones are delivered from.
  for (const dy of [-0.55, 0.55]) {
    const [hx, hy] = toScreen(SHEET.hackX - 0.35, dy);
    g.fillStyle = '#33475e';
    roundRect(g, hx - 5, hy - 16, 10, 32, 4);
    g.fill();
  }
  // Line labels, small and rink-like.
  g.font = '700 13px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillStyle = 'rgba(160,40,25,0.85)';
  g.fillText('HOG LINE', ...toScreen(SHEET.hogX, -SHEET.width / 2 + 0.42));
  g.fillStyle = 'rgba(18,63,116,0.8)';
  g.fillText('BACK LINE', ...toScreen(SHEET.backX, -SHEET.width / 2 + 0.42));
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function drawStone(g, s, { highlight = false, counting = false } = {}) {
  const [x, y] = toScreen(s.x, s.y);
  const r = SHEET.stoneR * VIEW.scale;
  const team = TEAMS[s.team];
  // Soft shadow, offset like arena light from above-left.
  g.beginPath();
  g.ellipse(x + 4, y + 7, r * 0.98, r * 0.9, 0, 0, Math.PI * 2);
  g.fillStyle = 'rgba(15,40,70,0.30)';
  g.fill();
  if (counting) {
    g.beginPath();
    g.arc(x, y, r + 7 + Math.sin(performance.now() / 240) * 2, 0, Math.PI * 2);
    g.lineWidth = 4;
    g.strokeStyle = '#ffc61a';
    g.stroke();
  }
  // Granite body.
  const body = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
  body.addColorStop(0, '#fdfefe');
  body.addColorStop(0.55, '#c9d4dd');
  body.addColorStop(0.85, '#8fa3b3');
  body.addColorStop(1, '#64798c');
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = body;
  g.fill();
  g.lineWidth = 1.5;
  g.strokeStyle = 'rgba(40,60,80,0.55)';
  g.stroke();
  // Speckle, fixed per stone so it turns with the handle.
  let seed = s.id * 7919;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  g.save();
  g.beginPath();
  g.arc(x, y, r - 2, 0, Math.PI * 2);
  g.clip();
  g.translate(x, y);
  g.rotate(s.angle);
  for (let i = 0; i < 46; i++) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * (r - 3);
    g.fillStyle = rand() > 0.5 ? 'rgba(70,90,110,0.5)' : 'rgba(255,255,255,0.65)';
    g.beginPath();
    g.arc(Math.cos(a) * d, Math.sin(a) * d, 0.9 + rand() * 1.4, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  // Coloured top ring and handle, turning with the stone's spin.
  g.save();
  g.translate(x, y);
  g.rotate(s.angle);
  g.beginPath();
  g.arc(0, 0, r * 0.62, 0, Math.PI * 2);
  g.fillStyle = team.color;
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = team.dark;
  g.stroke();
  const handle = g.createLinearGradient(0, -r * 0.62, 0, r * 0.62);
  handle.addColorStop(0, team.light);
  handle.addColorStop(0.5, team.color);
  handle.addColorStop(1, team.dark);
  g.fillStyle = handle;
  roundRect(g, -r * 0.78, -r * 0.24, r * 1.56, r * 0.48, r * 0.24);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.35)';
  g.lineWidth = 1.5;
  g.stroke();
  g.beginPath();
  g.arc(0, 0, r * 0.17, 0, Math.PI * 2);
  g.fillStyle = '#e8eef4';
  g.fill();
  g.restore();
  if (highlight) {
    g.beginPath();
    g.arc(x, y, r + 4, 0, Math.PI * 2);
    g.lineWidth = 3;
    g.setLineDash([6, 5]);
    g.strokeStyle = '#ffffff';
    g.stroke();
    g.setLineDash([]);
  }
}

// Two sweepers working the ice just ahead of the stone: brush heads scrubbing
// side to side, handles angled back toward the thrower.
function drawSweepers(g, stone, phase, intensity = 0.6) {
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed === 0) return;
  const ux = stone.vx / speed, uy = stone.vy / speed;
  const px = -uy, py = ux;
  for (const side of [-1, 1]) {
    const scrub = Math.sin(phase + side * 2.1) * (0.16 + intensity * 0.22);
    const bx = stone.x + ux * 0.85 + px * (side * 0.42 + scrub);
    const by = stone.y + uy * 0.85 + py * (side * 0.42 + scrub);
    const [hx, hy] = toScreen(bx, by);
    const [tx, ty] = toScreen(bx - ux * 1.7 + px * side * 0.55, by - uy * 1.7 + py * side * 0.55);
    g.beginPath();
    g.moveTo(tx, ty);
    g.lineTo(hx, hy);
    g.lineWidth = 5;
    g.strokeStyle = '#8a5a33';
    g.stroke();
    g.save();
    g.translate(hx, hy);
    g.rotate(Math.atan2(uy, ux));
    g.fillStyle = intensity > 0.82 ? '#e8452c' : intensity > 0.55 ? '#f07f2e' : '#1d6fb8';
    roundRect(g, -7, -17, 14, 34, 5);
    g.fill();
    g.fillStyle = intensity > 0.55 ? '#fff3b0' : '#ffd23e';
    for (let i = -14; i <= 14; i += 4) g.fillRect(4, i, 5, 2.4);
    if (intensity > 0.82) {
      g.fillStyle = 'rgba(255,140,40,0.85)';
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.arc(10 + Math.random() * 16, -14 + i * 7 + (Math.random() - 0.5) * 5, 3.5 + Math.random() * 3.5, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }
}

function drawBrushTrail(g, trail) {
  for (const seg of trail) {
    const [x, y] = toScreen(seg.x, seg.y);
    g.beginPath();
    g.ellipse(x, y, seg.w * VIEW.scale, seg.w * VIEW.scale * 0.62, seg.rot, 0, Math.PI * 2);
    g.fillStyle = `rgba(120,190,245,${0.42 * seg.life})`;
    g.fill();
    g.beginPath();
    g.ellipse(x, y, seg.w * VIEW.scale * 0.55, seg.w * VIEW.scale * 0.34, seg.rot, 0, Math.PI * 2);
    g.fillStyle = `rgba(255,255,255,${0.55 * seg.life})`;
    g.fill();
  }
}

function drawAim(g, aim) {
  if (!aim) return;
  const { path, stop } = aim;
  g.save();
  for (let i = 1; i < path.length; i++) {
    const [x, y] = toScreen(path[i].x, path[i].y);
    const fade = 1 - i / path.length;
    g.beginPath();
    g.arc(x, y, 3 + fade * 2.5, 0, Math.PI * 2);
    g.fillStyle = `rgba(18,63,116,${0.25 + fade * 0.55})`;
    g.fill();
  }
  if (stop) {
    const [x, y] = toScreen(stop.x, stop.y);
    g.beginPath();
    g.arc(x, y, SHEET.stoneR * VIEW.scale, 0, Math.PI * 2);
    g.lineWidth = 3;
    g.setLineDash([7, 6]);
    g.strokeStyle = 'rgba(18,63,116,0.85)';
    g.stroke();
    g.setLineDash([]);
    g.beginPath();
    g.moveTo(x - 9, y); g.lineTo(x + 9, y);
    g.moveTo(x, y - 9); g.lineTo(x, y + 9);
    g.lineWidth = 2.5;
    g.stroke();
  }
  g.restore();
}

function drawScoreboard(g, view) {
  const { t, end, totalEnds, hammer, scores, totals, stonesLeft, turnTeam, lang } = view;
  g.fillStyle = 'rgba(8,16,30,0.88)';
  roundRect(g, 24, 14, VIEW.w - 48, 118, 16);
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = 'rgba(125,180,236,0.45)';
  g.stroke();

  g.textAlign = 'left';
  g.font = '800 25px Georgia, serif';
  g.fillStyle = '#f4faff';
  g.fillText(t.title, 48, 52);
  g.font = '600 15px system-ui, sans-serif';
  g.fillStyle = '#9fc3e8';
  g.fillText(t.subtitle, 48, 78);
  g.font = '800 21px system-ui, sans-serif';
  g.fillStyle = '#ffd23e';
  g.fillText(`${t.end} ${end} / ${totalEnds}`, 48, 108);
  g.font = '800 16px system-ui, sans-serif';
  g.fillStyle = TEAMS[hammer].light;
  g.fillText(`🔨 ${t.hammer}: ${TEAMS[hammer].name}`, 150, 108);

  // Per-end score grid, totals, hammer and stones remaining.
  const gridX = 472, colW = 40;
  g.textAlign = 'center';
  g.font = '700 14px system-ui, sans-serif';
  g.fillStyle = '#9fc3e8';
  for (let e = 0; e < totalEnds; e++) g.fillText(String(e + 1), gridX + e * colW + colW / 2, 42);
  g.fillText(t.score, gridX + totalEnds * colW + 42, 42);
  TEAMS.forEach((team, ti) => {
    const y = 74 + ti * 40;
    g.beginPath();
    g.arc(356, y - 8, 13, 0, Math.PI * 2);
    g.fillStyle = team.color;
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = turnTeam === ti ? '#ffd23e' : 'rgba(255,255,255,0.4)';
    g.stroke();
    g.textAlign = 'left';
    g.font = '800 19px system-ui, sans-serif';
    g.fillStyle = '#f4faff';
    g.fillText(team.name, 378, y - 1);
    g.textAlign = 'center';
    g.font = '800 20px system-ui, sans-serif';
    for (let e = 0; e < totalEnds; e++) {
      const v = scores[ti][e];
      g.fillStyle = e === end - 1 ? 'rgba(255,210,62,0.20)' : 'rgba(255,255,255,0.06)';
      roundRect(g, gridX + e * colW + 3, y - 26, colW - 6, 34, 6);
      g.fill();
      g.fillStyle = v == null ? 'rgba(255,255,255,0.25)' : '#f4faff';
      g.fillText(v == null ? '·' : String(v), gridX + e * colW + colW / 2, y - 1);
    }
    g.font = '900 30px system-ui, sans-serif';
    g.fillStyle = '#ffd23e';
    g.fillText(String(totals[ti]), gridX + totalEnds * colW + 42, y + 2);
    // Stones remaining as pips.
    for (let i = 0; i < 8; i++) {
      const px = gridX + totalEnds * colW + 92 + i * 21;
      g.beginPath();
      g.arc(px, y - 8, 8, 0, Math.PI * 2);
      g.fillStyle = i < stonesLeft[ti] ? team.color : 'rgba(255,255,255,0.14)';
      g.fill();
      g.lineWidth = 1.5;
      g.strokeStyle = 'rgba(255,255,255,0.5)';
      g.stroke();
    }
  });
}

function drawPowerMeter(g, view) {
  const { t, power, spin, message, hint } = view;
  const x0 = 190, x1 = 1010, y = 742;
  g.fillStyle = 'rgba(8,16,30,0.88)';
  roundRect(g, 24, 676, VIEW.w - 48, 108, 16);
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = 'rgba(125,180,236,0.45)';
  g.stroke();

  g.textAlign = 'left';
  g.font = '800 17px system-ui, sans-serif';
  g.fillStyle = '#9fc3e8';
  g.fillText(t.weight, 48, y + 6);
  // Track with weight zones: guard, draw, hit, takeout, peel.
  const speedToX = (v) => x0 + ((v - THROW.minSpeed) / (THROW.maxSpeed - THROW.minSpeed)) * (x1 - x0);
  g.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(g, x0, y - 13, x1 - x0, 26, 13);
  g.fill();
  if (power > 0) {
    const grad = g.createLinearGradient(x0, 0, x1, 0);
    grad.addColorStop(0, '#3fae5a');
    grad.addColorStop(0.45, '#ffd23e');
    grad.addColorStop(0.75, '#f07f2e');
    grad.addColorStop(1, '#e8452c');
    g.fillStyle = grad;
    roundRect(g, x0, y - 13, Math.max(26, power * (x1 - x0)), 26, 13);
    g.fill();
  }
  g.textAlign = 'center';
  g.font = '700 14px system-ui, sans-serif';
  for (const zone of WEIGHT_ZONES) {
    const zx = speedToX(zone.speed);
    g.fillStyle = '#f4faff';
    g.fillRect(zx - 1.5, y - 19, 3, 38);
    g.fillStyle = '#cfe6fb';
    g.fillText(zone.name, zx, y + 38);
  }
  // Spin indicator.
  const spinLabel = spin === 0 ? t.noTurn : spin > 0 ? `${t.turnRight} ↻` : `↺ ${t.turnLeft}`;
  g.textAlign = 'left';
  g.font = '800 19px system-ui, sans-serif';
  g.fillStyle = '#ffd23e';
  g.fillText(spinLabel, 1040, y + 7);
  // Rage meter while a stone slides: tap faster to fill it.
  if (view.rage != null) {
    const rx0 = 190, rx1 = 1010, ry = 700;
    g.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(g, rx0, ry - 7, rx1 - rx0, 14, 7);
    g.fill();
    if (view.rage > 0.01) {
      const grad = g.createLinearGradient(rx0, 0, rx1, 0);
      grad.addColorStop(0, '#3fae5a');
      grad.addColorStop(0.55, '#ffd23e');
      grad.addColorStop(1, '#e8452c');
      g.fillStyle = grad;
      roundRect(g, rx0, ry - 7, Math.max(14, view.rage * (rx1 - rx0)), 14, 7);
      g.fill();
    }
    g.textAlign = 'left';
    g.font = '800 15px system-ui, sans-serif';
    g.fillStyle = '#ffb3a0';
    g.fillText('TAP TO SWEEP', 48, ry + 5);
  }
  // Message / hint line.
  g.textAlign = 'center';
  g.font = '700 19px system-ui, sans-serif';
  g.fillStyle = '#f4faff';
  g.fillText(message || hint || '', VIEW.w / 2, 706);
}

function drawBanner(g, banner) {
  if (!banner) return;
  g.save();
  g.textAlign = 'center';
  g.font = '900 64px Georgia, serif';
  g.shadowColor = 'rgba(8,20,40,0.75)';
  g.shadowBlur = 18;
  g.shadowOffsetY = 4;
  g.fillStyle = banner.color || '#ffd23e';
  g.fillText(banner.text, VIEW.w / 2, 196);
  g.restore();
}

// Draw one frame. `view` carries everything main.js wants shown.
export function drawScene(g, view) {
  if (!iceCanvas) iceCanvas = makeIce();
  const heat = Math.max(0, ((view.sweepIntensity ?? 0) - 0.45) / 0.55);
  g.save();
  if (heat > 0) {
    // The whole rink shakes with the effort of a hard sweep.
    const amp = heat * 7;
    g.translate((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp);
  }
  g.drawImage(iceCanvas, -12, -12, VIEW.w + 24, VIEW.h + 24);
  drawBrushTrail(g, view.brushTrail ?? []);
  drawAim(g, view.aim);
  if (view.aimStone) {
    if (view.pull && view.pull.power > 0.02) {
      drawStone(g, view.aimStone, { highlight: true });
      const [hx, hy] = toScreen(SHEET.hackX, 0);
      g.save();
      g.font = '900 30px system-ui, sans-serif';
      g.textAlign = 'center';
      g.lineWidth = 5;
      g.strokeStyle = 'rgba(8,16,30,0.85)';
      const label = `${view.pull.label} ${Math.round(view.pull.power * 100)}%`;
      g.strokeText(label, hx + 70, hy - 44);
      g.fillStyle = '#ffd23e';
      g.fillText(label, hx + 70, hy - 44);
      g.restore();
    } else {
      drawStone(g, view.aimStone, { highlight: true });
    }
  }
  const counting = new Set(view.counting ?? []);
  for (const s of view.stones) {
    if (s.active) drawStone(g, s, { counting: counting.has(s.id), highlight: s.id === view.highlightId });
  }
  if (view.sweepingStone) drawSweepers(g, view.sweepingStone, view.scrubPhase ?? 0, view.sweepIntensity ?? 0.6);
  drawScoreboard(g, view);
  drawPowerMeter(g, view);
  drawBanner(g, view.banner);
  g.restore();
  if (heat > 0.25) {
    // Heat vignette and speed lines: full-blooded sweeping.
    const grad = g.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.42, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.95);
    grad.addColorStop(0, 'rgba(232,69,44,0)');
    grad.addColorStop(1, `rgba(232,69,44,${0.34 * heat})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, VIEW.w, VIEW.h);
    g.strokeStyle = `rgba(255,210,62,${0.5 * heat})`;
    g.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const y = ((i * 173 + performance.now() / 3) % VIEW.h);
      const len = 60 + heat * 140;
      g.beginPath();
      g.moveTo(VIEW.w - len, y);
      g.lineTo(VIEW.w, y);
      g.stroke();
    }
  }
}
