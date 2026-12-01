// The world: one fixed headland, one fixed clock, one fixed seed. Every rule
// the spec locks lives here or in the helpers it calls; the renderer only
// paints this state, and the shots only steer it.
import {
  BERRY_FOOD, COTTAGE, COTTAGE_DOOR, CYCLE, DAWN_SPAN, DAY_LENGTH,
  DUSK_SPAN, GLOAM_SPAWN_EVERY, GLOAM_TOUCH, GLOAM_TOUCH_COOLDOWN, HEALTH_MAX, HUNGER_DAY,
  HUNGER_MAX, HUNGER_NIGHT, LIGHTHOUSE, MARA_RADIUS, MARA_SPEED,
  NIGHT_LENGTH, OIL_BURN, OIL_MAX, OIL_START, RAIN_DPS, REGEN_DPS,
  STARVE_DPS, STOKE_BONUS, STOKE_COST, STOKE_DECAY, SWING_ARC,
  SWING_KNOCKBACK, SWING_RANGE, SWING_TIME, VIEW, WICK_CUT,
} from './config.js';
import { createRandom } from './random.js';
import { tryGather, eatBerries } from './gather.js';
import { tryBuild, applyUpgrade } from './build.js';
import { stepGloam, spawnGloam } from './gloam.js';

export const PHASE_DAY = 'day';
export const PHASE_DUSK = 'dusk';
export const PHASE_NIGHT = 'night';
export const PHASE_DAWN = 'dawn';

export function phaseAt(time) {
  const t = time % CYCLE;
  if (t < DAY_LENGTH - DUSK_SPAN) return PHASE_DAY;
  if (t < DAY_LENGTH) return PHASE_DUSK;
  if (t < DAY_LENGTH + NIGHT_LENGTH - DAWN_SPAN) return PHASE_NIGHT;
  return PHASE_DAWN;
}

