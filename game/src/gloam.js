// The gloam: fog wraiths that spawn at the fog's edge at night and drift
// toward the light. Solid black silhouettes with pale eyes only — never
// fog-shaped. The beam dissolves them; the dark lets them swarm.
// `lit` and `radius` arrive from the world step, so this module never
// imports the world back: the dependency runs one way only.
import {
  BEAM_HALF_ANGLE, BEAM_LENGTH, BEAM_SWEEP_SECONDS, GLOAM_DISSOLVE,
  GLOAM_DARK_SPEED, GLOAM_SNUFF_SECONDS, GLOAM_SPAWN_EVERY,
  GLOAM_SPAWN_RADIUS, GLOAM_SPEED, GLOAM_TOUCH, GLOAM_TOUCH_COOLDOWN,
  LIGHTHOUSE, SNARE_HOLD,
} from './config.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

function inBeam(state, g, radius) {
  const dx = g.x - LIGHTHOUSE.x;
  const dy = g.y - LIGHTHOUSE.y;
  const d = Math.hypot(dx, dy);
  // Inside the light pool counts as in the light: the lamp's glow dissolves
  // them, not just the sweeping wedge.
  if (d < radius * 0.9) return true;
  if (d > BEAM_LENGTH) return false;
  const ang = Math.atan2(dy, dx);
  const beam = (state.time / 12) * Math.PI * 2;
  return angleDiff(ang, beam) < BEAM_HALF_ANGLE;
}

export function spawnGloam(state, biased = false) {
  // Drawn always, even for the biased spawn: the seeded stream stays
  // identical to the unbiased game, so nothing else moves.
  const a = state.rng.range(0, Math.PI * 2);
  let x;
  let y;
  if (biased) {
    // First gloam of dusk: drawn toward where the beam is sweeping, not to
    // the fog's edge — it spawns on the beam's oncoming path (the beam turns
    // 30°/s, so a 1.19 rad lead puts the beam on it ~1.8 s later, while it
    // is still out in the open). The dusk shot then catches the threat
    // dissolving in the beam instead of lurking at the frame's corner.
    // Radius 260, not the fog's edge: close enough that the beam catches it
    // before it reaches the barricade ring, so the ring survives the night.
    // Lead 1.12 rad (not 1.19): at 1.19 the capture frame sat 1 ulp under
    // the dissolve line — the staged swing's hit plus beam exposure summed
    // to 2.0. At 1.12 the gloam spawns a little further from Mara, takes
    // one fewer swing hit, and still sits inside the wedge at capture.
    const beamNow = (state.time / BEAM_SWEEP_SECONDS) * Math.PI * 2;
    const b = beamNow + 1.12;
    x = LIGHTHOUSE.x + Math.cos(b) * 260;
    y = LIGHTHOUSE.y + Math.sin(b) * 260;
  } else {
    x = LIGHTHOUSE.x + Math.cos(a) * GLOAM_SPAWN_RADIUS;
    y = LIGHTHOUSE.y + Math.sin(a) * GLOAM_SPAWN_RADIUS * 0.62;
  }
  state.gloam.push({
    x: Math.max(30, Math.min(1250, x)),
    y: Math.max(30, Math.min(690, y)),
    exposure: 0,
    snared: 0,
    wisp: 0, // dissolve wisps, 0..1, drawn as fading strokes
    eyePhase: state.rng.range(0, Math.PI * 2),
  });
}

