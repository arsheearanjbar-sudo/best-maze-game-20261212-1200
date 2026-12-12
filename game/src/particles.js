// particles.js — lantern embers, gate sparkles, treasure bursts, hit sparks.
// Positions are in cell coordinates so they ride the camera for free.

export function createParticles() {
  return { list: [] };
}

export function burst(particles, x, y, count, colour, speed, life, size) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = (0.25 + Math.random() * 0.75) * (speed || 1.6);
    particles.list.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 0.5,
      life: (life || 0.8) * (0.5 + Math.random() * 0.8),
      age: 0,
      colour,
      size: (size || 3) * (0.6 + Math.random() * 0.9),
      gravity: 1.4,
    });
  }
}

export function ember(particles, x, y) {
  particles.list.push({
    x: x + (Math.random() - 0.5) * 0.5,
    y: y + (Math.random() - 0.5) * 0.5,
    vx: (Math.random() - 0.5) * 0.25,
    vy: -0.35 - Math.random() * 0.4,
    life: 0.9 + Math.random() * 0.9,
    age: 0,
    colour: Math.random() < 0.3 ? "#ffd166" : "#ff9a3d",
    size: 1.6 + Math.random() * 2.2,
    gravity: -0.12,
  });
}

export function updateParticles(particles, dt) {
  const list = particles.list;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.age += dt;
    if (p.age >= p.life) {
      list.splice(i, 1);
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  if (list.length > 420) list.splice(0, list.length - 420);
}

export function drawParticles(ctx, particles, toScreen, cell) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const p of particles.list) {
    const fade = 1 - p.age / p.life;
    const s = toScreen(p.x, p.y);
    ctx.globalAlpha = Math.max(0, fade) * 0.9;
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(s.x, s.y, Math.max(0.6, p.size * fade * (cell / 46)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
