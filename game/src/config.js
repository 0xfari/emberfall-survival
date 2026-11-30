// Every tuning number for Emberfall lives here, so a balance change is
// one edit, never a hunt through the game. Times are seconds, distances
// are world pixels, rates are per second unless named.
export const CONFIG = {
  worldWidth: 2600,
  worldHeight: 1800,

  // One full day: dawn, day, dusk, night. Survive 5 nights to win.
  dayLength: 180,
  dawnLength: 12,
  dayLengthDay: 96,
  duskLength: 12,
  nightLength: 60,
  daysToWin: 5,

  playerSpeed: 185,
  playerRadius: 16,
  playerMaxHp: 100,
  playerMaxHunger: 100,
  playerMaxWarmth: 100,

  // Hunger falls slowly by day and faster while running from wolves.
  hungerDrainPerSecond: 0.32,
  hungerDrainSprinting: 0.55,
  starveHpPerSecond: 2.5,

  // Night cold: warmth falls away from heat, health follows at zero.
  warmthDrainNightPerSecond: 4.5,
  warmthRegenNearFirePerSecond: 18,
  coldHpPerSecond: 3,
  fireHealPerSecond: 1.2,
  shelterHealPerSecond: 1.6,

  // Gathering: hits to fell, yield per hit.
  treeHits: 3,
  treeWoodPerHit: 2,
  rockHits: 3,
  rockStonePerHit: 2,
  bushBerries: 3,
  bushRegrowSeconds: 70,
  gatherRange: 64,
  gatherCooldownSeconds: 0.45,

  // Axe: range, damage, swing cooldown. A wolf falls in three swings.
  axeRange: 74,
  axeDamage: 34,
  axeCooldownSeconds: 0.42,

  // Wolves hunt only at night, in a pack that grows with the days.
  wolfSpeed: 132,
  wolfRadius: 15,
  wolfMaxHp: 100,
  wolfBiteDamage: 10,
  wolfBiteCooldownSeconds: 1.1,
  wolfAttackRange: 30,
  wolfSmellRange: 520,
  wolfBasePack: 2,

  // Food values: cooked meat is the prize, raw meat is a last resort.
  foodBerry: 14,
  foodMeatRaw: 10,
  foodMeatCooked: 34,

  // Building recipes and what a building gives back.
  recipes: {
    campfire: { wood: 5, stone: 3, heatRadius: 190, lightRadius: 260 },
    shelter: { wood: 8, stone: 2, heatRadius: 60, lightRadius: 90 },
    torch: { wood: 2, heatRadius: 70, lightRadius: 190 },
  },
  cookSeconds: 1.5,

  // Scoring: days are worth the most, wolves next, gathering last.
  scorePerDay: 100,
  scorePerWolf: 25,
  scorePerGather: 2,
};