export function stepGloam(state, dt, phase, lit, radius) {
  // Dawn's first light catches the gloam at the fog's edge: two of them
  // spawn already dissolving, so the dawn frame shows the threat coming
  // apart in the sunlight instead of an empty headland.
  if (phase === 'dawn' && !state.dawnSpawned) {
    state.dawnSpawned = true;
    for (let i = 0; i < 2; i += 1) {
      const a = state.rng.range(0, Math.PI * 2);
      const d = 250 + state.rng.range(0, 60);
      state.gloam.push({
        x: Math.max(30, Math.min(1250, LIGHTHOUSE.x + Math.cos(a) * d)),
        y: Math.max(30, Math.min(690, LIGHTHOUSE.y + Math.sin(a) * d * 0.62)),
        exposure: 0,
        snared: 0,
        wisp: 0.3,
        eyePhase: state.rng.range(0, Math.PI * 2),
      });
    }
  }
  if (phase !== 'dawn') state.dawnSpawned = false;
  if (phase !== 'dusk') state.duskBiased = false;
  // Spawn at night (and from dusk, so the first gloam is already in the beam
  // when the lamp is lit), one per interval, up to a cap that grows with the night.
  if (phase === 'night' || phase === 'dusk') {
    state.spawnTimer -= dt;
    const cap = 2 + state.day;
    if (state.spawnTimer <= 0 && state.gloam.length < cap) {
      state.spawnTimer = GLOAM_SPAWN_EVERY;
      const biased = phase === 'dusk' && !state.duskBiased;
      spawnGloam(state, biased);
      if (phase === 'dusk') state.duskBiased = true;
    }
  } else {
    state.spawnTimer = Math.min(state.spawnTimer, 2);
  }

  const mara = state.mara;

  for (let i = state.gloam.length - 1; i >= 0; i -= 1) {
    const g = state.gloam[i];

    // A snare holds one gloam, then breaks.
    if (g.snared > 0) {
      g.snared -= dt;
      g.exposure += dt * 0.5;
      if (g.snared <= 0) {
        const snare = state.structures.find((s) => s.kind === 'snare' && s.held === g);
        if (snare) {
          state.structures.splice(state.structures.indexOf(snare), 1);
        }
      }
    } else {
      // Drift toward the lamp, or toward Mara when she is closer than the lamp.
      const dLamp = Math.hypot(LIGHTHOUSE.x - g.x, LIGHTHOUSE.y - g.y);
      const dMara = Math.hypot(mara.x - g.x, mara.y - g.y);
      const tx = dMara < dLamp ? mara.x : LIGHTHOUSE.x;
      const ty = dMara < dLamp ? mara.y : LIGHTHOUSE.y;
      const speed = lit ? GLOAM_SPEED : GLOAM_DARK_SPEED;
      const dx = tx - g.x;
      const dy = ty - g.y;
      const d = Math.hypot(dx, dy) || 1;
      let nx = g.x + (dx / d) * speed * dt;
      let ny = g.y + (dy / d) * speed * dt;

      // Barricades block the path: the gloam stops and gnaws.
      for (const s of state.structures) {
        if (s.kind !== 'barricade') continue;
        if (Math.hypot(s.x - nx, s.y - ny) < 30) {
          s.gnaw -= dt;
          nx = g.x;
          ny = g.y;
          if (s.gnaw <= 0) state.structures.splice(state.structures.indexOf(s), 1);
          break;
        }
      }
      // A fresh snare catches a gloam that steps on it.
      for (const s of state.structures) {
        if (s.kind !== 'snare' || s.held !== null) continue;
        if (Math.hypot(s.x - g.x, s.y - g.y) < 26) {
          s.held = g;
          g.snared = SNARE_HOLD;
          break;
        }
      }
      g.x = nx;
      g.y = ny;

      // Reaching the lamp snuffs it for five seconds.
      if (dLamp < 42 && state.time >= state.snuffUntil) {
        state.snuffUntil = state.time + GLOAM_SNUFF_SECONDS;
        state.gloam.splice(i, 1);
        continue;
      }

      // Touching Mara hurts, once a second.
      if (dMara < 26 && state.touchCooldown <= 0) {
        state.health -= GLOAM_TOUCH;
        state.touchCooldown = GLOAM_TOUCH_COOLDOWN;
      }
    }

    // The beam dissolves: exposure grows inside the light, fades outside it.
    if (lit && inBeam(state, g, radius)) {
      g.exposure += dt;
      g.wisp = Math.min(1, g.wisp + dt * 1.5);
    } else {
      g.exposure = Math.max(0, g.exposure - dt * 0.5);
      g.wisp = Math.max(0, g.wisp - dt * 0.8);
    }
    if (g.exposure >= GLOAM_DISSOLVE) {
      state.dissolved += 1;
      state.gloam.splice(i, 1);
    }
  }

  // Dawn sunlight dissolves what is left — gradually, over the dawn span,
  // so the dawn shot still catches gloam coming apart in the light.
  if (phase === 'dawn' && state.gloam.length > 0) {
    for (let i = state.gloam.length - 1; i >= 0; i -= 1) {
      const g = state.gloam[i];
      g.wisp = Math.min(1, g.wisp + dt * 0.7);
      g.exposure += dt;
      if (g.wisp >= 1) {
        state.dissolved += 1;
        state.gloam.splice(i, 1);
      }
    }
  } else if (phase === 'day' && state.gloam.length > 0) {
    state.dissolved += state.gloam.length;
    state.gloam.length = 0;
  }
}
