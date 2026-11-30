// Emberfall: the game itself. A wanderer, a vale, five nights. The Game
// owns the state machine (title, playing, paused, over, won), reads the
// player's intent each frame, and lets the world, the wolves and the
// fire answer it. ?seed= picks the vale, ?shot= photographs one moment
// of it, ?selftest=1 proves the rules before a human ever plays.
import { CONFIG } from './config.js';
import { World } from './world.js';
import { Player } from './player.js';
import { WolfPack } from './wolves.js';
import { Buildings, BUILDINGS, costText } from './crafting.js';
import { DayCycle } from './time.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { Particles } from './particles.js';
import { applyShot } from './shots.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    const params = new URLSearchParams(window.location.search);
    this.seed = params.get('seed') || 'emberfall-1';
    this.shotMode = params.has('shot');
    this.shotName = params.get('shot') || 'start';

    this.world = new World(this.seed);
    this.cycle = new DayCycle();
    this.player = new Player(this.world.w / 2, this.world.h / 2 - 40);
    this.wolves = new WolfPack();
    this.buildings = new Buildings();
    this.particles = new Particles();
    this.sounds = new SoundBank();
    this.input = new Input(canvas);
    this.renderer = new Renderer(canvas);

    this.state = 'title';
    this.score = 0;
    this.wolvesBeaten = 0;
    this.gathered = 0;
    this.selectedItem = 0;
    this.buildMenu = null;
    this.buildSelected = 0;
    this.floaters = [];
    this.lastPhase = this.cycle.phase();
    this.lastTime = 0;
    this.shotNote = '';

    this.resize();
    window.addEventListener('resize', () => this.resize());

    if (this.shotMode) {
      this.shotNote = applyShot(this, this.shotName);
    }
    if (params.has('selftest')) {
      this.runSelfTest();
    }
  }

  resize() {
    this.renderer.resize(window.innerWidth, window.innerHeight);
  }

  start() {
    const loop = (now) => {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000 || 0.016);
      this.lastTime = now;
      this.frame(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  frame(dt) {
    if (this.state === 'playing') {
      if (!this.shotMode) this.update(dt);
      else this.particles.update(dt);
    }
    this.renderer.draw(this);
    this.input.endFrame();
  }

  update(dt) {
    const { player, cycle, world, wolves, buildings, input } = this;
    const phase = cycle.phase();

    // The day turns. A new dawn is a day survived — and, on the sixth,
    // the win the whole game is about.
    if (cycle.advance(dt)) {
      this.score += CONFIG.scorePerDay;
      this.addFloater(player.x, player.y - 30, `Day ${cycle.day} — +${CONFIG.scorePerDay}`, '#ffd23e');
    }
    if (cycle.day > CONFIG.daysToWin) {
      this.state = 'won';
      this.sounds.victory();
      return;
    }
    if (phase !== this.lastPhase) {
      this.lastPhase = phase;
      if (phase === 'night') {
        this.sounds.sting();
        this.addFloater(player.x, player.y - 40, 'Night falls — the wolves are coming', '#ff8a7a');
      }
      if (phase === 'dawn') {
        this.addFloater(player.x, player.y - 40, 'Dawn breaks — you lived', '#d8f7c8');
      }
    }

    // Movement.
    const { dx, dy, sprint } = input.axis();
    player.move(dx, dy, dt, world, sprint);

    // Heat and shelter decide the meters.
    const nearFire = buildings.nearestHeat(player.x, player.y);
    const nearHeat = nearFire || player.inventory.torch > 0;
    const nearShelter = buildings.nearestShelter(player.x, player.y);
    player.update(dt, cycle, nearHeat, nearShelter);
    const nearestFire = buildings.nearestCampfire(player.x, player.y, 420);
    this.sounds.updateFire(nearestFire ? Math.hypot(nearestFire.x - player.x, nearestFire.y - player.y) : 9999);

    // Cooking: press C by a fire, wait out the pot, eat well.
    if (input.hit('c')) {
      const fire = buildings.nearestCampfire(player.x, player.y);
      if (fire && player.inventory.meat > 0) {
        player.cooking = true;
        player.cookProgress = 0;
        this.sounds.cook();
      } else if (!fire) {
        this.addFloater(player.x, player.y - 30, 'Need a campfire to cook', '#ff9d8a');
      }
    }
    if (player.cooking) {
      const fire = buildings.nearestCampfire(player.x, player.y);
      if (fire && player.inventory.meat > 0) {
        player.cookProgress += dt;
        if (player.cookProgress >= CONFIG.cookSeconds) {
          player.inventory.meat -= 1;
          player.inventory.cooked += 1;
          player.cooking = false;
          player.cookProgress = 0;
          this.sounds.craft();
          this.addFloater(player.x, player.y - 30, 'Cooked meat +1', '#e08a3c');
        }
      } else {
        player.cooking = false;
        player.cookProgress = 0;
      }
    }

    // Eat.
    if (input.hit('f')) {
      const meal = player.eat();
      if (meal) {
        this.sounds.eat();
        this.particles.spawn(player.x, player.y - 10, { count: 6, color: '#e08a3c', speed: 26, life: 0.5 });
        this.addFloater(player.x, player.y - 30, `+${meal.value} hunger`, '#f2a541');
      } else {
        this.addFloater(player.x, player.y - 30, 'Nothing to eat — gather berries', '#ff9d8a');
      }
    }

    // Hotbar selection.
    for (let i = 0; i < 5; i++) {
      if (input.hit(String(i + 1))) this.selectedItem = i;
    }

    // Torch: two wood buys light that walks with the player.
    if (input.hit('t')) {
      if (player.inventory.torch > 0) {
        this.addFloater(player.x, player.y - 30, 'Torch already lit', '#ffd23e');
      } else if (player.pay({ wood: CONFIG.recipes.torch.wood })) {
        player.inventory.torch = 1;
        this.sounds.craft();
        this.addFloater(player.x, player.y - 30, 'Torch lit', '#ffd23e');
      } else {
        this.addFloater(player.x, player.y - 30, `Need ${CONFIG.recipes.torch.wood} wood for a torch`, '#ff9d8a');
      }
    }

    // Mute.
    if (input.hit('m')) {
      this.sounds.setMuted(!this.sounds.muted);
      this.addFloater(player.x, player.y - 30, this.sounds.muted ? 'Muted' : 'Sound on', '#f5edd8');
    }

    // Building menu: B opens it, 1/2 pick, click places, B closes.
    if (input.hit('b')) {
      this.buildMenu = this.buildMenu ? null : this.buildMenuLines();
      this.buildSelected = 0;
    }
    if (this.buildMenu) {
      if (input.hit('1')) this.buildSelected = 0;
      if (input.hit('2')) this.buildSelected = 1;
      this.buildMenu = this.buildMenuLines();
    }

    // Pause.
    if (input.hit('p') || input.hit('escape')) {
      this.state = 'paused';
    }

    // The one action: click (or E) chops, mines, picks — or swings.
    const clicked = input.consumeClick();
    const acted = input.hit('e') || clicked;
    if (acted) {
      if (this.buildMenu && clicked) {
        const wx = clicked.x + this.renderer.camera.x;
        const wy = clicked.y + this.renderer.camera.y;
        const type = BUILDINGS[this.buildSelected].type;
        const res = buildings.place(type, wx, wy, player, world);
        if (res.ok) {
          this.sounds.build();
          this.particles.spawn(wx, wy, { count: 14, color: '#a4713b', speed: 50, life: 0.6 });
          this.addFloater(wx, wy - 24, `${BUILDINGS[this.buildSelected].name} built`, '#d8f7c8');
          this.buildMenu = null;
        } else {
          this.addFloater(wx, wy - 24, res.why, '#ff9d8a');
        }
      } else if (player.axeCooldown <= 0) {
        const wolf = wolves.nearestInRange(player.x, player.y, CONFIG.axeRange);
        if (wolf) {
          player.axeCooldown = CONFIG.axeCooldownSeconds;
          this.sounds.chop();
          if (wolf.hurt(CONFIG.axeDamage)) {
            this.wolvesBeaten += 1;
            this.score += CONFIG.scorePerWolf;
            player.add('meat', 1);
            this.sounds.wolfDown();
            this.particles.spawn(wolf.x, wolf.y, { count: 16, color: '#8a94a3', speed: 60, life: 0.7 });
            this.addFloater(wolf.x, wolf.y - 26, `Wolf down! +1 meat, +${CONFIG.scorePerWolf}`, '#ffd23e');
          } else {
            this.particles.spawn(wolf.x, wolf.y, { count: 8, color: '#c0392b', speed: 50, life: 0.5 });
            this.addFloater(wolf.x, wolf.y - 26, 'Hit!', '#ff8a7a');
          }
        } else if (player.gatherCooldown <= 0) {
          const target = world.nearestGatherable(player.x, player.y, CONFIG.gatherRange);
          if (target) {
            player.gatherCooldown = CONFIG.gatherCooldownSeconds;
            const got = world.gather(target);
            player.add(got.kind, got.amount);
            this.gathered += 1;
            this.score += CONFIG.scorePerGather;
            this.sounds.chop();
            this.sounds.pickup();
            this.particles.spawn(target.item.x, target.item.y, {
              count: 10,
              color: got.kind === 'wood' ? '#a4713b' : got.kind === 'stone' ? '#9aa3ad' : '#d94f70',
              speed: 46,
              life: 0.6,
            });
            this.addFloater(
              target.item.x, target.item.y - 24,
              `+${got.amount} ${got.kind}${got.felled ? ' — felled!' : ''}`,
              '#d8f7c8',
            );
          }
        }
      }
    }

    // The world and the pack move on.
    world.update(dt);
    wolves.update(dt, player, world, cycle);
    buildings.update(dt);
    this.particles.update(dt);
    if (cycle.isNight) {
      this.particles.fireflies(player.x, player.y, dt, 1.2);
    }
    for (const f of this.floaters) f.life += dt;
    this.floaters = this.floaters.filter((f) => f.life < f.maxLife);

    // Death and the win are checked last, so the frame tells the truth.
    if (!player.alive) {
      this.state = 'over';
      this.sounds.hurt();
    }
  }

  buildMenuLines() {
    return BUILDINGS.map((b, i) => {
      const afford = this.player.canAfford(b.cost);
      return {
        text: `${i + 1}. ${b.name} — ${costText(b.cost)} (${b.hint})${this.buildSelected === i ? ' ◀' : ''}`,
        ok: afford,
      };
    });
  }

  objective() {
    const { player, cycle, buildings } = this;
    const hasFire = buildings.campfires.length > 0;
    if (cycle.isNight) {
      if (!hasFire && player.inventory.torch === 0) return 'Night! Build a fire (B) or light a torch (T)';
      if (this.wolves.aliveCount > 0) return `Night — ${this.wolves.aliveCount} ${this.wolves.aliveCount === 1 ? 'wolf hunts' : 'wolves hunt'}: stay by the fire`;
      return 'Night — stay warm by the fire until dawn';
    }
    if (!hasFire) return 'Gather wood + stone (E) — build a campfire before night';
    if (player.hunger < 35) return 'You are hungry — eat (F) or pick berries';
    if (player.inventory.meat > 0) return 'Cook the meat at your fire (C), then rest';
    return `Day ${cycle.day} — gather, build, be ready for night ${cycle.day}`;
  }

  addFloater(x, y, text, color) {
    this.floaters.push({ x, y, text, color, life: 0, maxLife: 1.6 });
    if (this.floaters.length > 12) this.floaters.shift();
  }

  restart() {
    const seed = `emberfall-${Date.now() % 100000}`;
    this.world = new World(seed);
    this.cycle = new DayCycle();
    this.player = new Player(this.world.w / 2, this.world.h / 2 - 40);
    this.wolves = new WolfPack();
    this.buildings = new Buildings();
    this.score = 0;
    this.wolvesBeaten = 0;
    this.gathered = 0;
    this.floaters = [];
    this.buildMenu = null;
    this.lastPhase = this.cycle.phase();
    this.state = 'playing';
  }

  // A small honesty check the maker runs in the browser: ?selftest=1
  // exercises the rules and writes the verdict into the page title.
  runSelfTest() {
    const results = [];
    const check = (name, ok) => results.push([name, !!ok]);
    try {
      const c = this.world.counts();
      check('world grows trees, rocks and bushes', c.trees > 50 && c.rocks > 20 && c.bushes > 10);
      const target = this.world.nearestGatherable(this.player.x, this.player.y, 5000);
      check('a gatherable is in reach', !!target);
      const before = this.player.inventory.wood;
      const got = this.world.gather(target);
      this.player.add(got.kind, got.amount);
      check('gathering fills the pack', this.player.inventory[got.kind] > before);
      this.player.inventory.wood = 10;
      this.player.inventory.stone = 10;
      const placed = this.buildings.place('campfire', this.player.x + 80, this.player.y, this.player, this.world);
      check('campfire builds with the cost paid', placed.ok && this.player.inventory.wood === 5);
      check('fire warms', !!this.buildings.nearestHeat(this.player.x, this.player.y));
      this.player.inventory.meat = 1;
      this.player.inventory.cooked = 1;
      const h0 = this.player.hunger;
      this.player.hunger = 50;
      const meal = this.player.eat();
      check('eating restores hunger', meal && meal.kind === 'cooked' && this.player.hunger > 50);
      this.player.hunger = h0;
      const spawned = this.wolves.spawnNight(1, this.world, this.player);
      check('wolves spawn at night', spawned >= 2 && this.wolves.aliveCount >= 2);
      const wolf = this.wolves.wolves[0];
      check('three axe swings kill a wolf', wolf.hurt(34) === false && wolf.hurt(34) === false && wolf.hurt(34) === true);
      this.cycle.setTime(CONFIG.nightStart + 5, 2);
      check('night reads as night', this.cycle.isNight && this.cycle.daylight() === 0);
      this.cycle.setTime(CONFIG.dawnLength + 30, 2);
      check('day reads as day', this.cycle.isDay && this.cycle.daylight() === 1);
      const hp0 = this.player.hp;
      this.player.hurt(10);
      check('hurt lowers health', this.player.hp === hp0 - 10);
      this.player.hp = hp0;
    } catch (err) {
      results.push(['exception: ' + err.message, false]);
    }
    const passed = results.filter(([, ok]) => ok).length;
    const verdict = `SELFTEST ${passed}/${results.length} ${passed === results.length ? 'PASS' : 'FAIL'}`;
    document.title = verdict;
    const div = document.createElement('div');
    div.id = 'selftest';
    div.textContent = verdict + ' :: ' + results.map(([n, ok]) => `${ok ? 'ok' : 'FAIL'}:${n}`).join(' | ');
    document.body.appendChild(div);
  }
}

// Boot: click starts the game from the title, resumes from pause,
// restarts after the end. R restarts after death or victory.
const canvas = document.getElementById('game');
const game = new Game(canvas);
window.__game = game;

canvas.addEventListener('mousedown', () => {
  game.sounds.ensure();
  if (game.state === 'title') game.state = 'playing';
  else if (game.state === 'paused') game.state = 'playing';
});
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if ((game.state === 'over' || game.state === 'won') && k === 'r') game.restart();
  if (game.state === 'title' && (k === 'enter' || k === ' ')) {
    game.sounds.ensure();
    game.state = 'playing';
  }
});
game.start();
