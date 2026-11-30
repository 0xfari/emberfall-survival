// Everything the eye sees: the vale, its creatures and fires, the
// day-night light, and the HUD that tells the player how alive they
// still are. All art is drawn on the canvas — no image is loaded —
// so the screenshots are the game's own work, start to finish.
import { CONFIG } from './config.js';
import { ITEMS } from './crafting.js';

const FONT = (size, weight = '600') => `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camera = { x: 0, y: 0, w: 1280, h: 800 };
    // The night overlay lives on its own canvas: its holes are punched
    // out there, so the game scene underneath is never erased with them.
    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d');
  }

  resize(w, h) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.camera.w = w;
    this.camera.h = h;
    this.lightCanvas.width = Math.round(w);
    this.lightCanvas.height = Math.round(h);
  }

  follow(player, world) {
    const { w, h } = this.camera;
    this.camera.x = Math.max(0, Math.min(world.w - w, player.x - w / 2));
    this.camera.y = Math.max(0, Math.min(world.h - h, player.y - h / 2));
  }

  draw(game) {
    const { ctx } = this;
    const { world, player, wolves, buildings, particles, cycle } = game;
    const cam = this.camera;
    const W = cam.w;
    const H = cam.h;
    const light = cycle.daylight();
    const night = cycle.isNight;

    this.follow(player, world);

    // Ground: meadow green, darker as the light leaves.
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#7fae56');
    g.addColorStop(1, '#5d8f43');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Dirt patches.
    for (const p of world.patches) {
      if (!this.onScreen(p.x, p.y, p.rx + 40)) continue;
      ctx.fillStyle = 'rgba(146, 110, 66, 0.5)';
      ctx.beginPath();
      ctx.ellipse(p.x - cam.x, p.y - cam.y, p.rx, p.ry, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // The pond: deep blue, ringed with reeds.
    const pond = world.pond;
    if (this.onScreen(pond.x, pond.y, pond.rx + 40)) {
      ctx.fillStyle = '#3f7fa8';
      ctx.beginPath();
      ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      ctx.ellipse(pond.x - cam.x - 30, pond.y - cam.y - 26, pond.rx * 0.55, pond.ry * 0.4, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4d7a3a';
      ctx.lineWidth = 3;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const rx = pond.x + Math.cos(a) * pond.rx;
        const ry = pond.y + Math.sin(a) * pond.ry;
        ctx.beginPath();
        ctx.moveTo(rx - cam.x, ry - cam.y);
        ctx.lineTo(rx - cam.x + Math.sin(a * 3) * 6, ry - cam.y - 14);
        ctx.stroke();
      }
    }

    // Grass tufts and flowers.
    ctx.strokeStyle = 'rgba(46, 94, 32, 0.8)';
    ctx.lineWidth = 1.6;
    for (const t of world.tufts) {
      if (!this.onScreen(t.x, t.y, 20)) continue;
      ctx.beginPath();
      ctx.moveTo(t.x - cam.x, t.y - cam.y);
      ctx.lineTo(t.x - cam.x + t.lean, t.y - cam.y - 9);
      ctx.stroke();
    }
    for (const f of world.flowers) {
      if (!this.onScreen(f.x, f.y, 12)) continue;
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(f.x - cam.x, f.y - cam.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bushes: leafy mounds, red berries while they last.
    for (const b of world.bushes) {
      if (!this.onScreen(b.x, b.y, 60)) continue;
      const s = b.size;
      ctx.fillStyle = '#3f7a33';
      ctx.beginPath();
      ctx.arc(b.x - cam.x, b.y - cam.y - 8 * s, 20 * s, 0, Math.PI * 2);
      ctx.arc(b.x - cam.x - 14 * s, b.y - cam.y, 15 * s, 0, Math.PI * 2);
      ctx.arc(b.x - cam.x + 14 * s, b.y - cam.y, 15 * s, 0, Math.PI * 2);
      ctx.fill();
      if (b.berries > 0) {
        ctx.fillStyle = '#d94f70';
        for (let i = 0; i < b.berries; i++) {
          const a = (i / CONFIG.bushBerries) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(b.x - cam.x + Math.cos(a) * 13 * s, b.y - cam.y - 6 * s + Math.sin(a) * 7 * s, 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Rocks: grey slabs, cracked as they are worked.
    for (const r of world.rocks) {
      if (!this.onScreen(r.x, r.y, 60)) continue;
      const s = r.size;
      ctx.fillStyle = '#8b939c';
      ctx.beginPath();
      ctx.moveTo(r.x - cam.x - 20 * s, r.y - cam.y + 10 * s);
      ctx.lineTo(r.x - cam.x - 12 * s, r.y - cam.y - 14 * s);
      ctx.lineTo(r.x - cam.x + 8 * s, r.y - cam.y - 18 * s);
      ctx.lineTo(r.x - cam.x + 20 * s, r.y - cam.y + 8 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.moveTo(r.x - cam.x - 12 * s, r.y - cam.y - 14 * s);
      ctx.lineTo(r.x - cam.x + 8 * s, r.y - cam.y - 18 * s);
      ctx.lineTo(r.x - cam.x + 2 * s, r.y - cam.y - 4 * s);
      ctx.closePath();
      ctx.fill();
      if (r.hitsLeft < CONFIG.rockHits) {
        ctx.strokeStyle = '#5c646d';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(r.x - cam.x - 6 * s, r.y - cam.y - 12 * s);
        ctx.lineTo(r.x - cam.x + 2 * s, r.y - cam.y);
        ctx.lineTo(r.x - cam.x - 2 * s, r.y - cam.y + 8 * s);
        ctx.stroke();
      }
    }

    // Depth order: trees, buildings, wolves and the player, by their feet.
    const drawables = [];
    for (const t of world.trees) {
      if (t.hitsLeft > 0) drawables.push({ y: t.y, draw: () => this.drawTree(t) });
    }
    for (const b of buildings.list) {
      drawables.push({ y: b.y, draw: () => this.drawBuilding(b, game) });
    }
    for (const w of wolves.wolves) {
      if (w.alive) drawables.push({ y: w.y, draw: () => this.drawWolf(w) });
    }
    drawables.push({ y: player.y, draw: () => this.drawPlayer(player, game) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();

    particles.draw(ctx, cam);

    // Floating texts: +2 wood, -10, cooked! — the game's small replies.
    ctx.textAlign = 'center';
    for (const f of game.floaters) {
      ctx.globalAlpha = Math.max(0, 1 - f.life / f.maxLife);
      ctx.font = FONT(15, '700');
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x - cam.x, f.y - cam.y - f.life * 34);
    }
    ctx.globalAlpha = 1;

    this.drawLight(game, light, night);
    this.drawHud(game, W, H);
    if (game.state !== 'playing') this.drawOverlay(game, W, H);
  }

  onScreen(x, y, pad) {
    const cam = this.camera;
    return x > cam.x - pad && x < cam.x + cam.w + pad && y > cam.y - pad && y < cam.y + cam.h + pad;
  }

  drawTree(t) {
    const { ctx } = this;
    const cam = this.camera;
    const s = t.size;
    const sway = Math.sin(Date.now() / 1400 + t.sway) * 1.5;
    const x = t.x - cam.x;
    const y = t.y - cam.y;
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(x - 4 * s, y - 16 * s, 8 * s, 18 * s);
    if (t.kind === 'pine') {
      ctx.fillStyle = '#2f6b2e';
      for (let i = 0; i < 3; i++) {
        const wdt = (30 - i * 7) * s;
        const yy = y - (18 + i * 16) * s;
        ctx.beginPath();
        ctx.moveTo(x - wdt, yy);
        ctx.lineTo(x + sway * (i + 1) * 0.3, yy - 24 * s);
        ctx.lineTo(x + wdt, yy);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#4d8a37';
      ctx.beginPath();
      ctx.arc(x + sway, y - 34 * s, 24 * s, 0, Math.PI * 2);
      ctx.arc(x - 16 * s, y - 22 * s, 16 * s, 0, Math.PI * 2);
      ctx.arc(x + 16 * s, y - 22 * s, 16 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6fb04e';
      ctx.beginPath();
      ctx.arc(x + sway - 6 * s, y - 40 * s, 12 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    if (t.hitsLeft < CONFIG.treeHits) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = FONT(13, '700');
      ctx.textAlign = 'center';
      ctx.fillText('×'.repeat(CONFIG.treeHits - t.hitsLeft), x, y - 62 * s);
    }
  }

  drawBuilding(b, game) {
    const { ctx } = this;
    const cam = this.camera;
    const x = b.x - cam.x;
    const y = b.y - cam.y;
    if (b.type === 'campfire') {
      // Stone ring.
      ctx.fillStyle = '#7d838a';
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 10, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Logs.
      ctx.strokeStyle = '#5d3a1e';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x - 12, y + 4);
      ctx.lineTo(x + 12, y - 2);
      ctx.moveTo(x + 12, y + 4);
      ctx.lineTo(x - 12, y - 2);
      ctx.stroke();
      // Flame: three licking tongues, always moving.
      const flick = Math.sin(Date.now() / 90 + b.born * 7) * 3 + Math.sin(Date.now() / 47) * 2;
      ctx.fillStyle = '#ff9a2e';
      ctx.beginPath();
      ctx.moveTo(x - 11, y);
      ctx.quadraticCurveTo(x - 8 + flick, y - 26, x + flick * 0.4, y - 34);
      ctx.quadraticCurveTo(x + 8 + flick, y - 26, x + 11, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.moveTo(x - 6, y);
      ctx.quadraticCurveTo(x - 4, y - 16, x + flick * 0.3, y - 22);
      ctx.quadraticCurveTo(x + 5, y - 14, x + 6, y);
      ctx.closePath();
      ctx.fill();
      // Warm glow on the ground.
      const glow = ctx.createRadialGradient(x, y, 4, x, y, 90);
      glow.addColorStop(0, 'rgba(255, 170, 60, 0.28)');
      glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, 90, 0, Math.PI * 2);
      ctx.fill();
      game.particles.embers(b.x, b.y, 0.016);
    } else {
      // Shelter: a lean-to of lashed logs under a thatch roof.
      ctx.fillStyle = '#7a5230';
      ctx.beginPath();
      ctx.moveTo(x - 34, y + 6);
      ctx.lineTo(x - 26, y - 30);
      ctx.lineTo(x + 26, y - 30);
      ctx.lineTo(x + 34, y + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a8845a';
      ctx.beginPath();
      ctx.moveTo(x - 30, y - 28);
      ctx.lineTo(x, y - 44);
      ctx.lineTo(x + 30, y - 28);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#5d3a1e';
      ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(x + i * 12, y - 30);
        ctx.lineTo(x + i * 12, y + 4);
        ctx.stroke();
      }
      ctx.fillStyle = '#3c2a16';
      ctx.fillRect(x - 10, y - 14, 20, 20);
    }
  }

  drawWolf(w) {
    const { ctx } = this;
    const cam = this.camera;
    const x = w.x - cam.x;
    const y = w.y - cam.y;
    const run = w.state === 'hunt' ? Math.sin(w.phase) * 3 : 0;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body, head, ears, tail — a grey shape the player reads at a glance.
    ctx.fillStyle = '#5a5f6b';
    ctx.beginPath();
    ctx.ellipse(x, y, 22, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6d7280';
    ctx.beginPath();
    ctx.arc(x + 20 * w.face, y - 6 + run * 0.3, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a5f6b';
    ctx.beginPath();
    ctx.moveTo(x + 14 * w.face, y - 14);
    ctx.lineTo(x + 17 * w.face, y - 24);
    ctx.lineTo(x + 22 * w.face, y - 13);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 20, y - 2);
    ctx.quadraticCurveTo(x - 32, y - 8 + run, x - 30, y + 4);
    ctx.quadraticCurveTo(x - 24, y + 2, x - 20, y + 4);
    ctx.fill();
    // Legs, mid-stride.
    ctx.strokeStyle = '#4a4e59';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 6);
    ctx.lineTo(x - 12 + run, y + 14);
    ctx.moveTo(x + 12, y + 6);
    ctx.lineTo(x + 12 - run, y + 14);
    ctx.stroke();
    // Eyes: two amber dots, the only warm thing on it — and at night
    // they glow, so the threat reads in the dark.
    ctx.save();
    ctx.shadowColor = '#ffb347';
    ctx.shadowBlur = 7;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(x + 22 * w.face, y - 8, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Wound marks.
    if (w.hp < CONFIG.wolfMaxHp) {
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(x - 8, y - 12, 16 * (w.hp / CONFIG.wolfMaxHp), 3);
    }
  }

  drawPlayer(player, game) {
    const { ctx } = this;
    const cam = this.camera;
    const x = player.x - cam.x;
    const y = player.y - cam.y;
    const bob = player.moving ? Math.sin(player.stepPhase) * 2 : 0;
    const swing = player.axeCooldown > 0
      ? Math.sin((1 - player.axeCooldown / CONFIG.axeCooldownSeconds) * Math.PI) * -0.9
      : 0;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y + 14, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak: the wanderer's ember-red coat.
    ctx.fillStyle = player.hurtFlash > 0 ? '#ff6b5e' : '#b8432f';
    ctx.beginPath();
    ctx.moveTo(x, y - 26 + bob);
    ctx.quadraticCurveTo(x - 13, y - 8, x - 11, y + 12);
    ctx.lineTo(x + 11, y + 12);
    ctx.quadraticCurveTo(x + 13, y - 8, x, y - 26 + bob);
    ctx.fill();
    // Hood and face.
    ctx.fillStyle = '#8e2f22';
    ctx.beginPath();
    ctx.arc(x, y - 24 + bob, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath();
    ctx.arc(x + 3 * player.face, y - 23 + bob, 5.5, 0, Math.PI * 2);
    ctx.fill();
    // The axe, carried over the shoulder, swinging when it works.
    ctx.save();
    ctx.translate(x + 10 * player.face, y - 8 + bob);
    ctx.rotate(player.face * (0.5 + swing));
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(0, -12);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(10 * player.face, -8);
    ctx.lineTo(0, -4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Torch flame when one is lit.
    if (player.inventory.torch > 0 && game.cycle.isNight) {
      const flick = Math.sin(Date.now() / 80) * 2;
      ctx.fillStyle = '#ff9a2e';
      ctx.beginPath();
      ctx.arc(x - 12 * player.face, y - 20 + bob + flick * 0.4, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.arc(x - 12 * player.face, y - 20 + bob, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Cooked-meal smoke while the pot is on.
    if (player.cooking) {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.font = FONT(12, '700');
      ctx.textAlign = 'center';
      ctx.fillText('cooking…', x, y - 40 + bob);
    }
  }

  drawLight(game, light, night) {
    const { ctx } = this;
    const { player, buildings, cycle } = game;
    const cam = this.camera;
    const W = cam.w;
    const H = cam.h;
    if (light >= 0.98) return;
    // Night falls as a blue sheet on its own canvas; fires and the
    // torch punch holes in that sheet, and the sheet is laid over the
    // scene, so the firelight reads and nothing is erased.
    const lctx = this.lightCtx;
    lctx.clearRect(0, 0, W, H);
    const darkness = 1 - light;
    lctx.fillStyle = `rgba(8, 16, 48, ${(darkness * 0.6).toFixed(3)})`;
    lctx.fillRect(0, 0, W, H);
    lctx.globalCompositeOperation = 'destination-out';
    const holes = [];
    for (const b of buildings.campfires) {
      holes.push({ x: b.x - cam.x, y: b.y - cam.y, r: 300 });
    }
    if (player.inventory.torch > 0) {
      holes.push({ x: player.x - cam.x, y: player.y - cam.y, r: 220 });
    }
    holes.push({ x: player.x - cam.x, y: player.y - cam.y, r: 150 });
    for (const hole of holes) {
      const grad = lctx.createRadialGradient(hole.x, hole.y, 10, hole.x, hole.y, hole.r);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(0.7, 'rgba(0,0,0,0.55)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = grad;
      lctx.beginPath();
      lctx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
      lctx.fill();
    }
    lctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.lightCanvas, 0, 0, W, H);
    // Warm firelight spilling over the dark, so a lit camp reads.
    for (const b of buildings.campfires) {
      const x = b.x - cam.x;
      const y = b.y - cam.y;
      const glow = ctx.createRadialGradient(x, y, 10, x, y, 220);
      glow.addColorStop(0, 'rgba(255, 160, 60, 0.16)');
      glow.addColorStop(1, 'rgba(255, 160, 60, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, 220, 0, Math.PI * 2);
      ctx.fill();
    }
    // Dawn and dusk tint the whole vale amber.
    if (cycle.phase() === 'dawn' || cycle.phase() === 'dusk') {
      ctx.fillStyle = 'rgba(255, 150, 60, 0.08)';
      ctx.fillRect(0, 0, W, H);
    }
    if (night) {
      // Stars, pinned to the sky, not the world.
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 40; i++) {
        const sx = ((i * 173) % W) + Math.sin(i * 7.3) * 8;
        const sy = ((i * 97) % (H * 0.45)) + 8;
        ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(Date.now() / 900 + i));
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
  }

  drawHud(game, W, H) {
    const { ctx } = this;
    const { player, cycle, wolves } = game;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // Top-left status panel: day and clock, then the three meters.
    ctx.fillStyle = 'rgba(12, 18, 12, 0.55)';
    this.roundRect(14, 12, 268, 118, 10);
    ctx.fill();
    ctx.fillStyle = '#f5edd8';
    ctx.font = FONT(17, '800');
    ctx.fillText(`Day ${cycle.day} — ${cycle.label().split(' ')[0]}`, 26, 36);
    this.drawClock(cycle, 252, 32);
    this.drawBar(26, 50, 180, 12, player.hp / 100, '#e05252', 'HP');
    this.drawBar(26, 70, 180, 12, player.hunger / 100, '#f2a541', 'Hunger');
    this.drawBar(26, 90, 180, 12, player.warmth / 100, '#5aa9e6', 'Warmth');
    ctx.font = FONT(11, '600');
    ctx.fillStyle = player.hp < 30 ? '#ff8a7a' : '#d8e6c8';
    ctx.fillText(player.hp < 30 ? 'You are hurt — find shelter or fire' : '', 26, 122);

    // Top-right: the score and the night's threat count.
    ctx.fillStyle = 'rgba(12, 18, 12, 0.55)';
    this.roundRect(W - 214, 12, 200, 64, 10);
    ctx.fill();
    ctx.fillStyle = '#f5edd8';
    ctx.font = FONT(16, '800');
    ctx.fillText(`Score ${game.score}`, W - 200, 36);
    ctx.font = FONT(12, '600');
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(`Wolves beaten ${game.wolvesBeaten}`, W - 200, 58);
    if (cycle.isNight && wolves.aliveCount > 0) {
      ctx.fillStyle = '#ff8a7a';
      ctx.fillText(`⚠ ${wolves.aliveCount} ${wolves.aliveCount === 1 ? 'wolf' : 'wolves'} hunting`, W - 200, 76);
    }

    // Objective banner, top centre: always one clear next step.
    ctx.font = FONT(14, '700');
    const objective = game.objective();
    const ow = ctx.measureText(objective).width + 28;
    ctx.fillStyle = 'rgba(12, 18, 12, 0.55)';
    this.roundRect((W - ow) / 2, 12, ow, 30, 15);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.textAlign = 'center';
    ctx.fillText(objective, W / 2, 32);
    ctx.textAlign = 'left';

    // Hotbar, bottom centre: five slots, counts, keys.
    const slot = 62;
    const gap = 8;
    const total = ITEMS.length * slot + (ITEMS.length - 1) * gap;
    let x = (W - total) / 2;
    const y = H - 78;
    ITEMS.forEach((item, i) => {
      const count = player.inventory[item.kind] || 0;
      const selected = game.selectedItem === i;
      ctx.fillStyle = selected ? 'rgba(242, 193, 78, 0.9)' : 'rgba(12, 18, 12, 0.6)';
      this.roundRect(x, y, slot, 62, 8);
      ctx.fill();
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.arc(x + 18, y + 22, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5edd8';
      ctx.font = FONT(15, '800');
      ctx.fillText(String(count), x + 34, y + 27);
      ctx.font = FONT(10, '600');
      ctx.fillStyle = '#cfe0bd';
      ctx.fillText(item.name, x + 8, y + 46);
      ctx.fillStyle = 'rgba(245,237,216,0.6)';
      ctx.font = FONT(10, '700');
      ctx.fillText(item.key, x + slot - 16, y + 14);
      x += slot + gap;
    });

    // Build bar, above the hotbar, when the player is choosing a build.
    if (game.buildMenu) {
      const lines = game.buildMenu;
      const bw = 420;
      const bh = 26 + lines.length * 24;
      ctx.fillStyle = 'rgba(12, 18, 12, 0.72)';
      this.roundRect((W - bw) / 2, H - 78 - bh - 10, bw, bh, 10);
      ctx.fill();
      ctx.fillStyle = '#ffe9b0';
      ctx.font = FONT(13, '800');
      ctx.textAlign = 'center';
      ctx.fillText('Build — click a spot, or press B to close', W / 2, H - 78 - bh + 16);
      ctx.font = FONT(12, '600');
      lines.forEach((line, i) => {
        ctx.fillStyle = line.ok ? '#d8f7c8' : '#ff9d8a';
        ctx.fillText(line.text, W / 2, H - 78 - bh + 40 + i * 24);
      });
      ctx.textAlign = 'left';
    }

    // Controls hint, bottom-left, sized to its own text so it never
    // runs under the hotbar.
    const hint = 'WASD move · E gather · Click chop / fight · F eat · C cook · B build · T torch';
    ctx.font = FONT(11, '600');
    const hintW = Math.min(430, ctx.measureText(hint).width + 20);
    ctx.fillStyle = 'rgba(12, 18, 12, 0.45)';
    this.roundRect(14, H - 40, hintW, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#e8e2cf';
    ctx.fillText(hint, 24, H - 22);

    // Hurt vignette: the screen edges close in as health falls.
    if (player.hp < 35 && player.alive) {
      const a = (1 - player.hp / 35) * 0.35;
      const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.75);
      vg.addColorStop(0, 'rgba(180,20,20,0)');
      vg.addColorStop(1, `rgba(180,20,20,${a.toFixed(2)})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
    }
  }

  drawClock(cycle, cx, cy) {
    const { ctx } = this;
    ctx.strokeStyle = 'rgba(245,237,216,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.stroke();
    const a = cycle.fraction() * Math.PI * 2 - Math.PI / 2;
    const hx = cx + Math.cos(a) * 9;
    const hy = cy + Math.sin(a) * 9;
    ctx.fillStyle = cycle.isNight ? '#dfe8ff' : '#ffd23e';
    ctx.beginPath();
    ctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBar(x, y, w, h, frac, color, label) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    this.roundRect(x, y, w, h, h / 2);
    ctx.fill();
    ctx.fillStyle = color;
    if (frac > 0) {
      this.roundRect(x, y, Math.max(h, w * Math.max(0, Math.min(1, frac))), h, h / 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f5edd8';
    ctx.font = FONT(10, '700');
    ctx.fillText(label, x + w + 8, y + h - 2);
  }

  roundRect(x, y, w, h, r) {
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  drawOverlay(game, W, H) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(8, 12, 8, 0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    if (game.state === 'title') {
      ctx.fillStyle = '#ffd23e';
      ctx.font = FONT(64, '800');
      ctx.fillText('EMBERFALL', W / 2, H / 2 - 130);
      ctx.fillStyle = '#f5edd8';
      ctx.font = FONT(22, '600');
      ctx.fillText('Survive the Ashen Vale — five nights, one fire, no help coming', W / 2, H / 2 - 88);
      ctx.font = FONT(16, '600');
      ctx.fillStyle = '#d8e6c8';
      ctx.fillText('Gather wood and stone by day. Raise a campfire before dark.', W / 2, H / 2 - 44);
      ctx.fillText('Wolves hunt at night. Eat to live. Warmth is life after dusk.', W / 2, H / 2 - 18);
      ctx.fillStyle = '#ffe9b0';
      ctx.font = FONT(18, '800');
      ctx.fillText('Click to begin — WASD to move, E to gather, click to chop and fight', W / 2, H / 2 + 34);
      ctx.fillStyle = 'rgba(245,237,216,0.7)';
      ctx.font = FONT(13, '600');
      ctx.fillText('F eat · C cook by a fire · B build · T torch · P pause · M mute', W / 2, H / 2 + 66);
    } else if (game.state === 'paused') {
      ctx.fillStyle = '#f5edd8';
      ctx.font = FONT(44, '800');
      ctx.fillText('Paused', W / 2, H / 2 - 10);
      ctx.font = FONT(16, '600');
      ctx.fillText('Press P or click to carry on', W / 2, H / 2 + 28);
    } else if (game.state === 'over') {
      ctx.fillStyle = '#ff8a7a';
      ctx.font = FONT(52, '800');
      ctx.fillText('The vale keeps you', W / 2, H / 2 - 80);
      ctx.fillStyle = '#f5edd8';
      ctx.font = FONT(20, '600');
      ctx.fillText(`You survived ${game.cycle.day - 1} ${game.cycle.day - 1 === 1 ? 'night' : 'nights'} · score ${game.score}`, W / 2, H / 2 - 36);
      ctx.fillText('Press R to try the vale again', W / 2, H / 2 + 8);
    } else if (game.state === 'won') {
      ctx.fillStyle = '#ffd23e';
      ctx.font = FONT(52, '800');
      ctx.fillText('Dawn of the sixth day', W / 2, H / 2 - 80);
      ctx.fillStyle = '#f5edd8';
      ctx.font = FONT(20, '600');
      ctx.fillText(`Five nights survived · ${game.wolvesBeaten} wolves beaten · score ${game.score}`, W / 2, H / 2 - 36);
      ctx.fillText('The vale is yours. Press R to survive it again.', W / 2, H / 2 + 8);
    }
    ctx.textAlign = 'left';
  }
}
