// Small visual truths: embers that rise from a fire, leaves that drift
// off an oak, blood-free puffs where the axe lands, fireflies after
// dark. Particles never change the game, only how alive it looks.
export class Particles {
  constructor() {
    this.list = [];
  }

  spawn(x, y, opts) {
    const n = opts.count || 8;
    for (let i = 0; i < n; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (opts.speed || 40) * (0.4 + Math.random() * 0.8);
      this.list.push({
        x,
        y,
        vx: Math.cos(angle) * speed + (opts.vx || 0),
        vy: Math.sin(angle) * speed + (opts.vy || -30),
        life: 0,
        maxLife: (opts.life || 0.7) * (0.6 + Math.random() * 0.8),
        size: (opts.size || 3) * (0.7 + Math.random() * 0.6),
        color: opts.color || '#f2c14e',
        gravity: opts.gravity ?? 0,
        fade: opts.fade ?? true,
      });
    }
    if (this.list.length > 420) this.list.splice(0, this.list.length - 420);
  }

  embers(x, y, dt) {
    // A steady trickle while a fire burns; call once a frame.
    if (Math.random() < dt * 22) {
      this.spawn(x + (Math.random() - 0.5) * 26, y - 6, {
        count: 1, speed: 12, vy: -46, life: 1.1, size: 2.4,
        color: Math.random() < 0.5 ? '#ffb347' : '#ff7847', gravity: -14,
      });
    }
  }

  fireflies(x, y, dt, count) {
    if (Math.random() < dt * count) {
      this.spawn(x + (Math.random() - 0.5) * 500, y + (Math.random() - 0.5) * 320, {
        count: 1, speed: 8, vy: 0, life: 2.4, size: 2.2, color: '#d8f79a', gravity: 0,
      });
    }
  }

  update(dt) {
    for (const p of this.list) {
      p.life += dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.list = this.list.filter((p) => p.life < p.maxLife);
  }

  draw(ctx, camera) {
    for (const p of this.list) {
      const alpha = p.fade ? 1 - p.life / p.maxLife : 1;
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - camera.x, p.y - camera.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
