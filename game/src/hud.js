// The HUD: brass and parchment, the same art as the world. Drawn on the
// canvas so the HUD and the game share one art pass and one screenshot.
// Top-left health + hunger, top-center day/night dial + clock, top-right
// brass oil gauge with flame, bottom inventory, bottom-right hints.
import { COSTS, SLOT_NAMES } from './config.js';
import { clockAt, lightRadius, phaseAt, scoreOf } from './world.js';
import { menuItems } from './build.js';

const BRASS = '#c8a24a';
const BRASS_DARK = '#8a6f2e';
const PARCHMENT = '#e8ddc9';
const INK = '#2e2a26';

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(20,16,12,0.72)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#3a3128';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, w * Math.min(1, frac)), h);
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x - 2, y - 2, w + 4, h + 4);
  // One line above the bar carries the name and the number; nothing overlaps.
  ctx.fillStyle = PARCHMENT;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 6);
}

function gauge(ctx, x, y, state) {
  // A big brass oil gauge with a flame icon and a LOW state under 25.
  const frac = state.oil / 100;
  ctx.fillStyle = 'rgba(20,16,12,0.72)';
  ctx.beginPath();
  ctx.arc(x, y, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 26, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * frac);
  ctx.strokeStyle = frac < 0.25 ? '#d84a2b' : '#e8a83c';
  ctx.lineWidth = 7;
  ctx.stroke();
  // Flame icon.
  ctx.fillStyle = frac < 0.25 ? '#ff6a3c' : '#ffca6a';
  ctx.beginPath();
  ctx.moveTo(x, y - 14);
  ctx.bezierCurveTo(x + 7, y - 4, x + 5, y + 6, x, y + 8);
  ctx.bezierCurveTo(x - 5, y + 6, x - 7, y - 4, x, y - 14);
  ctx.fill();
  ctx.fillStyle = PARCHMENT;
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('OIL', x, y + 24);
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(String(Math.round(state.oil)), x, y + 40);
  if (frac < 0.25) {
    ctx.fillStyle = '#ff6a3c';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('LOW', x, y + 58);
  }
  // The trade-off, written small under the gauge: stoke with F.
  ctx.fillStyle = 'rgba(232,221,201,0.85)';
  ctx.font = '12px sans-serif';
  ctx.fillText('F — STOKE', x, y + 76);
}

export function drawHUD(ctx, state) {
  const phase = phaseAt(state.time);
  const night = phase === 'night' || phase === 'dusk' || phase === 'dawn';

  // Top-left: health + hunger, name and number on one line above each bar.
  bar(ctx, 24, 44, 210, 16, state.health / 100, '#b8452f', `HEALTH ${Math.round(state.health)} / 100`);
  bar(ctx, 24, 84, 210, 16, state.hunger / 100, '#7ba23f', `HUNGER ${Math.round(state.hunger)} / 100`);

  // Top-center: day/night dial, night counter, clock.
  ctx.fillStyle = 'rgba(20,16,12,0.72)';
  ctx.fillRect(560, 14, 160, 46);
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(560, 14, 160, 46);
  const cycleT = state.time % 150;
  const sunArc = (cycleT / 150) * Math.PI * 2 - Math.PI / 2;
  ctx.fillStyle = night ? '#c9d6ea' : '#ffd98a';
  ctx.beginPath();
  ctx.arc(586, 37, 11, 0, Math.PI * 2);
  ctx.fill();
  if (night) {
    ctx.fillStyle = '#16233c';
    ctx.beginPath();
    ctx.arc(591, 33, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PARCHMENT;
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  const phaseName = phase === 'day' ? `DAY ${state.day}` : phase === 'dusk' ? 'DUSK' : phase === 'dawn' ? 'DAWN' : `NIGHT ${state.day}`;
  ctx.fillText(phaseName, 606, 34);
  ctx.font = '13px sans-serif';
  ctx.fillText(clockAt(state.time), 606, 52);

  // Top-right: brass oil gauge.
  gauge(ctx, 1208, 52, state);

  // Bottom: 8 inventory slots with counts. Short names fit the 48 px slots.
  const slotW = 52;
  const shortNames = ['WOOD', 'OIL', 'BERRY', 'SCRAP', 'ROPE', 'STONE', 'GLASS', 'BAND'];
  const startX = 1280 / 2 - (SLOT_NAMES.length * slotW) / 2;
  const y = 720 - 62;
  for (let i = 0; i < SLOT_NAMES.length; i += 1) {
    const name = SLOT_NAMES[i];
    const x = startX + i * slotW;
    ctx.fillStyle = 'rgba(20,16,12,0.72)';
    ctx.fillRect(x, y, 48, 48);
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, 48, 48);
    ctx.fillStyle = PARCHMENT;
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(shortNames[i], x + 24, y + 13);
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(String(state.inventory[name] ?? 0), x + 24, y + 36);
    if (i < 4) {
      ctx.fillStyle = BRASS;
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(String(i + 1), x + 4, y + 45);
    }
  }

  // Bottom-right: context hint.
  const hints = ['E gather · B build · Q eat · F stoke'];
  if (state.menuOpen) hints[0] = 'B close · click a build to place it';
  ctx.fillStyle = 'rgba(232,221,201,0.9)';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(hints[0], 1256, 720 - 70);

  // Build menu: parchment panel, right side, costs listed.
  if (state.menuOpen) {
    const items = menuItems();
    const px = 980;
    const py = 120;
    const pw = 260;
    const ph = 44 + items.length * 34;
    ctx.fillStyle = 'rgba(232,221,201,0.96)';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = BRASS_DARK;
    ctx.lineWidth = 2;
    ctx.strokeRect(px, py, pw, ph);
    ctx.fillStyle = INK;
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('BUILD', px + 14, py + 26);
    items.forEach((kind, i) => {
      const cost = COSTS[kind];
      const costText = Object.entries(cost).map(([n, c]) => `${c} ${n}`).join(' + ');
      const afford = Object.entries(cost).every(([n, c]) => (state.inventory[n] ?? 0) >= c);
      ctx.fillStyle = afford ? INK : '#9a8a74';
      ctx.font = '14px sans-serif';
      ctx.fillText(`${i + 1}. ${kind.toUpperCase()}`, px + 14, py + 52 + i * 34);
      ctx.textAlign = 'right';
      ctx.fillText(costText, px + pw - 14, py + 52 + i * 34);
      ctx.textAlign = 'left';
    });
    ctx.fillStyle = '#6b5a44';
    ctx.font = '12px sans-serif';
    ctx.fillText('Press 1–5, then click to place', px + 14, py + ph - 10);
  }

  // Dawn banner: the night survived, with the score.
  if (state.banner) {
    ctx.fillStyle = 'rgba(20,16,12,0.78)';
    ctx.fillRect(340, 150, 600, 74);
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 2;
    ctx.strokeRect(340, 150, 600, 74);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.banner, 640, 184);
    ctx.fillStyle = PARCHMENT;
    ctx.font = '16px Georgia, serif';
    ctx.fillText(`SCORE ${scoreOf(state)}`, 640, 210);
  }

  // Low-oil vignette warning at night.
  if (night && state.oil < 25 && lightRadius(state) > 0) {
    ctx.fillStyle = 'rgba(216,74,43,0.10)';
    ctx.fillRect(0, 0, 1280, 720);
  }
}
