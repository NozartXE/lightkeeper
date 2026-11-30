# LIGHTKEEPER — The Last Lamp of Greyhook

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/NozartXE/lightkeeper/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/NozartXE/lightkeeper/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

You are Mara Voss, keeper of Greyhook Light. The fog brings things that hate
the light. Keep the lamp burning, keep the oil coming, and do not let the
dark reach the door.

A complete survival game in a desktop browser, from static files, no network:
a character on a world with day and night, health and hunger readouts, a small
inventory, something gathered and something built, and a threat on screen.

## How it plays

- **Day (75 s):** gather driftwood, oil barrels, berries, scrap, rope, stone
  and sea glass on the headland. Build barricades, snares and lamp upgrades.
- **Night (75 s):** the lamp is everything — a sweeping beam and a pool of
  light. Oil burns while the lamp is lit; the light radius shrinks as the oil
  falls. Gloam drift in from the fog and dissolve in the light.
- **The trade-off:** spend oil to buy light. `F` stokes the lamp (−10 oil,
  +25 radius). A gloam that reaches the lamp snuffs it for 5 s.

## Controls

WASD move · mouse click lantern swing / interact · E gather · B build menu ·
Q eat berries · F stoke lamp · 1–4 hotbar · P pause · R restart.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## Build the hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library. Run it twice: the output
is byte-identical.
