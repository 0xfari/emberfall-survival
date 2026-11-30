// The three photographs of the game: deterministic states, built from
// the same seed, so a screenshot is a real render of real code at a
// moment the player could actually reach. The cover shows a bright
// morning of gathering; the second a camp that is working; the third
// a night when the fire is all that stands between the player and
// the wolves.
import { CONFIG } from './config.js';

function placeNear(game, dx, dy) {
  game.player.x = game.world.w / 2 + dx;
  game.player.y = game.world.h / 2 + dy;
}

export function applyShot(game, name) {
  const { world, player, buildings, wolves, cycle } = game;
  game.state = 'playing';
  game.shotMode = true;

  if (name === 'start') {
    cycle.setTime(CONFIG.dawnLength + 26, 1);
    placeNear(game, -40, 60);
    player.inventory.wood = 4;
    player.inventory.stone = 2;
    player.inventory.berry = 3;
    player.hp = 100;
    player.hunger = 86;
    player.warmth = 100;
    // A tree beside the player, already worked once.
    const tree = world.trees.find((t) => Math.hypot(t.x - player.x, t.y - player.y) < 260);
    if (tree) {
      player.x = tree.x - 52;
      player.y = tree.y + 30;
      tree.hitsLeft = 2;
    }
    return 'Morning of day one: the axe is out and the first tree is falling.';
  }

  if (name === 'play') {
    cycle.setTime(CONFIG.dawnLength + 62, 2);
    placeNear(game, 0, 0);
    player.inventory.wood = 14;
    player.inventory.stone = 9;
    player.inventory.berry = 6;
    player.inventory.meat = 2;
    player.inventory.cooked = 1;
    player.hp = 88;
    player.hunger = 71;
    player.warmth = 100;
    // A camp that is working: fire lit, shelter raised, a tree felled.
    const fire = buildings.place('campfire', player.x + 90, player.y - 40, player, world);
    if (!fire.ok) buildings.list.push({ type: 'campfire', x: player.x + 90, y: player.y - 40, born: 40 });
    const shelter = buildings.place('shelter', player.x - 130, player.y - 70, player, world);
    if (!shelter.ok) buildings.list.push({ type: 'shelter', x: player.x - 130, y: player.y - 70, born: 40 });
    const tree = world.trees.find((t) => Math.hypot(t.x - player.x, t.y - player.y) < 300);
    if (tree) tree.hitsLeft = 0;
    game.score = 132;
    return 'Afternoon of day two: a fire, a roof, and a full pack.';
  }

  // end: the third night, the wolves closing in on a lit camp.
  cycle.setTime(CONFIG.nightStart + 22, 3);
  placeNear(game, 30, 40);
  player.inventory.wood = 6;
  player.inventory.stone = 4;
  player.inventory.berry = 2;
  player.inventory.meat = 1;
  player.inventory.torch = 1;
  player.hp = 54;
  player.hunger = 38;
  player.warmth = 44;
  const fire = buildings.place('campfire', player.x + 70, player.y - 30, player, world);
  if (!fire.ok) buildings.list.push({ type: 'campfire', x: player.x + 70, y: player.y - 30, born: 120 });
  const shelter = buildings.place('shelter', player.x - 140, player.y + 60, player, world);
  if (!shelter.ok) buildings.list.push({ type: 'shelter', x: player.x - 140, y: player.y + 60, born: 120 });
  wolves.spawnNight(3, world, player);
  for (const w of wolves.wolves) {
    // Bring the pack in close, where the camera shows the danger.
    const d = Math.hypot(w.x - player.x, w.y - player.y) || 1;
    const want = 260 + Math.random() * 120;
    w.x = player.x + ((w.x - player.x) / d) * want;
    w.y = player.y + ((w.y - player.y) / d) * want;
  }
  game.score = 268;
  game.wolvesBeaten = 2;
  return 'Night three: the fire holds the dark back, barely.';
}

export const SHOT_NAMES = ['start', 'play', 'end'];
