// The screenshot scenes behind ?shot=night|day|dusk|dawn. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (walk to the nearest node of the kind it needs,
// gather, build what the shot needs, wait out the clock, swing at any gloam
// that comes close), so the frame is what a short game really looks like and
// the same seed always gives the same frame. The cover is the night shot:
// the thumbnail gate runs against it first.
import { COTTAGE_DOOR, STEP } from './config.js';
import { emptyCommand } from './input.js';
import { nearestNode } from './gather.js';
import { phaseAt, stepWorld } from './world.js';

const MENU_KINDS = ['barricade', 'snare', 'lens', 'wick', 'repair'];

// One autopilot goal: a small state machine that returns a command each step
// and reports when it is done.
function moveGoal(x, y, timeoutSeconds) {
  let waited = 0;
  return {
    run(state) {
      const cmd = emptyCommand();
      const dx = x - state.mara.x;
      const dy = y - state.mara.y;
      const d = Math.hypot(dx, dy);
      if (d < 16 || waited > timeoutSeconds) return { command: cmd, done: true };
      waited += STEP;
      cmd.moveX = dx / d;
      cmd.moveY = dy / d;
      return { command: cmd, done: false };
    },
  };
}

function nearestNodeOf(state, kind) {
  let best = null;
  let bestD = Infinity;
  for (const node of state.nodes) {
    if (node.kind !== kind || node.amount <= 0) continue;
    const d = Math.hypot(node.x - state.mara.x, node.y - state.mara.y);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

function gatherGoal(kind, count, until = Infinity) {
  let presses = 0;
  return {
    run(state) {
      const cmd = emptyCommand();
      const node = nearestNodeOf(state, kind);
      if (node === null || presses >= count || state.time >= until) return { command: cmd, done: true };
      const d = Math.hypot(node.x - state.mara.x, node.y - state.mara.y);
      if (d > 46) {
        cmd.moveX = (node.x - state.mara.x) / d;
        cmd.moveY = (node.y - state.mara.y) / d;
        return { command: cmd, done: false };
      }
      // E gathers the NEAREST node, whatever it is: only press it when the
      // target node is the nearest one, or a barrel standing next to the
      // driftwood gets gathered by mistake. Stand on the node to be sure.
      if (nearestNode(state) !== node) {
        if (d > 8) {
          cmd.moveX = (node.x - state.mara.x) / d;
          cmd.moveY = (node.y - state.mara.y) / d;
        }
        return { command: cmd, done: false };
      }
      // One push is one gather: the world applies it on this step, so
      // counting pushes counts gathers exactly.
      if (state.gatherCooldown <= 0) {
        cmd.actions.push('gather');
        presses += 1;
      }
      return { command: cmd, done: false };
    },
  };
}

function buildGoal(kind, px, py, until = Infinity) {
  const index = MENU_KINDS.indexOf(kind);
  let placed = false;
  let before = -1;
  return {
    run(state) {
      const cmd = emptyCommand();
      if (state.time >= until && !placed) return { command: cmd, done: true };
      if (placed) {
        // Close the menu after placing: a click while the menu is open
        // places a build, so a menu left open turns every later swing
        // into a build the autopilot never asked for.
        if (state.menuOpen) {
          cmd.actions.push('menu');
          return { command: cmd, done: false };
        }
        return { command: cmd, done: true };
      }
      if (!state.menuOpen) {
        cmd.actions.push('menu');
        return { command: cmd, done: false };
      }
      if (state.menuIndex !== index) {
        cmd.actions.push(`select:${index}`);
        return { command: cmd, done: false };
      }
      // Stand off the placement point, face it, and click to place.
      const d = Math.hypot(px - state.mara.x, py - state.mara.y);
      if (d > 40) {
        cmd.moveX = (px - state.mara.x) / d;
        cmd.moveY = (py - state.mara.y) / d;
        return { command: cmd, done: false };
      }
      // Stand off the placement point, face it, and click to place. The
      // placement is confirmed on the NEXT step, after the world applies the
      // click — pushing twice would pay twice.
      const countNow = () => (kind === 'lens' ? state.lensTier : kind === 'wick' ? state.wickTier : state.structures.length);
      if (before === -1) before = countNow();
      else if (countNow() > before) {
        placed = true;
        return { command: cmd, done: true };
      }
      cmd.mouseX = px;
      cmd.mouseY = py;
      cmd.actions.push('swing'); // a click while the menu is open places the build
      return { command: cmd, done: false };
    },
  };
}

function waitGoal(until, defend, swingAt) {
  let swung = false;
  return {
    run(state) {
      const cmd = emptyCommand();
      if (state.time >= until) return { command: cmd, done: true };
      if (defend) defendStep(state, cmd);
      // One timed swing, so the capture catches Mara mid-swing: the combat
      // verb must be visible in the frame, not just in the rules.
      if (swingAt !== undefined && !swung && state.time >= swingAt) {
        swung = true;
        let nearest = null;
        let nearestD = Infinity;
        for (const g of state.gloam) {
          const d = Math.hypot(g.x - state.mara.x, g.y - state.mara.y);
          if (d < nearestD) {
            nearestD = d;
            nearest = g;
          }
        }
        if (nearest !== null) {
          cmd.mouseX = nearest.x;
          cmd.mouseY = nearest.y;
          cmd.actions.push('swing');
        }
      }
      return { command: cmd, done: false };
    },
  };
}

function openMenuGoal() {
  return {
    run(state) {
      const cmd = emptyCommand();
      if (state.menuOpen) return { command: cmd, done: true };
      cmd.actions.push('menu');
      return { command: cmd, done: false };
    },
  };
}

// Night defence: swing at the nearest gloam in reach, drift back to the
// cottage door when nothing is close, eat when hungry. A menu left open
// turns a swing into a build, so close it first.
function defendStep(state, cmd) {
  if (state.menuOpen) {
    cmd.actions.push('menu');
    return;
  }
  if (state.hunger < 40 && (state.inventory.berries ?? 0) > 0) cmd.actions.push('eat');
  let nearest = null;
  let nearestD = 110;
  for (const g of state.gloam) {
    const d = Math.hypot(g.x - state.mara.x, g.y - state.mara.y);
    if (d < nearestD) {
      nearestD = d;
      nearest = g;
    }
  }
  if (nearest !== null) {
    cmd.mouseX = nearest.x;
    cmd.mouseY = nearest.y;
    if (state.mara.swingT <= 0) cmd.actions.push('swing');
    return;
  }
  const dDoor = Math.hypot(COTTAGE_DOOR.x - state.mara.x, COTTAGE_DOOR.y - state.mara.y);
  if (dDoor > 24) {
    cmd.moveX = (COTTAGE_DOOR.x - state.mara.x) / dDoor;
    cmd.moveY = (COTTAGE_DOOR.y - state.mara.y) / dDoor;
  }
}

// One day of the routine: gather, upgrade, build, then hold the door.
// Everything carries the day's cutoff: gathering stops 5 s before dusk so
// Mara is at the door when the lamp is lit, never out on the shore at night.
function dayRoutine(day) {
  const dayStart = (day - 1) * 150;
  const cutoff = dayStart + 70;
  const goals = [
    gatherGoal('driftwood', 4, cutoff),
    gatherGoal('barrel', 3, cutoff), // three barrels: the lamp must hold oil into dawn (R3)
    gatherGoal('glass', 3, cutoff),
    gatherGoal('wreck', 2, cutoff),
    gatherGoal('berries', 8, cutoff), // R4: was 4 — the R3 dawn frame showed HUNGER 0 because the berries ran out in night 2; 8/day (bushes hold 9) keeps the autopilot fed through night 3, so the payoff frame shows a fed keeper
  ];
  if (day === 1) goals.push(buildGoal('wick', 700, 470, cutoff));
  if (day === 2) goals.push(buildGoal('lens', 700, 470, cutoff));
  const ring = [[560, 470], [720, 470], [600, 540], [680, 540]];
  if (day <= 2) goals.push(buildGoal('barricade', ring[day - 1][0], ring[day - 1][1], cutoff));
  if (day === 3) {
    goals.push(buildGoal('barricade', ring[2][0], ring[2][1], cutoff));
    goals.push(buildGoal('barricade', ring[3][0], ring[3][1], cutoff));
  }
  goals.push(moveGoal(COTTAGE_DOOR.x, COTTAGE_DOOR.y, 12));
  return goals;
}

function nightRoutine(day) {
  // Wait past the cycle wrap, so the next day's nodes have refilled before
  // the next routine starts gathering (a routine that starts at 147 finds
  // yesterday's empty barrels and gathers nothing).
  return [waitGoal(day * 150 + 1, true)];
}

function scriptFor(name) {
  if (name === 'day') {
    return [
      gatherGoal('driftwood', 2, 30),
      gatherGoal('barrel', 1, 30),
      // R4 (c): stage the berry-picking action — Mara walks to the west
      // cliff bushes, gathers twice, and ends standing beside the middle
      // bush (147,366) with the build menu open, so the frame shows the
      // gather verb, not just a berry count in the inventory.
      gatherGoal('berries', 2, 55),
      moveGoal(196, 366, 10),
      openMenuGoal(),
      waitGoal(35, false),
    ];
  }
  if (name === 'dusk') {
    return [
      gatherGoal('driftwood', 3, 65),
      buildGoal('barricade', 600, 470, 68),
      moveGoal(COTTAGE_DOOR.x, COTTAGE_DOOR.y, 12),
      // The swing fires 0.15 s before the capture, so the gold arc is
      // mid-sweep in the frame (swing lasts 0.35 s).
      waitGoal(74.5, true, 74.35),
    ];
  }
  if (name === 'dawn') {
    const goals = [];
    for (let day = 1; day <= 2; day += 1) {
      goals.push(...dayRoutine(day));
      goals.push(...nightRoutine(day));
    }
    goals.push(...dayRoutine(3));
    // Night 3's dawn is the shot: the banner is up in the last 5 s of the
    // cycle, and the gloam are still coming apart in the sunlight a second
    // into dawn, so the capture lands at 446, inside the dawn span.
    goals.push(waitGoal(446, true));
    return goals;
  }
  // Default: the night cover.
  return [
    gatherGoal('driftwood', 3, 65),
    gatherGoal('barrel', 2, 65),
    gatherGoal('berries', 3, 65),
    buildGoal('barricade', 600, 470, 68),
    gatherGoal('wreck', 2, 68),
    buildGoal('snare', 725, 154, 70), // R4 (d): was (690,430) — that snare never caught anything (probe: 0 catches in night/dusk). The cover gloam walks a straight line from its (1073,30) spawn to the lamp through (723,159); a snare there catches it ~132.4, 0.1 s before the 132.5 capture, exposure ~1.7 < 2.0 so it survives held. Target is +5 px along Mara's approach so the 34 px-ahead placement lands on the path.
    moveGoal(COTTAGE_DOOR.x, COTTAGE_DOOR.y, 12),
    // 132.5 s: the 118 s gloam is ~111 px out, inside the light pool and
    // mid-dissolve (wisp full, exposure ~1.7 of 2 — it dissolves at ~132.8),
    // while the gauge reads LOW (oil ~17). Capturing at 132 left it at the
    // pool's rim; 132.5 puts the threat inside the pool at thumbnail size.
    waitGoal(132.5, true),
  ];
}

// Play the named scene forward from a fresh world and return what to draw.
// `trace`, when given, collects a snapshot every 5 s for tuning the autopilot.
export function stageShot(name, state, trace) {
  const goals = scriptFor(name);
  let goalIndex = 0;
  let lastTrace = -1;
  const limit = name === 'dawn' ? 450 / STEP : name === 'night' ? 136 / STEP : name === 'dusk' ? 78 / STEP : 40 / STEP;
  for (let step = 0; step < limit; step += 1) {
    if (state.over) break;
    let command = emptyCommand();
    if (goalIndex < goals.length) {
      const result = goals[goalIndex].run(state);
      command = result.command;
      if (result.done) goalIndex += 1;
    }
    // Eat whenever hungry and able: starvation, not the gloam, is what kills
    // a keeper who forgets to eat.
    if (state.hunger < 50 && (state.inventory.berries ?? 0) > 0 && !command.actions.includes('eat')) {
      command.actions.push('eat');
    }
    stepWorld(state, STEP, command);
    if (trace && Math.floor(state.time / 1) !== lastTrace) {
      lastTrace = Math.floor(state.time / 1);
      trace.push({
        t: Number(state.time.toFixed(1)),
        goal: goalIndex,
        hp: Math.round(state.health),
        hunger: Math.round(state.hunger),
        oil: Math.round(state.oil),
        gloam: state.gloam.length,
        struct: state.structures.length,
        inv: { ...state.inventory },
        // R4 (d) tuning: how many gloam are snared right now, and where.
        snared: state.gloam.filter((g) => g.snared > 0).length,
        snareHeld: state.structures.filter((s) => s.kind === 'snare' && s.held !== null).map((s) => ({ x: Math.round(s.x), y: Math.round(s.y), hx: Math.round(s.held.x), hy: Math.round(s.held.y) })),
        gloamPos: state.gloam.map((g) => ({ x: Math.round(g.x), y: Math.round(g.y), sn: +g.snared.toFixed(1), ex: +g.exposure.toFixed(2) })),
      });
    }
    if (goalIndex >= goals.length) break;
  }
  return {
    screen: state.over ? 'over' : 'play',
    diag: {
      shot: name,
      time: Number(state.time.toFixed(1)),
      day: state.day,
      phase: phaseAt(state.time),
      health: Math.round(state.health),
      hunger: Math.round(state.hunger),
      oil: Math.round(state.oil),
      gloam: state.gloam.length,
      dissolved: state.dissolved,
      structures: state.structures.length,
      lensTier: state.lensTier,
      wickTier: state.wickTier,
      over: state.over,
      overReason: state.overReason,
      inventory: { ...state.inventory },
      score: state.nightsSurvived * 100 + state.dissolved * 25 + state.builds * 10,
    },
  };
}
