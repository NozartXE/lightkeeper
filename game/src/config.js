// LIGHTKEEPER — The Last Lamp of Greyhook. All tuning numbers are the locked
// build spec (samples.md); only ±20% tuning on playtest evidence is allowed.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const DAY_LENGTH = 75; // seconds of day
export const NIGHT_LENGTH = 75; // seconds of night
export const CYCLE = DAY_LENGTH + NIGHT_LENGTH; // 150 s full cycle
export const DUSK_SPAN = 5; // last seconds of day read as dusk
export const DAWN_SPAN = 5; // last seconds of night read as dawn
export const MARA_SPEED = 150; // px per second
export const MARA_RADIUS = 14;

export const HEALTH_MAX = 100;
export const HUNGER_MAX = 100;
export const OIL_MAX = 100;
export const OIL_START = 45; // the lamp burned all last night; the tank is half full
export const OIL_BURN = 1; // gauge points burned per night-second
export const BARREL_OIL = 15; // gauge points from one washed-up oil barrel
export const BARREL_CANS = 2; // oil cans a barrel also yields for the wick upgrade

export const LIGHT_BASE = 120; // night light radius at zero oil
export const LIGHT_PER_OIL = 2; // radius grows 2 px per gauge point
export const LENS_BONUS = 60; // +radius per lens tier (2 tiers)
export const WICK_CUT = 0.25; // burn cut per wick tier (2 tiers)
export const STOKE_COST = 10; // gauge oil spent by one stoke (F)
export const STOKE_BONUS = 25; // temporary radius from one stoke
export const STOKE_DECAY = 4; // stoke bonus lost per second
export const RADIUS_CAP = 320;

export const GLOAM_SPAWN_EVERY = 12; // seconds between spawns at night
export const GLOAM_SPEED = 28; // px/s toward the lamp
export const GLOAM_DARK_SPEED = 42; // px/s while the lamp is dark
export const GLOAM_DISSOLVE = 2; // seconds of beam exposure to dissolve
export const GLOAM_SNUFF_SECONDS = 5; // lamp dark after a gloam reaches it
export const GLOAM_TOUCH = 8; // health lost per touch
export const GLOAM_TOUCH_COOLDOWN = 1; // seconds between touches
export const GLOAM_SPAWN_RADIUS = 560; // spawn distance from the lighthouse

export const SWING_ARC = (100 * Math.PI) / 180;
export const SWING_TIME = 0.35; // seconds a swing lasts
export const SWING_RANGE = 74;
export const SWING_KNOCKBACK = 46;

export const HUNGER_DAY = 1 / 1.2; // hunger drained per second by day
export const HUNGER_NIGHT = 1 / 0.8; // ... by night / in fog
export const BERRY_FOOD = 25;
export const STARVE_DPS = 2; // health lost per second at hunger 0
export const REGEN_DPS = 1; // health regained per second in the cottage, lamp lit
export const RAIN_DPS = 1 / 5; // health lost per second in open rain (night 3+)

// Fixed places on the headland (top-down, 1280x720).
export const LIGHTHOUSE = { x: 640, y: 190 };
export const COTTAGE = { x: 640, y: 322 };
export const COTTAGE_DOOR = { x: 640, y: 384 };
export const SHED = { x: 992, y: 298 };
export const BERRY_CLIFF = { x: 150, y: 360 }; // west cliff bushes
export const SHORE_Y = 600; // the south shore band where driftwood washes up
export const WRECK = { x: 1060, y: 602 }; // wreck planks, south-east

export const COSTS = {
  barricade: { driftwood: 3, rope: 1 },
  snare: { rope: 2, scrap: 1 },
  lens: { glass: 5, scrap: 3 },
  wick: { oil: 3, scrap: 2 },
  repair: { driftwood: 4 },
};
// Barricades hold a gloam back while it gnaws; snares hold one gloam, then break.
export const BARRICADE_GNAW = 20; // seconds of gnawing a barricade survives
export const SNARE_HOLD = 6; // seconds a snare holds one gloam

export const SLOT_NAMES = ['driftwood', 'oil', 'berries', 'scrap', 'rope', 'stone', 'glass', 'bandage'];
export const STACK_CAP = 99;
export const HOTBAR_KEYS = ['1', '2', '3', '4'];

// Beam: one full sweep every 12 s, wedge half-angle 14 degrees.
export const BEAM_SWEEP_SECONDS = 12;
export const BEAM_HALF_ANGLE = (14 * Math.PI) / 180;
export const BEAM_LENGTH = 560;
