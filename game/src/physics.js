// Tumbleworks' own physics: circles and oriented boxes, gravity, impulses,
// ropes and pins, balloons, rockets and bombs. Plain semi-implicit Euler with
// a small fixed step, a few solver passes, and no library anywhere.
import { GRAVITY } from './config.js';

let nextId = 1;

/** Make a body. Circles carry r; boxes carry w/h. Static bodies never move. */
export function createBody(opts) {
  const body = {
    id: nextId++,
    shape: opts.shape,
    kind: opts.kind || 'part',
    material: opts.material || 'wood',
    x: opts.x, y: opts.y,
    vx: 0, vy: 0,
    angle: opts.angle || 0, av: 0,
    w: opts.w || 0, h: opts.h || 0, r: opts.r || 0,
    restitution: opts.restitution ?? 0.2,
    friction: opts.friction ?? 0.5,
    density: opts.density ?? 1,
    static: !!opts.static,
    // per-kind behaviour
    fuse: opts.fuse ?? 0,        // bomb: seconds until it blows on its own
    thrust: opts.thrust ?? 0,    // rocket: force while burning
    burn: opts.burn ?? 0,        // rocket: seconds of fuel left
    lit: !!opts.lit,             // rocket: burning now
    lift: opts.lift ?? 0,        // balloon: upward pull
    homeX: opts.x, homeY: opts.y,
    dead: false,
    flash: 0,                    // hit flash, decays
  };
  const area = body.shape === 'circle' ? Math.PI * body.r * body.r : body.w * body.h;
  body.mass = body.static ? Infinity : Math.max(0.2, area * body.density / 900);
  body.invMass = body.static ? 0 : 1 / body.mass;
  body.inertia = body.static ? Infinity : body.shape === 'circle'
    ? 0.5 * body.mass * body.r * body.r
    : (body.mass * (body.w * body.w + body.h * body.h)) / 12;
  body.invInertia = body.static ? 0 : 1 / body.inertia;
  return body;
}

export function bodyCorners(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const hw = b.w / 2, hh = b.h / 2;
  return [
    { x: b.x - hw * c + hh * s, y: b.y - hw * s - hh * c },
    { x: b.x + hw * c + hh * s, y: b.y + hw * s - hh * c },
    { x: b.x + hw * c - hh * s, y: b.y + hw * s + hh * c },
    { x: b.x - hw * c - hh * s, y: b.y - hw * s + hh * c },
  ];
}

function axesOf(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  return [{ x: c, y: s }, { x: -s, y: c }];
}

