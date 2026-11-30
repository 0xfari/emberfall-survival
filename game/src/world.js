// The vale itself: seeded terrain, the pond, and everything gathered.
// Trees fall for wood, rocks break for stone, bushes give berries and
// grow them back. Positions are fixed by the seed; only the state
// (hits left, regrow timers) changes as the player works the land.
import { CONFIG } from './config.js';
import { makeRng } from './random.js';

const MARGIN = 70;

export class World {
  constructor(seed) {
    this.seed = seed;
    const rng = makeRng(seed);
    this.w = CONFIG.worldWidth;
    this.h = CONFIG.worldHeight;

    // One still pond in the north-east quarter: a landmark, and the
    // only ground the player cannot cross.
    this.pond = { x: this.w * 0.74, y: this.h * 0.26, rx: 210, ry: 140 };

    this.trees = [];
    this.rocks = [];
    this.bushes = [];
    this.flowers = [];
    this.tufts = [];
    this.patches = [];

    const farFromPond = (x, y, pad) => {
      const dx = (x - this.pond.x) / (this.pond.rx + pad);
      const dy = (y - this.pond.y) / (this.pond.ry + pad);
      return dx * dx + dy * dy > 1;
    };
    const scatter = (count, minGap, place) => {
      const placed = [];
      let guard = 0;
      while (placed.length < count && guard < count * 40) {
        guard++;
        const x = rng.range(MARGIN, this.w - MARGIN);
        const y = rng.range(MARGIN, this.h - MARGIN);
        if (!farFromPond(x, y, 26)) continue;
        if (placed.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < minGap * minGap)) continue;
        placed.push({ x, y });
        place(x, y, rng);
      }
      return placed;
    };

    scatter(92, 74, (x, y, r) => {
      this.trees.push({
        x, y,
        kind: r.pick(['pine', 'pine', 'oak']),
        size: r.range(0.85, 1.25),
        hitsLeft: CONFIG.treeHits,
        sway: r.range(0, Math.PI * 2),
      });
    });
    scatter(42, 90, (x, y, r) => {
      this.rocks.push({
        x, y,
        size: r.range(0.8, 1.3),
        hitsLeft: CONFIG.rockHits,
      });
    });
    scatter(30, 80, (x, y, r) => {
      this.bushes.push({
        x, y,
        size: r.range(0.9, 1.2),
        berries: CONFIG.bushBerries,
        regrowIn: 0,
      });
    });
    scatter(70, 40, (x, y, r) => {
      this.flowers.push({ x, y, color: r.pick(['#e8a0bf', '#f2d06b', '#c9a7f5', '#f5f5f5']) });
    });
    scatter(150, 26, (x, y) => {
      this.tufts.push({ x, y, lean: (x * 7 + y * 13) % 10 - 5 });
    });
    scatter(46, 120, (x, y, r) => {
      this.patches.push({ x, y, rx: r.range(40, 110), ry: r.range(26, 60) });
    });
  }

  inPond(x, y, pad = 0) {
    const dx = (x - this.pond.x) / (this.pond.rx + pad);
    const dy = (y - this.pond.y) / (this.pond.ry + pad);
    return dx * dx + dy * dy < 1;
  }

  // Solid ground: inside the vale and out of the pond. Rocks and trees
  // are walked around by the player, not through, but only the pond
  // blocks movement outright, so the game never traps the player.
  blocked(x, y, radius) {
    if (x < 24 + radius || y < 24 + radius) return true;
    if (x > this.w - 24 - radius || y > this.h - 24 - radius) return true;
    return this.inPond(x, y, radius * 0.5);
  }

  nearestGatherable(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    const consider = (list, type) => {
      for (const item of list) {
        if (type === 'tree' && item.hitsLeft <= 0) continue;
        if (type === 'rock' && item.hitsLeft <= 0) continue;
        if (type === 'bush' && item.berries <= 0) continue;
        const d = Math.hypot(item.x - x, item.y - y);
        if (d < bestD) {
          bestD = d;
          best = { type, item, dist: d };
        }
      }
    };
    consider(this.trees, 'tree');
    consider(this.rocks, 'rock');
    consider(this.bushes, 'bush');
    return best;
  }

  // One hit on a resource. Returns what the player carried away.
  gather(target) {
    if (!target) return null;
    const { type, item } = target;
    if (type === 'tree') {
      item.hitsLeft -= 1;
      return { kind: 'wood', amount: CONFIG.treeWoodPerHit, felled: item.hitsLeft <= 0 };
    }
    if (type === 'rock') {
      item.hitsLeft -= 1;
      return { kind: 'stone', amount: CONFIG.rockStonePerHit, felled: item.hitsLeft <= 0 };
    }
    item.berries = 0;
    item.regrowIn = CONFIG.bushRegrowSeconds;
    return { kind: 'berry', amount: CONFIG.bushBerries, felled: false };
  }

  update(dt) {
    for (const bush of this.bushes) {
      if (bush.berries <= 0 && bush.regrowIn > 0) {
        bush.regrowIn -= dt;
        if (bush.regrowIn <= 0) bush.berries = CONFIG.bushBerries;
      }
    }
  }

  counts() {
    return {
      trees: this.trees.filter((t) => t.hitsLeft > 0).length,
      rocks: this.rocks.filter((r) => r.hitsLeft > 0).length,
      bushes: this.bushes.filter((b) => b.berries > 0).length,
    };
  }
}
