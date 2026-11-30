// The threat: grey wolves that hunt only after dusk, in a pack that
// grows with every night survived. They smell the player from afar,
// circle in close, and bite on a cooldown. Three axe swings end one,
// and a fallen wolf leaves meat behind. At dawn the pack melts away.
import { CONFIG } from './config.js';

export class Wolf {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = CONFIG.wolfRadius;
    this.hp = CONFIG.wolfMaxHp;
    this.biteCooldown = 0;
    this.state = 'hunt'; // hunt | lunge | flee
    this.fleeIn = 0;
    this.phase = Math.random() * Math.PI * 2;
    this.face = -1;
  }

  get alive() {
    return this.hp > 0;
  }

  update(dt, player, world) {
    if (!this.alive) return;
    this.phase += dt * 6;
    if (this.biteCooldown > 0) this.biteCooldown -= dt;
    if (this.state === 'flee') {
      this.fleeIn -= dt;
      const dx = this.x - player.x;
      const dy = this.y - player.y;
      const d = Math.hypot(dx, dy) || 1;
      this.x += (dx / d) * CONFIG.wolfSpeed * 1.2 * dt;
      this.y += (dy / d) * CONFIG.wolfSpeed * 1.2 * dt;
      if (this.fleeIn <= 0) this.state = 'hunt';
      return;
    }
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > CONFIG.wolfSmellRange) {
      // Too far to smell: drift toward the middle of the vale.
      const cx = world.w / 2 - this.x;
      const cy = world.h / 2 - this.y;
      const cd = Math.hypot(cx, cy) || 1;
      this.x += (cx / cd) * CONFIG.wolfSpeed * 0.4 * dt;
      this.y += (cy / cd) * CONFIG.wolfSpeed * 0.4 * dt;
      return;
    }
    if (dx !== 0) this.face = dx > 0 ? 1 : -1;
    if (d > CONFIG.wolfAttackRange) {
      // Close in, with a weaving run so the pack never stacks in a line.
      const weave = Math.sin(this.phase) * 0.35;
      const px = dx / d - (dy / d) * weave;
      const py = dy / d + (dx / d) * weave;
      const pd = Math.hypot(px, py) || 1;
      const nx = this.x + (px / pd) * CONFIG.wolfSpeed * dt;
      const ny = this.y + (py / pd) * CONFIG.wolfSpeed * dt;
      if (!world.blocked(nx, this.y, this.radius)) this.x = nx;
      if (!world.blocked(this.x, ny, this.radius)) this.y = ny;
    } else if (this.biteCooldown <= 0 && player.alive) {
      player.hurt(CONFIG.wolfBiteDamage);
      this.biteCooldown = CONFIG.wolfBiteCooldownSeconds;
      this.state = 'lunge';
      this.fleeIn = 0.25;
    }
    if (this.state === 'lunge') {
      this.fleeIn -= dt;
      if (this.fleeIn <= 0) this.state = 'hunt';
    }
  }

  hurt(amount) {
    this.hp -= amount;
    if (this.hp <= 0) return true;
    // A wounded wolf backs off for a breath before coming again.
    this.state = 'flee';
    this.fleeIn = 0.8;
    return false;
  }
}

export class WolfPack {
  constructor() {
    this.wolves = [];
    this.nightSpawnedForDay = 0;
  }

  get aliveCount() {
    return this.wolves.filter((w) => w.alive).length;
  }

  spawnNight(day, world, player) {
    const count = CONFIG.wolfBasePack + Math.floor((day - 1) / 2);
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < 60) {
      guard++;
      const angle = Math.random() * Math.PI * 2;
      const dist = 620 + Math.random() * 260;
      const x = player.x + Math.cos(angle) * dist;
      const y = player.y + Math.sin(angle) * dist;
      if (x < 40 || y < 40 || x > world.w - 40 || y > world.h - 40) continue;
      if (world.inPond(x, y, 30)) continue;
      this.wolves.push(new Wolf(x, y));
      placed++;
    }
    this.nightSpawnedForDay = day;
    return placed;
  }

  update(dt, player, world, cycle) {
    if (cycle.phase() === 'night' && this.nightSpawnedForDay !== cycle.day) {
      this.spawnNight(cycle.day, world, player);
    }
    if (cycle.phase() === 'dawn') {
      // Dawn breaks the hunt: the pack runs for the treeline.
      this.wolves = [];
      this.nightSpawnedForDay = 0;
    }
    for (const wolf of this.wolves) wolf.update(dt, player, world);
    this.wolves = this.wolves.filter((w) => w.alive);
  }

  // The axe finds the nearest wolf inside its reach.
  nearestInRange(x, y, range) {
    let best = null;
    let bestD = range;
    for (const wolf of this.wolves) {
      if (!wolf.alive) continue;
      const d = Math.hypot(wolf.x - x, wolf.y - y);
      if (d < bestD) {
        bestD = d;
        best = wolf;
      }
    }
    return best;
  }
}
