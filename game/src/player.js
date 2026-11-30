// The wanderer: movement, the three meters that decide life or death,
// and the hands that gather, eat, fight and build. Everything the
// player owns lives in inventory; everything the player risks lives
// in hp, hunger and warmth.
import { CONFIG } from './config.js';

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = CONFIG.playerRadius;
    this.hp = CONFIG.playerMaxHp;
    this.hunger = CONFIG.playerMaxHunger;
    this.warmth = CONFIG.playerMaxWarmth;
    this.face = 1; // -1 left, 1 right: which way the cloak turns
    this.moving = false;
    this.sprinting = false;
    this.inventory = { wood: 0, stone: 0, berry: 0, meat: 0, cooked: 0, torch: 0 };
    this.gatherCooldown = 0;
    this.axeCooldown = 0;
    this.cookProgress = 0;
    this.cooking = false;
    this.hurtFlash = 0;
    this.stepPhase = 0;
  }

  get alive() {
    return this.hp > 0;
  }

  get hungry() {
    return this.hunger < 30;
  }

  get freezing() {
    return this.warmth < 30;
  }

  move(dx, dy, dt, world, sprint) {
    const len = Math.hypot(dx, dy);
    if (len < 0.001) {
      this.moving = false;
      this.sprinting = false;
      return;
    }
    this.moving = true;
    this.sprinting = !!sprint;
    const speed = CONFIG.playerSpeed * (this.sprinting ? 1.35 : 1);
    const nx = this.x + (dx / len) * speed * dt;
    const ny = this.y + (dy / len) * speed * dt;
    if (!world.blocked(nx, this.y, this.radius)) this.x = nx;
    if (!world.blocked(this.x, ny, this.radius)) this.y = ny;
    if (Math.abs(dx) > 0.1) this.face = dx > 0 ? 1 : -1;
    this.stepPhase += dt * (this.sprinting ? 11 : 8);
  }

  // Hunger, cold and the slow mend beside a fire. Returns a short
  // note when a meter crosses a line the player should feel.
  update(dt, cycle, nearHeat, nearShelter) {
    if (this.gatherCooldown > 0) this.gatherCooldown -= dt;
    if (this.axeCooldown > 0) this.axeCooldown -= dt;
    if (this.hurtFlash > 0) this.hurtFlash -= dt;

    this.hunger = Math.max(0, this.hunger - CONFIG.hungerDrainPerSecond * dt);
    if (this.hunger <= 0) this.hp -= CONFIG.starveHpPerSecond * dt;

    if (cycle.isNight) {
      if (nearHeat) {
        this.warmth = Math.min(100, this.warmth + CONFIG.warmthRegenNearFirePerSecond * dt);
      } else {
        this.warmth = Math.max(0, this.warmth - CONFIG.warmthDrainNightPerSecond * dt);
      }
    } else if (cycle.daylight() > 0.5) {
      this.warmth = Math.min(100, this.warmth + 6 * dt);
    }
    if (this.warmth <= 0) this.hp -= CONFIG.coldHpPerSecond * dt;

    if (nearHeat && cycle.isNight) this.hp = Math.min(100, this.hp + CONFIG.fireHealPerSecond * dt);
    if (nearShelter) this.hp = Math.min(100, this.hp + CONFIG.shelterHealPerSecond * dt);
    this.hp = Math.max(0, this.hp);
  }

  hurt(amount) {
    if (!this.alive) return;
    this.hp = Math.max(0, this.hp - amount);
    this.hurtFlash = 0.35;
  }

  // Eat the best food on hand: cooked meat, then berries, then raw.
  eat() {
    const table = [
      ['cooked', CONFIG.foodMeatCooked],
      ['berry', CONFIG.foodBerry],
      ['meat', CONFIG.foodMeatRaw],
    ];
    for (const [kind, value] of table) {
      if (this.inventory[kind] > 0) {
        this.inventory[kind] -= 1;
        this.hunger = Math.min(100, this.hunger + value);
        return { kind, value };
      }
    }
    return null;
  }

  add(kind, amount) {
    this.inventory[kind] = (this.inventory[kind] || 0) + amount;
  }

  canAfford(cost) {
    return Object.entries(cost).every(([kind, n]) => (this.inventory[kind] || 0) >= n);
  }

  pay(cost) {
    if (!this.canAfford(cost)) return false;
    for (const [kind, n] of Object.entries(cost)) this.inventory[kind] -= n;
    return true;
  }
}