function projectBox(b, ax) {
  let min = Infinity, max = -Infinity;
  for (const p of bodyCorners(b)) {
    const d = p.x * ax.x + p.y * ax.y;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function overlapOnAxis(a, b, ax) {
  const pa = projectBox(a, ax), pb = projectBox(b, ax);
  return Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
}

/** A point is inside an oriented box (with a small tolerance). */
function pointInBox(b, px, py, eps) {
  const cos = Math.cos(-b.angle), sin = Math.sin(-b.angle);
  const lx = (px - b.x) * cos - (py - b.y) * sin;
  const ly = (px - b.x) * sin + (py - b.y) * cos;
  return Math.abs(lx) <= b.w / 2 + eps && Math.abs(ly) <= b.h / 2 + eps;
}

/** Find a contact between two boxes with the separating-axis test. The
 * contact point is the average of the corners that lie inside the other
 * box — the real support points. A midpoint of the two centres would put
 * the push off-centre under a wide platform and tip the box for no reason. */
function collideBoxBox(a, b) {
  const axes = [...axesOf(a), ...axesOf(b)];
  let bestOverlap = Infinity, bestAxis = null;
  for (const ax of axes) {
    const ov = overlapOnAxis(a, b, ax);
    if (ov <= 0) return null;
    if (ov < bestOverlap) { bestOverlap = ov; bestAxis = ax; }
  }
  // Face the axis from a toward b.
  let nx = bestAxis.x, ny = bestAxis.y;
  const dx = b.x - a.x, dy = b.y - a.y;
  if (dx * nx + dy * ny < 0) { nx = -nx; ny = -ny; }
  // Contact where the boxes actually touch: corners inside the other box.
  const pts = [];
  for (const p of bodyCorners(a)) if (pointInBox(b, p.x, p.y, 0.6)) pts.push(p);
  for (const p of bodyCorners(b)) if (pointInBox(a, p.x, p.y, 0.6)) pts.push(p);
  let px, py;
  if (pts.length > 0) {
    px = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    py = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  } else {
    px = (a.x + b.x) / 2; py = (a.y + b.y) / 2;
  }
  return { nx, ny, depth: bestOverlap, px, py };
}

/** Circle against an oriented box: closest point on the box to the centre.
 * The normal points from the circle toward the box, as resolveContact expects
 * for its first body (the circle) and second body (the box). */
function collideCircleBox(c, b) {
  const cos = Math.cos(-b.angle), sin = Math.sin(-b.angle);
  const dx = c.x - b.x, dy = c.y - b.y;
  const lx = dx * cos - dy * sin, ly = dx * sin + dy * cos;
  const qx = Math.max(-b.w / 2, Math.min(b.w / 2, lx));
  const qy = Math.max(-b.h / 2, Math.min(b.h / 2, ly));
  const wx = b.x + qx * Math.cos(b.angle) - qy * Math.sin(b.angle);
  const wy = b.y + qx * Math.sin(b.angle) + qy * Math.cos(b.angle);
  let nx = wx - c.x, ny = wy - c.y;
  const dist = Math.hypot(nx, ny);
  if (dist === 0) {
    // The centre is inside the box: push out through the nearest face.
    const toX = (b.w / 2 - Math.abs(lx)) / (b.w / 2);
    const toY = (b.h / 2 - Math.abs(ly)) / (b.h / 2);
    let lnx, lny;
    if (toX < toY) { lnx = lx >= 0 ? 1 : -1; lny = 0; }
    else { lnx = 0; lny = ly >= 0 ? 1 : -1; }
    const cA = Math.cos(b.angle), sA = Math.sin(b.angle);
    nx = lnx * cA - lny * sA;
    ny = lnx * sA + lny * cA;
    return { nx, ny, depth: c.r + 2, px: c.x + nx * 2, py: c.y + ny * 2 };
  }
  nx /= dist; ny /= dist;
  const depth = c.r - dist;
  if (depth <= 0 && (Math.abs(lx) > b.w / 2 || Math.abs(ly) > b.h / 2)) return null;
  return { nx, ny, depth: Math.max(depth, 0.5), px: wx, py: wy };
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const depth = a.r + b.r - dist;
  if (depth <= 0) return null;
  const nx = dist === 0 ? 1 : dx / dist, ny = dist === 0 ? 0 : dy / dist;
  return { nx, ny, depth, px: a.x + nx * a.r, py: a.y + ny * a.r };
}

/** One impulse at a contact point, with restitution and Coulomb friction. */
function resolveContact(a, b, contact, events) {
  const { nx, ny, depth, px, py } = contact;
  const rax = px - a.x, ray = py - a.y;
  const rbx = px - b.x, rby = py - b.y;
  // Push the overlap apart, split by inverse mass.
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return;
  const push = Math.max(depth - 0.5, 0) * 0.8;
  a.x -= nx * push * (a.invMass / totalInv);
  a.y -= ny * push * (a.invMass / totalInv);
  b.x += nx * push * (b.invMass / totalInv);
  b.y += ny * push * (b.invMass / totalInv);
  // Relative velocity at the contact point.
  const avx = a.vx - a.av * ray, avy = a.vy + a.av * rax;
  const bvx = b.vx - b.av * rby, bvy = b.vy + b.av * rbx;
  const rvx = bvx - avx, rvy = bvy - avy;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    // Restitution only for a real hit: a resting stack must not bounce
    // itself apart one small impact at a time.
    const e = vn < -90 ? Math.min(a.restitution, b.restitution) : 0;
    const raCross = rax * ny - ray * nx;
    const rbCross = rbx * ny - rby * nx;
    const denom = totalInv + raCross * raCross * a.invInertia + rbCross * rbCross * b.invInertia;
    const j = (-(1 + e) * vn) / denom;
    const ix = j * nx, iy = j * ny;
    a.vx -= ix * a.invMass; a.vy -= iy * a.invMass;
    a.av -= (rax * iy - ray * ix) * a.invInertia;
    b.vx += ix * b.invMass; b.vy += iy * b.invMass;
    b.av += (rbx * iy - rby * ix) * b.invInertia;
    if (-vn > 260) {
      events.push({ type: 'hit', x: px, y: py, power: -vn });
      a.flash = 1; b.flash = 1;
    }
    // Friction along the tangent.
    const tx = -ny, ty = nx;
    const vt = rvx * tx + rvy * ty;
    const mu = Math.sqrt(a.friction * b.friction);
    const jt = Math.max(-mu * j, Math.min(mu * j, -vt / denom));
    const fx = jt * tx, fy = jt * ty;
    a.vx -= fx * a.invMass; a.vy -= fy * a.invMass;
    a.av -= (rax * fy - ray * fx) * a.invInertia;
    b.vx += fx * b.invMass; b.vy += fy * b.invMass;
    b.av += (rbx * fy - rby * fx) * b.invInertia;
  }
}

/** A rope or pin: two anchor points (local to each body, or world-fixed). */
export function createLink(kind, a, b, ax, ay, bx, by, restLength) {
  return { kind, a, b, ax, ay, bx, by, restLength: restLength ?? 0, slack: kind === 'rope' };
}

function anchorWorld(body, lx, ly) {
  if (!body) return { x: lx, y: ly };
  const c = Math.cos(body.angle), s = Math.sin(body.angle);
  return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
}

/** Project a link's anchors together (pins) or stop them parting (ropes). */
function solveLink(link) {
  const pa = anchorWorld(link.a, link.ax, link.ay);
  const pb = anchorWorld(link.b, link.bx, link.by);
  let dx = pb.x - pa.x, dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy);
  if (dist === 0) return;
  const stretch = link.kind === 'pin' ? dist : Math.max(0, dist - link.restLength);
  if (stretch === 0) return;
  const nx = dx / dist, ny = dy / dist;
  const ia = link.a ? link.a.invMass : 0;
  const ib = link.b ? link.b.invMass : 0;
  const sum = ia + ib;
  if (sum === 0) return;
  const corr = stretch * 0.9;
  if (link.a) { link.a.x += nx * corr * (ia / sum); link.a.y += ny * corr * (ia / sum); }
  if (link.b) { link.b.x -= nx * corr * (ib / sum); link.b.y -= ny * corr * (ib / sum); }
}

