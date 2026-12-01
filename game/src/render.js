// The painter: one flat-shaded canvas pass over the world state, brass and
// parchment HUD art kept in hud.js. Night is a darkness layer with a hole
// for the light pool and a wedge for the beam, so the lamp is the picture.
import {
  BEAM_HALF_ANGLE, BEAM_LENGTH, COTTAGE, LIGHTHOUSE, SHED, VIEW,
} from './config.js';
import { createRandom } from './random.js';
import { clockAt, lampIsLit, lightRadius, phaseAt } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

// Fixed decorative scatter, seeded once per renderer so it never moves.
function scatter(rng, count, x0, x1, y0, y1) {
  const out = [];
  for (let i = 0; i < count; i += 1) out.push({ x: rng.range(x0, x1), y: rng.range(y0, y1), r: rng.range(2, 6) });
  return out;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dark = document.createElement('canvas');
  dark.width = VIEW.width;
  dark.height = VIEW.height;
  const dctx = dark.getContext('2d');
  const rng = createRandom(1337);
  const grassTufts = scatter(rng, 90, 60, 1220, 60, 560);
  const rocks = scatter(rng, 46, 60, 1220, 60, 580);
  const fogBlobs = [];
  for (let i = 0; i < 14; i += 1) {
    fogBlobs.push({ x: rng.range(0, 1280), y: rng.range(80, 680), r: rng.range(90, 190), speed: rng.range(4, 12), phase: rng.range(0, Math.PI * 2) });
  }
  const rainDrops = [];
  for (let i = 0; i < 90; i += 1) rainDrops.push({ x: rng.range(0, 1280), y: rng.range(0, 720), len: rng.range(9, 18), speed: rng.range(420, 560) });

  function ellipse(x, y, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSea(phase) {
    ctx.fillStyle = phase === 'day' ? '#5e93a6' : phase === 'dusk' ? '#46607e' : phase === 'dawn' ? '#4a6a80' : '#16233c';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Slow swell lines, fixed by time so the frame stays deterministic.
    ctx.strokeStyle = phase === 'day' ? 'rgba(255,255,255,0.16)' : 'rgba(180,200,230,0.10)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      const y = 30 + i * 26;
      ctx.beginPath();
      for (let x = 0; x <= 1280; x += 40) ctx.lineTo(x, y + Math.sin(x * 0.01 + i * 1.7) * 4);
      ctx.stroke();
    }
  }

  function drawHeadland(phase) {
    // Rocky headland: a broad rounded mass, grass on top, sand at the shore.
    ctx.fillStyle = phase === 'day' ? '#7d7468' : '#4c463e';
    ctx.beginPath();
    ctx.moveTo(60, 700);
    ctx.lineTo(60, 260);
    ctx.bezierCurveTo(180, 90, 480, 60, 640, 70);
    ctx.bezierCurveTo(860, 80, 1140, 110, 1220, 260);
    ctx.lineTo(1220, 700);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = phase === 'day' ? '#6f8f5a' : '#44543a';
    ctx.beginPath();
    ctx.moveTo(90, 690);
    ctx.lineTo(90, 280);
    ctx.bezierCurveTo(200, 120, 480, 92, 640, 100);
    ctx.bezierCurveTo(840, 108, 1120, 140, 1190, 280);
    ctx.lineTo(1190, 690);
    ctx.closePath();
    ctx.fill();
    // Sand shore band, south.
    ctx.fillStyle = phase === 'day' ? '#c9b183' : '#6e6248';
    ctx.fillRect(60, 600, 1160, 100);
    ctx.fillStyle = phase === 'day' ? '#d8c49a' : '#7d6f52';
    for (let x = 90; x < 1200; x += 46) ellipse(x, 606 + ((x * 7) % 5), 16, 4);
    // Grass tufts and scattered rocks.
    ctx.fillStyle = phase === 'day' ? '#5d7d49' : '#38452f';
    for (const t of grassTufts) ellipse(t.x, t.y, t.r * 1.6, t.r);
    ctx.fillStyle = phase === 'day' ? '#8a8175' : '#57503f';
    for (const r of rocks) ellipse(r.x, r.y, r.r, r.r * 0.7);
    // Tide pools with sun/moon glint.
    const pools = [[300, 632], [520, 652], [880, 636]];
    for (const [px, py] of pools) {
      ctx.fillStyle = phase === 'day' ? '#7fb2c4' : '#2c4a63';
      ellipse(px, py, 46, 16);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ellipse(px - 12, py - 3, 14, 3);
    }
    // Mid-field pools with sun glint: the day headland's middle is flat
    // green without them (R2 panel P2). Same water + glint as the shore
    // pools, smaller, so they read as rain pools on the grass.
    const midPools = [[370, 480], [950, 460], [820, 545]];
    for (const [px, py] of midPools) {
      ctx.fillStyle = phase === 'day' ? '#7fb2c4' : '#2c4a63';
      ellipse(px, py, 38, 13);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ellipse(px - 10, py - 3, 11, 3);
    }
    // Wreck-plank cluster north of the path bend (R2 panel P2): beached
    // timbers + a rope coil, the day shot's mid-field anchor.
    const planks = [
      { x: 686, y: 424, r: 0.35, w: 68 },
      { x: 700, y: 440, r: -0.25, w: 56 },
      { x: 714, y: 428, r: 0.9, w: 46 },
    ];
    for (const p of planks) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.fillStyle = '#6e5a44';
      ctx.fillRect(-p.w / 2, -5, p.w, 10);
      ctx.fillStyle = '#8a7355';
      ctx.fillRect(-p.w / 2, -5, p.w, 3);
      ctx.restore();
    }
    ctx.strokeStyle = '#d8c49a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(738, 448, 9, 0, Math.PI * 2);
    ctx.stroke();
    // Dirt path: cottage door down to the shore, branch to the shed.
    ctx.strokeStyle = phase === 'day' ? '#a08b62' : '#5d4f38';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(COTTAGE.x, COTTAGE.y + 40);
    ctx.lineTo(COTTAGE.x - 20, 470);
    ctx.lineTo(COTTAGE.x + 10, 600);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(COTTAGE.x + 30, 400);
    ctx.lineTo(SHED.x - 40, 340);
    ctx.stroke();
  }

  function drawBuildings(state, phase) {
    const night = phase === 'night' || phase === 'dusk';
    // Oil shed, east.
    ctx.fillStyle = '#6b4f35';
    ctx.fillRect(SHED.x - 34, SHED.y - 22, 68, 44);
    ctx.fillStyle = '#4a3524';
    ctx.beginPath();
    ctx.moveTo(SHED.x - 40, SHED.y - 22);
    ctx.lineTo(SHED.x, SHED.y - 44);
    ctx.lineTo(SHED.x + 40, SHED.y - 22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2c2118';
    ctx.fillRect(SHED.x - 9, SHED.y - 4, 18, 26);
    // Keeper's cottage, below the lighthouse.
    ctx.fillStyle = '#8a6f52';
    ctx.fillRect(COTTAGE.x - 52, COTTAGE.y - 34, 104, 68);
    ctx.fillStyle = '#5d4630';
    ctx.beginPath();
    ctx.moveTo(COTTAGE.x - 60, COTTAGE.y - 34);
    ctx.lineTo(COTTAGE.x, COTTAGE.y - 66);
    ctx.lineTo(COTTAGE.x + 60, COTTAGE.y - 34);
    ctx.closePath();
    ctx.fill();
    // Door glow at night, so Mara reads at the door.
    ctx.fillStyle = night ? '#ffca6a' : '#3a2c1e';
    ctx.fillRect(COTTAGE.x - 11, COTTAGE.y + 10, 22, 26);
    ctx.fillStyle = night ? 'rgba(255,202,106,0.25)' : 'rgba(0,0,0,0)';
    if (night) ellipse(COTTAGE.x, COTTAGE.y + 24, 34, 20);
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(COTTAGE.x - 40, COTTAGE.y - 16, 16, 14);
    ctx.fillRect(COTTAGE.x + 24, COTTAGE.y - 16, 16, 14);
    // The lighthouse: striped tower, gallery, lamp room.
    const lx = LIGHTHOUSE.x;
    const ly = LIGHTHOUSE.y;
    ctx.fillStyle = '#e8ddc9';
    ctx.beginPath();
    ctx.moveTo(lx - 26, ly + 46);
    ctx.lineTo(lx - 16, ly - 52);
    ctx.lineTo(lx + 16, ly - 52);
    ctx.lineTo(lx + 26, ly + 46);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a33327';
    ctx.fillRect(lx - 21, ly + 8, 42, 16);
    ctx.fillRect(lx - 18, ly - 34, 36, 14);
    ctx.fillStyle = '#2e2a26';
    ctx.fillRect(lx - 24, ly - 62, 48, 12);
    const lit = lampIsLit(state);
    ctx.fillStyle = lit ? '#ffe9a8' : '#5a5348';
    ctx.beginPath();
    ctx.arc(lx, ly - 56, 13, 0, Math.PI * 2);
    ctx.fill();
    if (lit) {
      ctx.fillStyle = 'rgba(255,233,168,0.35)';
      ellipse(lx, ly - 56, 30, 30);
    }
    ctx.fillStyle = '#2e2a26';
    ctx.beginPath();
    ctx.moveTo(lx - 18, ly - 62);
    ctx.lineTo(lx, ly - 78);
    ctx.lineTo(lx + 18, ly - 62);
    ctx.closePath();
    ctx.fill();
  }

  function drawNodes(state, phase) {
    for (const node of state.nodes) {
      if (node.amount <= 0) continue;
      if (node.kind === 'driftwood') {
        ctx.strokeStyle = '#7a5c38';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(node.x - 16, node.y + 4);
        ctx.lineTo(node.x + 16, node.y - 4);
        ctx.stroke();
        ctx.strokeStyle = '#93744a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(node.x - 10, node.y - 6);
        ctx.lineTo(node.x + 12, node.y + 6);
        ctx.stroke();
      } else if (node.kind === 'barrel') {
        ctx.fillStyle = '#3f4a3a';
        ellipse(node.x, node.y, 15, 18);
        ctx.fillStyle = '#20261f';
        ctx.fillRect(node.x - 15, node.y - 4, 30, 4);
        ctx.fillRect(node.x - 15, node.y + 6, 30, 4);
        ctx.fillStyle = '#c8a24a';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('OIL', node.x, node.y + 4);
      } else if (node.kind === 'berries') {
        ctx.fillStyle = phase === 'day' ? '#3f6b34' : '#2c4f26';
        ellipse(node.x, node.y, 22, 16);
        ellipse(node.x - 12, node.y + 6, 14, 10);
        // Red berries in frame: the day shot's gather evidence.
        ctx.fillStyle = '#c8322b';
        ellipse(node.x - 8, node.y - 4, 3.4, 3.4);
        ellipse(node.x + 6, node.y - 6, 3.4, 3.4);
        ellipse(node.x + 12, node.y + 2, 3.4, 3.4);
      } else if (node.kind === 'wreck') {
        ctx.fillStyle = '#6e5a44';
        ctx.save();
        ctx.translate(node.x, node.y);
        ctx.rotate(0.4);
        ctx.fillRect(-20, -5, 40, 10);
        ctx.fillRect(-14, 6, 30, 8);
        ctx.restore();
        ctx.strokeStyle = '#4a3d2e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(node.x - 18, node.y - 4);
        ctx.lineTo(node.x + 18, node.y + 4);
        ctx.stroke();
      } else if (node.kind === 'stone') {
        ctx.fillStyle = '#8d8578';
        ellipse(node.x, node.y, 12, 9);
        ellipse(node.x + 10, node.y + 4, 8, 6);
      } else if (node.kind === 'glass') {
        ctx.fillStyle = '#7fd4d0';
        ctx.beginPath();
        ctx.moveTo(node.x, node.y - 8);
        ctx.lineTo(node.x + 7, node.y + 4);
        ctx.lineTo(node.x - 7, node.y + 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.fillRect(node.x - 2, node.y - 5, 3, 6);
      }
    }
  }

  function drawStructures(state) {
    for (const s of state.structures) {
      if (s.kind === 'barricade') {
        // Fresh wood + rope lashings: visibly player-made, not scenery.
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(0.12);
        ctx.fillStyle = '#c89a5e';
        ctx.fillRect(-26, -8, 52, 9);
        ctx.fillRect(-26, 2, 52, 9);
        ctx.fillStyle = '#a87c42';
        ctx.fillRect(-26, -8, 52, 3);
        ctx.strokeStyle = '#5d4020';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-18, -10);
        ctx.lineTo(-18, 12);
        ctx.moveTo(18, -10);
        ctx.lineTo(18, 12);
        ctx.stroke();
        ctx.restore();
      } else if (s.kind === 'snare') {
        ctx.strokeStyle = '#d8c49a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#6e5a44';
        ellipse(s.x - 14, s.y, 4, 7);
        ellipse(s.x + 14, s.y, 4, 7);
        if (s.held) {
          ctx.strokeStyle = '#d8c49a';
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.held.x, s.held.y);
          ctx.stroke();
        }
      }
    }
  }

  function drawGloam(g, state) {
    // Solid black silhouette, pale eyes, a faint dark aura so it reads at
    // thumbnail size; dissolving gloam come apart as fading wisps, never a ring.
    // A cold rim light keeps the silhouette from dissolving into the fog:
    // the threat must read as a creature, not a smudge.
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ellipse(0, 5, 32, 15);
    ctx.fillStyle = '#05060a';
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.bezierCurveTo(17, -27, 27, -10, 25, 8);
    ctx.bezierCurveTo(22, 22, 10, 25, 0, 25);
    ctx.bezierCurveTo(-10, 25, -22, 22, -25, 8);
    ctx.bezierCurveTo(-27, -10, -17, -27, 0, -30);
    ctx.fill();
    ctx.strokeStyle = 'rgba(190,205,235,0.30)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.bezierCurveTo(17, -27, 27, -10, 25, 8);
    ctx.stroke();
    // Pale eyes, with a second gleam pass so they survive downscaling.
    const blink = 0.75 + 0.25 * Math.sin(state.time * 2 + g.eyePhase);
    ctx.fillStyle = `rgba(223,232,255,${blink.toFixed(2)})`;
    ellipse(-9, -10, 4.2, 5.4);
    ellipse(9, -10, 4.2, 5.4);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ellipse(-9, -11, 1.7, 2.2);
    ellipse(9, -11, 1.7, 2.2);
    ctx.restore();
    if (g.wisp > 0) {
      // Dissolve burst: long pale strokes, wide enough to read at 256 px —
      // the burst, not the body, is what carries the threat at thumbnail.
      ctx.strokeStyle = `rgba(190,205,235,${(0.7 * g.wisp).toFixed(2)})`;
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2 + g.eyePhase;
        const len = 18 + 30 * g.wisp;
        ctx.beginPath();
        ctx.moveTo(g.x + Math.cos(a) * 8, g.y + Math.sin(a) * 8);
        ctx.lineTo(g.x + Math.cos(a) * len, g.y + Math.sin(a) * len - 10 * g.wisp);
        ctx.stroke();
      }
    }
  }

  function drawMara(state) {
    const m = state.mara;
    ctx.save();
    ctx.translate(m.x, m.y);
    // Soft shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ellipse(0, 12, 16, 6);
    // Cloak: deep teal, rim-lit on the lamp side.
    ctx.fillStyle = '#1f4d4a';
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.bezierCurveTo(12, -12, 14, 4, 10, 12);
    ctx.lineTo(-10, 12);
    ctx.bezierCurveTo(-14, 4, -12, -12, 0, -16);
    ctx.fill();
    ctx.fillStyle = '#2f6b62';
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.bezierCurveTo(6, -14, 9, -6, 8, 2);
    ctx.lineTo(2, 2);
    ctx.bezierCurveTo(4, -6, 2, -12, 0, -16);
    ctx.fill();
    // Head + hood.
    ctx.fillStyle = '#e8c39a';
    ctx.beginPath();
    ctx.arc(0, -18, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#173b38';
    ctx.beginPath();
    ctx.arc(0, -19, 8, Math.PI, 0);
    ctx.fill();
    // Lantern in the facing hand: warm dot + glow at night.
    const hx = Math.cos(m.dir) * 14;
    const hy = Math.sin(m.dir) * 12;
    ctx.fillStyle = '#c8a24a';
    ctx.fillRect(hx - 3, hy - 5, 6, 9);
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(hx, hy, 3, 0, Math.PI * 2);
    ctx.fill();
    // Lantern swing: a gold arc, the combat verb made visible.
    if (m.swingT > 0) {
      const sweep = 1 - m.swingT / 0.35;
      ctx.strokeStyle = `rgba(255,205,90,${(1 - sweep).toFixed(2)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 52, m.swingAngle - 0.9 + sweep * 1.2, m.swingAngle + 0.9 + sweep * 1.2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGulls(state, phase) {
    if (phase !== 'day' && phase !== 'dusk') return;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    for (const gull of state.gulls) {
      const a = gull.a + state.time * gull.speed * 0.4;
      const x = gull.cx + Math.cos(a) * gull.r;
      const y = gull.cy + Math.sin(a) * gull.r * 0.4;
      ctx.beginPath();
      ctx.moveTo(x - 7, y);
      ctx.quadraticCurveTo(x - 2, y - 5, x, y);
      ctx.quadraticCurveTo(x + 2, y - 5, x + 7, y);
      ctx.stroke();
    }
  }

  function drawLightAndFog(state, phase) {
    const night = phase === 'night' || phase === 'dusk' || phase === 'dawn';
    if (!night) return;
    const radius = lightRadius(state);
    const lit = lampIsLit(state);
    const darkness = phase === 'night' ? 0.68 : phase === 'dusk' ? 0.42 : 0.22;
    dctx.clearRect(0, 0, VIEW.width, VIEW.height);
    dctx.fillStyle = `rgba(5,8,20,${darkness})`;
    dctx.fillRect(0, 0, VIEW.width, VIEW.height);
    if (lit && radius > 0) {
      dctx.globalCompositeOperation = 'destination-out';
      // Light pool around the lighthouse.
      const pool = dctx.createRadialGradient(LIGHTHOUSE.x, LIGHTHOUSE.y, radius * 0.25, LIGHTHOUSE.x, LIGHTHOUSE.y, radius);
      pool.addColorStop(0, 'rgba(0,0,0,1)');
      pool.addColorStop(0.75, 'rgba(0,0,0,0.85)');
      pool.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = pool;
      dctx.beginPath();
      dctx.arc(LIGHTHOUSE.x, LIGHTHOUSE.y, radius, 0, Math.PI * 2);
      dctx.fill();
      // The sweeping beam: a wedge cut out of the dark.
      const beam = (state.time / 12) * Math.PI * 2;
      dctx.fillStyle = 'rgba(0,0,0,0.9)';
      dctx.beginPath();
      dctx.moveTo(LIGHTHOUSE.x, LIGHTHOUSE.y);
      dctx.arc(LIGHTHOUSE.x, LIGHTHOUSE.y, BEAM_LENGTH, beam - BEAM_HALF_ANGLE, beam + BEAM_HALF_ANGLE);
      dctx.closePath();
      dctx.fill();
      // Mara's lantern: a small warm hole in the dark.
      dctx.beginPath();
      dctx.arc(state.mara.x, state.mara.y, 46, 0, Math.PI * 2);
      dctx.fillStyle = 'rgba(0,0,0,0.75)';
      dctx.fill();
      // Cottage door glow.
      dctx.beginPath();
      dctx.arc(COTTAGE.x, COTTAGE.y + 24, 40, 0, Math.PI * 2);
      dctx.fillStyle = 'rgba(0,0,0,0.55)';
      dctx.fill();
      dctx.globalCompositeOperation = 'source-over';
    }
    ctx.drawImage(dark, 0, 0);
    // Warm beam tint over the lit wedge, so the sweep reads as light.
    if (lit) {
      const beam = (state.time / 12) * Math.PI * 2;
      ctx.save();
      ctx.fillStyle = 'rgba(255,220,130,0.10)';
      ctx.beginPath();
      ctx.moveTo(LIGHTHOUSE.x, LIGHTHOUSE.y);
      ctx.arc(LIGHTHOUSE.x, LIGHTHOUSE.y, BEAM_LENGTH, beam - BEAM_HALF_ANGLE, beam + BEAM_HALF_ANGLE);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Fog: soft drifting blobs, thicker in waves; never a creature shape.
    if (phase === 'night') {
      const wave = 0.5 + 0.5 * Math.sin(state.time * 0.11);
      for (const blob of fogBlobs) {
        const x = ((blob.x + state.time * blob.speed) % 1400) - 60;
        const y = blob.y + Math.sin(state.time * 0.2 + blob.phase) * 8;
        const grad = ctx.createRadialGradient(x, y, 10, x, y, blob.r);
        grad.addColorStop(0, `rgba(168,184,205,${(0.10 + 0.10 * wave).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(168,184,205,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, blob.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Rain from night 3, visual only.
    if (state.rain && phase === 'night') {
      ctx.strokeStyle = 'rgba(200,215,235,0.35)';
      ctx.lineWidth = 1;
      for (const drop of rainDrops) {
        const y = (drop.y + state.time * drop.speed) % 720;
        ctx.beginPath();
        ctx.moveTo(drop.x, y);
        ctx.lineTo(drop.x - 3, y + drop.len);
        ctx.stroke();
      }
    }
  }

  function draw(state, screen) {
    const phase = phaseAt(state.time);
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    drawSea(phase);
    drawHeadland(phase);
    drawBuildings(state, phase);
    drawNodes(state, phase);
    drawStructures(state);
    for (const g of state.gloam) drawGloam(g, state);
    drawMara(state);
    drawGulls(state, phase);
    drawLightAndFog(state, phase);

    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(4,8,18,0.62)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e8ddc9';
      ctx.font = 'bold 64px Georgia, serif';
      ctx.fillText('LIGHTKEEPER', VIEW.width / 2, 300);
      ctx.font = '24px Georgia, serif';
      ctx.fillStyle = '#c8a24a';
      ctx.fillText('The Last Lamp of Greyhook', VIEW.width / 2, 344);
      ctx.font = '18px Georgia, serif';
      ctx.fillStyle = '#d8d2c2';
      ctx.fillText('Keep the lamp burning. Keep the oil coming.', VIEW.width / 2, 400);
      ctx.fillText('WASD move · click swing · E gather · B build · F stoke', VIEW.width / 2, 432);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = '20px Georgia, serif';
      ctx.fillText('Click to play', VIEW.width / 2, 492);
    }
    if (screen === SCREEN_OVER) {
      ctx.fillStyle = 'rgba(4,8,18,0.66)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e8ddc9';
      ctx.font = 'bold 44px Georgia, serif';
      ctx.fillText(state.overReason === 'dark' ? 'THE FOG TOOK THE HEADLAND' : 'THE LIGHT WENT OUT', VIEW.width / 2, 320);
      ctx.font = '22px Georgia, serif';
      ctx.fillStyle = '#c8a24a';
      ctx.fillText(`Score ${state.nightsSurvived * 100 + state.dissolved * 25 + state.builds * 10} · Nights held: ${state.nightsSurvived}`, VIEW.width / 2, 366);
      ctx.fillStyle = '#d8d2c2';
      ctx.font = '18px Georgia, serif';
      ctx.fillText('Press R to try again', VIEW.width / 2, 412);
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(4,8,18,0.55)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e8ddc9';
      ctx.font = 'bold 40px Georgia, serif';
      ctx.fillText('PAUSED', VIEW.width / 2, 360);
    }
  }

  return { draw };
}
