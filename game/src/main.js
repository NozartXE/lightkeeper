// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and game over.
//
// ?seed=N fixes the world. ?shot=night|day|dusk|dawn (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, stepWorld } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { drawHUD } from './hud.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

function draw(stateToDraw, screen) {
  renderer.draw(stateToDraw, screen);
  if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
    const ctx = canvas.getContext('2d');
    drawHUD(ctx, stateToDraw);
  }
}

function runShot(name) {
  const scene = stageShot(name, state);
  window.__shotDiag = scene.diag;
  let painted = 0;
  function paint() {
    draw(state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    // A fresh world for a fresh run; the seed stays the same, so the headland
    // is the same headland every time.
    const fresh = createWorld(seed);
    Object.keys(state).forEach((key) => delete state[key]);
    Object.assign(state, fresh);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Keep the lamp burning.');
    audio.unlock();
  }

  canvas.addEventListener('mousedown', () => {
    if (screen === SCREEN_TITLE) startGame();
  });

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    if (screen === SCREEN_PLAY) {
      const command = input.readCommand();
      if (command.actions.includes('pause')) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (command.actions.includes('restart')) {
        startGame();
      } else {
        accumulator += elapsed;
        while (accumulator >= STEP) {
          stepWorld(state, STEP, command);
          accumulator -= STEP;
          if (state.over) {
            screen = SCREEN_OVER;
            announce(state.overReason === 'dark' ? 'The fog took the headland.' : 'The light went out.');
            audio.bell();
            break;
          }
        }
        if (command.actions.includes('gather')) audio.pickup();
        if (command.actions.includes('build')) audio.build();
      }
    } else if (screen === SCREEN_PAUSED) {
      const command = input.readCommand();
      if (command.actions.includes('pause') || command.actions.includes('restart')) {
        screen = SCREEN_PLAY;
        last = performance.now();
        announce('Playing.');
      }
    } else if (screen === SCREEN_OVER) {
      const command = input.readCommand();
      if (command.actions.includes('restart')) startGame();
    } else {
      input.readCommand();
    }
    draw(state, screen);
    requestAnimationFrame(frame);
  }

  announce('Lightkeeper. Click to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