/** A velocity pass for a link: remove the relative velocity of its anchors
 * along the link, so a pin really welds and a rope really holds. Without
 * this a rocket only drags its pin by position and tears away. */
function solveLinkVelocity(link) {
  const pa = anchorWorld(link.a, link.ax, link.ay);
  const pb = anchorWorld(link.b, link.bx, link.by);
  let dx = pb.x - pa.x, dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy);
  if (dist === 0) return;
  const nx = dx / dist, ny = dy / dist;
  const velAt = (body, lx, ly) => {
    if (!body) return { vx: 0, vy: 0 };
    const c = Math.cos(body.angle), s = Math.sin(body.angle);
    const rx = lx * c - ly * s, ry = lx * s + ly * c;
    return { vx: body.vx - body.av * ry, vy: body.vy + body.av * rx, rx, ry };
  };
  const va = velAt(link.a, link.ax, link.ay);
  const vb = velAt(link.b, link.bx, link.by);
  const rvx = vb.vx - va.vx, rvy = vb.vy - va.vy;
  const vn = rvx * nx + rvy * ny;
  // A rope only pulls when it is taut and the anchors are parting.
  const slack = link.kind === 'rope' && (dist < link.restLength || vn <= 0);
  if (!slack && Math.abs(vn) >= 0.01) {
    const ia = link.a ? link.a.invMass : 0;
    const ib = link.b ? link.b.invMass : 0;
    const raCross = va.rx * ny - va.ry * nx;
    const rbCross = vb.rx * ny - vb.ry * nx;
    const denom = ia + ib
      + (link.a ? raCross * raCross * link.a.invInertia : 0)
      + (link.b ? rbCross * rbCross * link.b.invInertia : 0);
    if (denom !== 0) {
      const j = -vn / denom;
      const ix = j * nx, iy = j * ny;
      if (link.a) {
        link.a.vx -= ix * ia; link.a.vy -= iy * ia;
        link.a.av -= (va.rx * iy - va.ry * ix) * link.a.invInertia;
      }
      if (link.b) {
        link.b.vx += ix * ib; link.b.vy += iy * ib;
        link.b.av += (vb.rx * iy - vb.ry * ix) * link.b.invInertia;
      }
    }
  }
  // A weld also locks the relative angle: the two bodies must spin together,
  // so a rocket bolted to a chassis keeps pointing the way it was bolted.
  // A pin is a pivot and deliberately lets the bodies spin apart.
  if (link.kind === 'weld' && link.a && link.b) {
    const denomA = link.a.invInertia + link.b.invInertia;
    if (denomA > 0) {
      const ja = (link.b.av - link.a.av) / denomA;
      link.a.av += ja * link.a.invInertia;
      link.b.av -= ja * link.b.invInertia;
    }
  }
}

