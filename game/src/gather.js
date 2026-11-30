// Gathering: what the shore, the cliff and the wreck give back, and what
// Mara eats. One E press gathers one unit from the nearest node in reach.
import { BARREL_CANS, BARREL_OIL, BERRY_FOOD, HUNGER_MAX, OIL_MAX, STACK_CAP } from './config.js';

const REACH = 52;

function nearestNode(state) {
  let best = null;
  let bestD = REACH;
  for (const node of state.nodes) {
    if (node.amount <= 0) continue;
    const d = Math.hypot(node.x - state.mara.x, node.y - state.mara.y);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

export { nearestNode };

function addItem(state, name, count) {
  state.inventory[name] = Math.min(STACK_CAP, (state.inventory[name] ?? 0) + count);
}

export function tryGather(state) {
  if (state.gatherCooldown > 0) return false;
  const node = nearestNode(state);
  if (node === null) return false;
  state.gatherCooldown = 0.4;
  node.amount -= 1;
  if (node.kind === 'driftwood') addItem(state, 'driftwood', 1);
  else if (node.kind === 'barrel') {
    state.oil = Math.min(OIL_MAX, state.oil + BARREL_OIL);
    addItem(state, 'oil', BARREL_CANS);
    addItem(state, 'scrap', 1);
  } else if (node.kind === 'berries') addItem(state, 'berries', 1);
  else if (node.kind === 'wreck') {
    addItem(state, 'scrap', 1);
    addItem(state, 'rope', 1);
  } else if (node.kind === 'stone') addItem(state, 'stone', 1);
  else if (node.kind === 'glass') addItem(state, 'glass', 1);
  return true;
}

export function eatBerries(state) {
  if ((state.inventory.berries ?? 0) <= 0) return false;
  if (state.hunger >= HUNGER_MAX) return false;
  state.inventory.berries -= 1;
  state.hunger = Math.min(HUNGER_MAX, state.hunger + BERRY_FOOD);
  return true;
}
