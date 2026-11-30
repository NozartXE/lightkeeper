// Building: barricades and snares on the headland, lamp upgrades in the menu.
// Built things use the fresh-wood palette with rope lashings, so they read as
// player-made against the grey rock.
import { COSTS } from './config.js';

const MENU_ORDER = ['barricade', 'snare', 'lens', 'wick', 'repair'];

export function menuItems() {
  return MENU_ORDER;
}

function canAfford(state, cost) {
  for (const [name, count] of Object.entries(cost)) {
    if ((state.inventory[name] ?? 0) < count) return false;
  }
  return true;
}

function pay(state, cost) {
  for (const [name, count] of Object.entries(cost)) {
    state.inventory[name] -= count;
  }
}

// Place a barricade or a snare just ahead of Mara, facing where she faces.
export function tryBuild(state, kind) {
  const cost = COSTS[kind];
  if (cost === undefined) return false;
  if (!canAfford(state, cost)) return false;
  const mara = state.mara;
  const x = mara.x + Math.cos(mara.dir) * 34;
  const y = mara.y + Math.sin(mara.dir) * 34;
  if (x < 50 || x > 1230 || y < 50 || y > 690) return false;
  pay(state, cost);
  if (kind === 'barricade') {
    state.structures.push({ kind: 'barricade', x, y, gnaw: 20 });
  } else {
    state.structures.push({ kind: 'snare', x, y, held: null });
  }
  state.builds += 1;
  return true;
}

// Lens (+60 radius), wick (−25% burn) and cottage repair are one-time upgrades.
export function applyUpgrade(state, kind) {
  if (kind === 'lens') {
    if (state.lensTier >= 2) return false;
    if (!canAfford(state, COSTS.lens)) return false;
    pay(state, COSTS.lens);
    state.lensTier += 1;
    state.builds += 1;
    return true;
  }
  if (kind === 'wick') {
    if (state.wickTier >= 2) return false;
    if (!canAfford(state, COSTS.wick)) return false;
    pay(state, COSTS.wick);
    state.wickTier += 1;
    state.builds += 1;
    return true;
  }
  if (kind === 'repair') {
    if (state.repaired) return false;
    if (!canAfford(state, COSTS.repair)) return false;
    pay(state, COSTS.repair);
    state.repaired = true;
    state.builds += 1;
    return true;
  }
  return false;
}