export class Engine {
  constructor(width, height, rng) {
    this.width = width;
    this.height = height;
    this.bodies = [];
    this.links = [];
    this.particles = [];
    this.gravityOn = true;
    this.timeScale = 1;
    this.gravity = GRAVITY;
    this.events = [];
    // The seeded generator the world was built with, when it has one.
    // Every random-looking choice in here (blast spin, particle spray,
    // exhaust jitter) draws from it, so a staged scene with a fixed seed
    // replays exactly; without a seed the engine falls back to Math.random.
    this.rng = rng || null;
  }

  nextRandom() {
    return this.rng ? this.rng.next() : Math.random();
  }

  add(body) {
    if (this.bodies.length >= 140) return null;
    this.bodies.push(body);
    return body;
  }

  remove(body) {
    body.dead = true;
    this.links = this.links.filter((l) => l.a !== body && l.b !== body);
  }

  sweep() {
    this.bodies = this.bodies.filter((b) => !b.dead);
  }

  /** Radial blast: everything nearby is thrown outward. */
  explode(x, y, radius, power) {
    for (const b of this.bodies) {
      if (b.static) continue;
      const dx = b.x - x, dy = b.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > radius) continue;
      const fall = 1 - d / radius;
      const imp = power * fall;
      b.vx += (dx / d) * imp / b.mass;
      b.vy += (dy / d) * imp / b.mass - imp * 0.25 / b.mass;
      b.av += (this.nextRandom() - 0.5) * 6 * fall;
      b.flash = 1;
    }
    for (let i = 0; i < 26; i += 1) {
      const a = this.nextRandom() * Math.PI * 2;
      const sp = 60 + this.nextRandom() * 320;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80,
        life: 0.5 + this.nextRandom() * 0.6, max: 1.1, size: 3 + this.nextRandom() * 6,
        color: ['#ff9d2e', '#ff5a2e', '#ffd23e', '#8a8f98'][i % 4], gravity: 300,
      });
    }
    this.events.push({ type: 'boom', x, y, power });
  }

  burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = this.nextRandom() * Math.PI * 2;
      const sp = speed * (0.3 + this.nextRandom() * 0.7);
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0.4 + this.nextRandom() * 0.5, max: 0.9, size: 2 + this.nextRandom() * 4,
        color, gravity: 140,
      });
    }
  }

  step(dt) {
    const events = [];
    this.events = events;
    const g = this.gravityOn ? this.gravity : 0;
    for (const b of this.bodies) {
      if (b.static || b.dead) continue;
      if (b.lift > 0) {
        // Balloon: floats up, drifts, never falls.
        b.vy += -b.lift * dt;
        b.vy *= (1 - 1.6 * dt);
        b.vx *= (1 - 0.8 * dt);
      } else {
        b.vy += g * dt;
      }
      if (b.lit && b.burn > 0) {
        b.burn -= dt;
        const c = Math.cos(b.angle), s = Math.sin(b.angle);
        b.vx += c * b.thrust * dt / b.mass;
        b.vy += s * b.thrust * dt / b.mass;
        this.particles.push({
          x: b.x - c * (b.w / 2 + 6), y: b.y - s * (b.w / 2 + 6),
          vx: -c * 120 + (this.nextRandom() - 0.5) * 60, vy: -s * 120 + (this.nextRandom() - 0.5) * 60,
          life: 0.35, max: 0.35, size: 4 + this.nextRandom() * 4,
          color: ['#ff9d2e', '#ffd23e', '#ff5a2e'][Math.floor(this.nextRandom() * 3)], gravity: -60,
        });
        if (b.burn <= 0) b.lit = false;
      }
      if (b.fuse > 0) {
        b.fuse -= dt;
        if (b.fuse <= 0) {
          events.push({ type: 'detonate', body: b });
          b.dead = true;
          this.explode(b.x, b.y, 190, 520);
        }
      }
      b.vx *= (1 - 0.02 * dt);
      b.av *= (1 - 0.4 * dt);
      if (b.vx > 1400) b.vx = 1400; if (b.vx < -1400) b.vx = -1400;
      if (b.vy > 1600) b.vy = 1600; if (b.vy < -1600) b.vy = -1600;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.av * dt;
      if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 4);
    }
    // Keep everything inside the walls.
    for (const b of this.bodies) {
      if (b.static || b.dead) continue;
      const rad = b.shape === 'circle' ? b.r : Math.max(b.w, b.h) / 2;
      if (b.y + rad > this.height) {
        b.y = this.height - rad;
        if (b.vy > 0) b.vy = -b.vy * b.restitution;
        b.vx *= 0.98;
      }
      if (b.x - rad < 0) { b.x = rad; if (b.vx < 0) b.vx = -b.vx * b.restitution; }
      if (b.x + rad > this.width) { b.x = this.width - rad; if (b.vx > 0) b.vx = -b.vx * b.restitution; }
      if (b.y - rad < 0) { b.y = rad; if (b.vy < 0) b.vy = 0; }
    }
    // Collisions, two passes for steadier stacks.
    for (let pass = 0; pass < 2; pass += 1) {
      const list = this.bodies;
      for (let i = 0; i < list.length; i += 1) {
        const a = list[i];
        if (a.dead) continue;
        for (let j = i + 1; j < list.length; j += 1) {
          const b = list[j];
          if (b.dead || (a.static && b.static)) continue;
          const dx = b.x - a.x, dy = b.y - a.y;
          const ra = a.shape === 'circle' ? a.r : Math.max(a.w, a.h) / 2;
          const rb = b.shape === 'circle' ? b.r : Math.max(b.w, b.h) / 2;
          if (Math.abs(dx) > ra + rb || Math.abs(dy) > ra + rb) continue;
          let contact = null;
          if (a.shape === 'circle' && b.shape === 'circle') contact = collideCircleCircle(a, b);
          else if (a.shape === 'circle') contact = collideCircleBox(a, b);
          else if (b.shape === 'circle') { contact = collideCircleBox(b, a); if (contact) { contact.nx = -contact.nx; contact.ny = -contact.ny; } }
          else contact = collideBoxBox(a, b);
          if (contact) resolveContact(a, b, contact, events);
        }
      }
      for (const link of this.links) solveLink(link);
    }
    for (const link of this.links) solveLink(link);
    for (const link of this.links) solveLinkVelocity(link);
    // Particles fade.
    for (const p of this.particles) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    return events;
  }
}
