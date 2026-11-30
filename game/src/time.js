// The day-night cycle: the clock the whole game hangs on. One cycle is
// dawn, day, dusk, night; the day counter rises at dawn, and surviving
// CONFIG.daysToWin nights wins the game. daylight() is 1 at noon and 0
// at midnight, and drives the sky tint, the wolves and the cold.
import { CONFIG } from './config.js';

export class DayCycle {
  constructor() {
    this.day = 1;
    // Start mid-morning of day one: light to learn in, night to fear.
    this.t = CONFIG.dawnLength + 18;
  }

  get length() {
    return CONFIG.dayLength;
  }

  get nightStart() {
    return CONFIG.dawnLength + CONFIG.dayLengthDay + CONFIG.duskLength;
  }

  phase() {
    if (this.t < CONFIG.dawnLength) return 'dawn';
    if (this.t < CONFIG.dawnLength + CONFIG.dayLengthDay) return 'day';
    if (this.t < this.nightStart) return 'dusk';
    return 'night';
  }

  get isNight() {
    return this.phase() === 'night';
  }

  get isDay() {
    return this.phase() === 'day';
  }

  // 1 at noon, 0 in the dead of night, smooth through dawn and dusk.
  daylight() {
    const p = this.phase();
    if (p === 'day') return 1;
    if (p === 'night') return 0;
    if (p === 'dawn') return this.t / CONFIG.dawnLength;
    const into = (this.t - (CONFIG.dawnLength + CONFIG.dayLengthDay)) / CONFIG.duskLength;
    return 1 - into;
  }

  // 0..1 across the whole cycle, for the clock dial on the HUD.
  fraction() {
    return this.t / CONFIG.dayLength;
  }

  advance(dt) {
    this.t += dt;
    if (this.t >= CONFIG.dayLength) {
      this.t -= CONFIG.dayLength;
      this.day += 1;
      return true; // a new day dawned
    }
    return false;
  }

  setTime(t, day) {
    this.t = t;
    if (day !== undefined) this.day = day;
  }

  label() {
    const names = { dawn: 'Dawn', day: 'Day', dusk: 'Dusk', night: 'Night' };
    return `${names[this.phase()]} ${this.day}`;
  }
}
