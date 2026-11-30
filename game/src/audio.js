// Procedural WebAudio: wind, the lamp's hum, the bell, gloam hiss, pickup
// blips. No samples, no network. The noise buffer is seeded, like every
// other random choice in the game. Everything is guarded: in a headless shot
// run there is no audio context at all, and the game plays silently.
import { createRandom } from './random.js';
export function createAudio() {
  let context = null;
  let master = null;
  let wind = null;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.12;
      master.connect(context.destination);
      // Wind: looped filtered noise, quiet under everything.
      const length = context.sampleRate * 2;
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      const noiseRng = createRandom(4242);
      for (let i = 0; i < length; i += 1) data[i] = noiseRng.next() * 2 - 1;
      const noise = context.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      wind = context.createGain();
      wind.gain.value = 0.05;
      noise.connect(filter);
      filter.connect(wind);
      wind.connect(master);
      noise.start();
      return true;
    } catch {
      return false;
    }
  }

  function blip(freq, seconds, type, gainValue) {
    if (!ensure()) return;
    try {
      const osc = context.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      const gain = context.createGain();
      gain.gain.setValueAtTime(gainValue, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + seconds);
      osc.connect(gain);
      gain.connect(master);
      osc.start();
      osc.stop(context.currentTime + seconds);
    } catch {
      // Audio is decoration; a failure never touches the game.
    }
  }

  return {
    unlock() {
      ensure();
    },
    pickup() {
      blip(660, 0.12, 'sine', 0.25);
    },
    build() {
      blip(220, 0.18, 'triangle', 0.3);
      blip(330, 0.22, 'triangle', 0.2);
    },
    dissolve() {
      blip(880, 0.4, 'sine', 0.18);
    },
    hurt() {
      blip(110, 0.25, 'sawtooth', 0.3);
    },
    bell() {
      blip(523, 1.2, 'sine', 0.3);
      blip(784, 1.0, 'sine', 0.15);
    },
    setNight(isNight) {
      if (wind) wind.gain.value = isNight ? 0.09 : 0.04;
    },
  };
}
