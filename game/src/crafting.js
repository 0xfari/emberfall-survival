// What the player makes from what the player gathers. A campfire is
// light, warmth and a stove in one; a shelter is a roof that mends the
// hurt; a torch is light that walks with the player. Cooking turns raw
// meat into a meal worth eating. None of it works without the wood and
// stone first, so gathering always leads somewhere.
import { CONFIG } from './config.js';

export const ITEMS = [
  { kind: 'wood', name: 'Wood', color: '#a4713b', key: '1' },
  { kind: 'stone', name: 'Stone', color: '#9aa3ad', key: '2' },
  { kind: 'berry', name: 'Berries', color: '#d94f70', key: '3' },
  { kind: 'meat', name: 'Raw meat', color: '#c25e4a', key: '4' },
  { kind: 'cooked', name: 'Cooked meat', color: '#e08a3c', key: '5' },
];

export const BUILDINGS = [
  {
    type: 'campfire',
    name: 'Campfire',
    cost: { wood: CONFIG.recipes.campfire.wood, stone: CONFIG.recipes.campfire.stone },
    hint: 'fire, light, cooking',
  },
  {
    type: 'shelter',
    name: 'Shelter',
    cost: { wood: CONFIG.recipes.shelter.wood, stone: CONFIG.recipes.shelter.stone },
    hint: 'rest and slow healing',
  },
];

export function costText(cost) {
  return Object.entries(cost)
    .map(([kind, n]) => `${n} ${kind}`)
    .join(' + ');
}

export class Buildings {
  constructor() {
    this.list = [];
  }

  get campfires() {
    return this.list.filter((b) => b.type === 'campfire');
  }

  place(type, x, y, player, world) {
    const recipe = CONFIG.recipes[type];
    if (!recipe) return { ok: false, why: 'nothing to build' };
    const cost = { wood: recipe.wood || 0, stone: recipe.stone || 0 };
    if (!player.canAfford(cost)) return { ok: false, why: `need ${costText(cost)}` };
    if (world.blocked(x, y, 30)) return { ok: false, why: 'no room here' };
    if (this.list.some((b) => Math.hypot(b.x - x, b.y - y) < 70)) {
      return { ok: false, why: 'too close to another build' };
    }
    player.pay(cost);
    const built = { type, x, y, born: 0 };
    this.list.push(built);
    return { ok: true, built };
  }

  // Heat is what keeps the player warm and healing at night.
  nearestHeat(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const b of this.list) {
      const recipe = CONFIG.recipes[b.type];
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < recipe.heatRadius && d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  nearestShelter(x, y) {
    return this.list.find((b) => b.type === 'shelter' && Math.hypot(b.x - x, b.y - y) < 90) || null;
  }

  nearestCampfire(x, y, range = 130) {
    let best = null;
    let bestD = range;
    for (const b of this.campfires) {
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  update(dt) {
    for (const b of this.list) b.born += dt;
  }
}