// Game clock: the cycle starts at dawn, 06:00; 150 sim-seconds are one full day.
export function clockAt(time) {
  const minutes = 6 * 60 + Math.floor(time * 9.6);
  const hh = Math.floor(minutes / 60) % 24;
  const mm = minutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function lightRadius(state) {
  if (state.oil <= 0) return 0;
  const base = 120 + 2 * state.oil + 60 * state.lensTier + state.stokeBoost;
  return Math.min(320, base);
}

function freshNodes(rng) {
  const nodes = [];
  // Driftwood along the south shore.
  for (let i = 0; i < 4; i += 1) {
    nodes.push({ kind: 'driftwood', x: 250 + rng.range(0, 780), y: 600 + rng.range(0, 60), amount: rng.int(1, 2), max: 2 });
  }
  // Washed-up oil barrels, south shore — three now, so the lamp can still
  // hold oil into dawn (R3: one more barrel a day). The third barrel sits
  // at fixed coordinates so the seeded node layout stays byte-identical.
  for (let i = 0; i < 2; i += 1) {
    nodes.push({ kind: 'barrel', x: 340 + i * 420 + rng.range(-30, 30), y: 625 + rng.range(0, 40), amount: 1, max: 1 });
  }
  nodes.push({ kind: 'barrel', x: 1150, y: 590, amount: 1, max: 1 }); // R4: was (1150,645) — the barrel icon sat on the bottom-right hint text in the day shot (hint baseline y=650, barrel spanned 627–663). At y=590 it clears the text (top ~637) and the inventory row, and stays on the shore band's edge; fixed coords, so the seeded RNG stream is untouched.
  // Berry bushes on the west cliff.
  for (let i = 0; i < 3; i += 1) {
    nodes.push({ kind: 'berries', x: 120 + rng.range(0, 90), y: 300 + i * 55 + rng.range(-12, 12), amount: 3, max: 3 });
  }
  // Wreck planks (scrap + rope), south-east.
  for (let i = 0; i < 2; i += 1) {
    nodes.push({ kind: 'wreck', x: 1020 + i * 60 + rng.range(-15, 15), y: 585 + rng.range(0, 35), amount: 2, max: 2 });
  }
  // Tide rocks (stone) and tide pools (sea glass, three pieces each so one
  // day's gathering can pay for the first lens tier).
  for (let i = 0; i < 3; i += 1) {
    nodes.push({ kind: 'stone', x: 420 + i * 190 + rng.range(-25, 25), y: 665 + rng.range(0, 20), amount: 2, max: 2 });
  }
  for (let i = 0; i < 2; i += 1) {
    nodes.push({ kind: 'glass', x: 300 + i * 580 + rng.range(-20, 20), y: 640 + rng.range(0, 25), amount: 3, max: 3 });
  }
  return nodes;
}

export function createWorld(seed) {
  const rng = createRandom(seed);
  const state = {
    seed,
    rng,
    time: 0,
    day: 1,
    mara: { x: COTTAGE_DOOR.x, y: COTTAGE_DOOR.y, dir: -Math.PI / 2, swingT: 0, swingAngle: 0, moving: false },
    health: HEALTH_MAX,
    hunger: 82,
    oil: OIL_START,
    stokeBoost: 0,
    lensTier: 0,
    wickTier: 0,
    repaired: false,
    inventory: { driftwood: 0, oil: 0, berries: 2, scrap: 0, rope: 1, stone: 0, glass: 0, bandage: 0 },
    nodes: freshNodes(rng),
    structures: [],
    gloam: [],
    dissolved: 0,
    builds: 0,
    snuffUntil: -1,
    touchCooldown: 0,
    gatherCooldown: 0,
    spawnTimer: GLOAM_SPAWN_EVERY,
    dawnSpawned: false,
    duskBiased: false,
    darkSeconds: 0,
    rain: false,
    menuOpen: false,
    menuIndex: 0,
    banner: null,
    bannerUntil: -1,
    lastBannerDay: 0,
    over: false,
    overReason: '',
    nightsSurvived: 0,
    gulls: [],
  };
  // Gulls: five fixed birds circling the headland by day.
  for (let i = 0; i < 5; i += 1) {
    state.gulls.push({ cx: 300 + rng.range(0, 680), cy: 120 + rng.range(0, 260), r: 40 + rng.range(0, 60), a: rng.range(0, Math.PI * 2), speed: 0.25 + rng.range(0, 0.2) });
  }
  state.nodesRefill = () => {
    state.nodes = freshNodes(state.rng);
  };
  return state;
}

function obstaclePush(state) {
  // The lighthouse tower and the cottage walls are solid.
  const blocks = [
    { x: LIGHTHOUSE.x, y: LIGHTHOUSE.y, r: 34 },
    { x: COTTAGE.x, y: COTTAGE.y, r: 46 },
  ];
  for (const block of blocks) {
    const dx = state.mara.x - block.x;
    const dy = state.mara.y - block.y;
    const d = Math.hypot(dx, dy);
    const min = block.r + MARA_RADIUS;
    if (d > 0.001 && d < min) {
      state.mara.x = block.x + (dx / d) * min;
      state.mara.y = block.y + (dy / d) * min;
    }
  }
}

function lampIsLit(state) {
  if (state.oil <= 0) return false;
  if (state.time < state.snuffUntil) return false;
  return true;
}

export function scoreOf(state) {
  return state.nightsSurvived * 100 + state.dissolved * 25 + state.builds * 10;
}

// One fixed step of the real rules. `command` is the input.js command object
// (live play) or the autopilot's equivalent (shots). Returns event flags.
export function stepWorld(state, dt, command) {
  if (state.over) return { over: true };
  const beforeCycle = state.time % CYCLE;
  state.time += dt;
  const afterCycle = state.time % CYCLE;
  const phase = phaseAt(state.time);

  // Dawn of a new day: counter, node refill, rain roll from night 3.
  if (afterCycle < beforeCycle) {
    state.day += 1;
    state.nodesRefill();
    state.rain = state.day >= 3 ? state.rng.next() < 0.4 : false;
    state.darkSeconds = 0;
  }

  // Dawn banner: the night just survived.
  if (phase === PHASE_DAWN && state.banner === null && state.lastBannerDay !== state.day) {
    state.nightsSurvived = state.day;
    state.banner = `NIGHT ${state.nightsSurvived} SURVIVED — THE LIGHT HELD`;
    state.bannerUntil = state.time + DAWN_SPAN;
    state.lastBannerDay = state.day;
  }
  if (state.banner !== null && state.time >= state.bannerUntil) state.banner = null;

  const night = phase === PHASE_NIGHT || phase === PHASE_DAWN;
  const inFog = night;

  // Hunger, oil burn, stoke decay.
  state.hunger = Math.max(0, state.hunger - (inFog ? HUNGER_NIGHT : HUNGER_DAY) * dt);
  if (night && lampIsLit(state)) {
    state.oil = Math.max(0, state.oil - OIL_BURN * (1 - WICK_CUT * state.wickTier) * dt);
  }
  state.stokeBoost = Math.max(0, state.stokeBoost - STOKE_DECAY * dt);
  if (state.gatherCooldown > 0) state.gatherCooldown -= dt;
  if (state.touchCooldown > 0) state.touchCooldown -= dt;

  // Mara moves.
  const mara = state.mara;
  if (command.moveX !== 0 || command.moveY !== 0) {
    const len = Math.hypot(command.moveX, command.moveY) || 1;
    mara.x += (command.moveX / len) * MARA_SPEED * dt;
    mara.y += (command.moveY / len) * MARA_SPEED * dt;
    mara.dir = Math.atan2(command.moveY, command.moveX);
    mara.moving = true;
  } else {
    mara.moving = false;
  }
  mara.x = Math.max(36, Math.min(VIEW.width - 36, mara.x));
  mara.y = Math.max(36, Math.min(VIEW.height - 30, mara.y));
  obstaclePush(state);

  // Swing: a lantern arc that knocks gloam back. While the build menu is open
  // a click places the selected build instead.
  if (mara.swingT > 0) mara.swingT -= dt;
  if (command.actions.includes('swing') && state.menuOpen) {
    const kinds = ['barricade', 'snare', 'lens', 'wick', 'repair'];
    const kind = kinds[state.menuIndex % kinds.length];
    if (kind === 'lens' || kind === 'wick' || kind === 'repair') applyUpgrade(state, kind);
    else tryBuild(state, kind);
  } else if (command.actions.includes('swing') && mara.swingT <= 0) {
    const mx = command.mouseX ?? mara.x + Math.cos(mara.dir) * 60;
    const my = command.mouseY ?? mara.y + Math.sin(mara.dir) * 60;
    mara.swingAngle = Math.atan2(my - mara.y, mx - mara.x);
    mara.swingT = SWING_TIME;
    for (const g of state.gloam) {
      const d = Math.hypot(g.x - mara.x, g.y - mara.y);
      if (d > SWING_RANGE + 14) continue;
      const ang = Math.atan2(g.y - mara.y, g.x - mara.x);
      let diff = Math.abs(ang - mara.swingAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < SWING_ARC / 2) {
        const push = SWING_KNOCKBACK * (1 - d / (SWING_RANGE + 14));
        g.x += Math.cos(ang) * push;
        g.y += Math.sin(ang) * push;
        g.exposure += 0.4; // a solid hit counts toward the dissolve
      }
    }
  }

  if (command.actions.includes('gather')) tryGather(state);
  if (command.actions.includes('eat')) eatBerries(state);
  for (const action of command.actions) {
    if (!action.startsWith('select:')) continue;
    const index = Number.parseInt(action.slice(7), 10);
    if (state.menuOpen) {
      state.menuIndex = index;
    } else if (index === 0) {
      eatBerries(state);
    } else if (index === 1 && (state.inventory.bandage ?? 0) > 0) {
      state.inventory.bandage -= 1;
      state.health = Math.min(HEALTH_MAX, state.health + 30);
    }
  }
  if (command.actions.includes('stoke')) {
    if (state.oil >= STOKE_COST && lampIsLit(state)) {
      state.oil -= STOKE_COST;
      state.stokeBoost = STOKE_BONUS;
    }
  }
  if (command.actions.includes('menu')) {
    state.menuOpen = !state.menuOpen;
    state.menuIndex = 0;
  }
  if (command.actions.includes('build') && state.menuOpen) {
    const kinds = ['barricade', 'snare', 'lens', 'wick', 'repair'];
    const kind = kinds[state.menuIndex % kinds.length];
    if (kind === 'lens' || kind === 'wick' || kind === 'repair') applyUpgrade(state, kind);
    else tryBuild(state, kind);
  }

  // The gloam: spawn, drift, beam, snuff, touch.
  stepGloam(state, dt, phase, lampIsLit(state), lightRadius(state));

  // Starvation, cottage regen, open rain. The door step counts as shelter:
  // it sits just outside the cottage wall, inside the regen radius.
  if (state.hunger <= 0) state.health -= STARVE_DPS * dt;
  const inCottage = Math.hypot(mara.x - COTTAGE.x, mara.y - COTTAGE.y) < 70;
  if (inCottage && night && lampIsLit(state)) state.health = Math.min(HEALTH_MAX, state.health + REGEN_DPS * dt);
  if (state.rain && night && !inCottage) state.health -= RAIN_DPS * dt;

  // Lamp dark a full night: the fog takes the headland.
  if (night && !lampIsLit(state)) {
    state.darkSeconds += dt;
    if (state.darkSeconds >= NIGHT_LENGTH) {
      state.over = true;
      state.overReason = 'dark';
    }
  } else if (!night) {
    state.darkSeconds = 0;
  }

  if (state.health <= 0) {
    state.health = 0;
    state.over = true;
    state.overReason = 'health';
  }
  return { over: state.over };
}

export { lampIsLit };
