// The world: what is in the sandbox, the challenges and the score.
// A challenge is a goal the player can see and finish; free play has none.
import { MATERIALS, SCORE_TARGET, SCORE_CLEAR_BONUS, BOTTOM_BAR_H } from './config.js';
import { createBody, createLink, Engine } from './physics.js';

export const GOAL_ZONE = { x: 0, y: 0, w: 120, h: 110 };

export function createWorld(width, height, random) {
  // The engine shares the world's seeded generator, so blasts, bursts and
  // exhaust draw from the same sequence as the layout: a staged scene with
  // a fixed seed replays frame for frame.
  const engine = new Engine(width, height - BOTTOM_BAR_H, random);
  const world = {
    engine,
    width, height,
    random,
    challenge: 'topple',
    score: 0,
    best: 0,
    targets: [],
    targetsDown: 0,
    cleared: false,
    clearTime: 0,
    elapsed: 0,
    message: '',
    messageUntil: 0,
    // The play floor sits above the bottom bar, not at the canvas edge.
    floorY: height - BOTTOM_BAR_H - 8,
  };

  // The floor is one long static box; challenges add their own platforms.
  world.floor = engine.add(createBody({
    shape: 'box', x: width / 2, y: height - BOTTOM_BAR_H - 4, w: width + 40, h: 8,
    static: true, material: 'metal', restitution: 0.1, friction: 0.8, kind: 'floor',
  }));

  world.resize = (w, h) => {
    world.width = w; world.height = h;
    engine.width = w; engine.height = h - BOTTOM_BAR_H;
    world.floor.x = w / 2; world.floor.y = h - BOTTOM_BAR_H - 4; world.floor.w = w + 40;
    world.floorY = h - BOTTOM_BAR_H - 8;
  };

  world.clearParts = () => {
    // Everything goes except the main floor: challenge platforms (perches,
    // gap islands, catapult bases) are static too, and a stale one would
    // haunt the next challenge.
    for (const b of [...engine.bodies]) if (b !== world.floor) engine.remove(b);
    engine.links = [];
    engine.particles = [];
    world.targets = [];
    world.targetsDown = 0;
    world.cleared = false;
    world.score = 0;
    world.elapsed = 0;
    engine.sweep();
  };

  function targetCrate(x, y, angle) {
    const b = engine.add(createBody({
      shape: 'box', x, y, w: 46, h: 46, angle: angle || 0,
      material: 'wood', restitution: 0.2, friction: 0.6, density: 1,
      kind: 'target',
    }));
    if (b) world.targets.push(b);
    return b;
  }

  function crate(x, y, angle, material) {
    return engine.add(createBody({
      shape: 'box', x, y, w: 46, h: 46, angle: angle || 0,
      material: material || 'wood', restitution: 0.2, friction: 0.6, density: 1,
    }));
  }

  function plank(x, y, w, angle, material) {
    return engine.add(createBody({
      shape: 'box', x, y, w, h: 14, angle: angle || 0,
      material: material || 'wood', restitution: 0.15, friction: 0.55, density: 1,
    }));
  }

  function ball(x, y, r, material) {
    return engine.add(createBody({
      shape: 'circle', x, y, r: r || 20,
      material: material || 'rubber', restitution: 0.8, friction: 0.7, density: 0.8,
    }));
  }

  /** A tower of crates with three starred targets on top, on a perch at right. */
  function buildTopple() {
    const perchX = world.width - 260;
    const perchY = world.floorY;
    engine.add(createBody({
      shape: 'box', x: perchX, y: perchY - 14, w: 220, h: 28, static: true,
      material: 'metal', restitution: 0.1, friction: 0.8, kind: 'perch',
    }));
    const base = perchY - 28;
    // Three solid columns, three crates high, with a starred target
    // sitting squarely on each column — stable until the player hits it.
    for (const ox of [-48, 0, 48]) {
      crate(perchX + ox, base - 23, 0);
      crate(perchX + ox, base - 69, 0);
      crate(perchX + ox, base - 115, 0);
      targetCrate(perchX + ox, base - 161, 0);
    }
    // The player's ammunition: a ball and a plank on the left.
    ball(300, world.floorY - 60, 22, 'rubber');
    plank(300, world.floorY - 120, 130, 0.3);
    world.message = 'Tower Topple — knock every ★ crate off its perch!';
    world.messageUntil = world.elapsed + 4;
  }

  /** A gap in the floor with a glowing goal zone on the far platform. */
  function buildBridge() {
    const gapX = world.width / 2;
    // Two floor islands: shrink the floor into two static boxes by hiding it
    // under two raised platforms and cutting a visual gap.
    world.floor.dead = true;
    engine.add(createBody({
      shape: 'box', x: (gapX - 40) / 2, y: world.floorY + 4, w: gapX - 40, h: 8, static: true,
      material: 'metal', restitution: 0.1, friction: 0.8, kind: 'floor',
    }));
    engine.add(createBody({
      shape: 'box', x: gapX + 40 + (world.width - gapX - 40) / 2, y: world.floorY + 4, w: world.width - gapX - 40, h: 8, static: true,
      material: 'metal', restitution: 0.1, friction: 0.8, kind: 'floor',
    }));
    GOAL_ZONE.x = world.width - 190;
    GOAL_ZONE.y = world.floorY - GOAL_ZONE.h;
    // Loose planks and a ball to start building with.
    plank(300, world.floorY - 20, 150, 0);
    plank(380, world.floorY - 60, 150, 0.1);
    plank(300, world.floorY - 100, 150, -0.08);
    ball(260, world.floorY - 40, 20, 'rubber');
    world.message = 'Bridge Gap — get the ball into the glowing goal!';
    world.messageUntil = world.elapsed + 4;
  }

  /** A rocket car and a flag at the far end; the car must reach the flag. */
  function buildRocket() {
    const startX = 320;
    const carY = world.floorY - 30;
    const chassis = engine.add(createBody({
      shape: 'box', x: startX, y: carY - 18, w: 110, h: 26, angle: 0,
      material: 'metal', restitution: 0.1, friction: 0.3, density: 1.4,
    }));
    const w1 = engine.add(createBody({
      shape: 'circle', x: startX - 34, y: carY, r: 20,
      material: 'rubber', restitution: 0.4, friction: 0.9, density: 0.7,
    }));
    const w2 = engine.add(createBody({
      shape: 'circle', x: startX + 34, y: carY, r: 20,
      material: 'rubber', restitution: 0.4, friction: 0.9, density: 0.7,
    }));
    for (const [wheel, lx] of [[w1, -34], [w2, 34]]) {
      engine.links.push(createLink('pin', chassis, wheel, lx, 12, 0, 0, 0));
    }
    const rocket = engine.add(createBody({
      shape: 'box', x: startX - 78, y: carY - 18, w: 46, h: 18, angle: 0,
      material: 'metal', restitution: 0.1, friction: 0.2, density: 0.6,
      kind: 'rocket', thrust: 2600, burn: 2.6, lit: true,
    }));
    if (rocket) engine.links.push(createLink('weld', chassis, rocket, -62, 0, 20, 0, 0));
    // A ramp to launch off and the flag zone at the far right.
    plank(world.width - 420, world.floorY - 40, 170, -0.35, 'wood');
    GOAL_ZONE.x = world.width - 130;
    GOAL_ZONE.y = world.floorY - GOAL_ZONE.h;
    world.message = 'Rocket Run — drive the car to the flag!';
    world.messageUntil = world.elapsed + 4;
  }

  world.setChallenge = (id) => {
    world.challenge = id;
    world.clearParts();
    // Fresh floor for challenges that cut it.
    if (world.floor.dead) {
      world.floor = engine.add(createBody({
        shape: 'box', x: world.width / 2, y: world.height - BOTTOM_BAR_H - 4, w: world.width + 40, h: 8,
        static: true, material: 'metal', restitution: 0.1, friction: 0.8, kind: 'floor',
      }));
    }
    GOAL_ZONE.x = 0; GOAL_ZONE.y = 0;
    if (id === 'topple') buildTopple();
    else if (id === 'bridge') buildBridge();
    else if (id === 'rocket') buildRocket();
    else {
      world.message = 'Free Play — build anything!';
      world.messageUntil = world.elapsed + 3;
      // A friendly starter pile so the sandbox is never empty.
      crate(world.width - 300, world.floorY - 23, 0.1);
      crate(world.width - 252, world.floorY - 23, -0.1);
      plank(world.width - 276, world.floorY - 70, 130, 0);
      ball(300, world.floorY - 40, 22, 'rubber');
    }
  };

  /** Preset builds the player can drop in with one click. */
  world.spawnPreset = (id, cx, cy) => {
    const x = cx ?? world.width / 2;
    const y = cy ?? world.floorY;
    if (id === 'tower') {
      for (let row = 0; row < 4; row += 1) {
        const n = 4 - row;
        for (let i = 0; i < n; i += 1) {
          crate(x + (i - (n - 1) / 2) * 48, y - 23 - row * 47, (random.next() - 0.5) * 0.04);
        }
      }
      targetCrate(x, y - 23 - 4 * 47, 0);
    } else if (id === 'bridge') {
      const a = plank(x - 90, y - 30, 130, 0.12);
      const b = plank(x + 90, y - 30, 130, -0.12);
      const c = plank(x, y - 70, 150, 0);
      if (a && b) engine.links.push(createLink('rope', a, b, 60, 0, -60, 0, 130));
      if (b && c) engine.links.push(createLink('rope', b, c, 60, 0, -70, 0, 110));
      if (a && c) engine.links.push(createLink('rope', a, c, -60, 0, 70, 0, 110));
    } else if (id === 'catapult') {
      const base = engine.add(createBody({
        shape: 'box', x, y: y - 14, w: 120, h: 28, static: true,
        material: 'metal', restitution: 0.1, friction: 0.8, kind: 'perch',
      }));
      const arm = plank(x + 10, y - 70, 190, -0.5);
      if (base && arm) engine.links.push(createLink('pin', base, arm, 0, -14, -40, 0, 0));
      ball(x + 95, y - 130, 20, 'rubber');
    } else if (id === 'rocketcar') {
      const carY = y - 30;
      const chassis = engine.add(createBody({
        shape: 'box', x, y: carY - 18, w: 110, h: 26,
        material: 'metal', restitution: 0.1, friction: 0.3, density: 1.4,
      }));
      const w1 = engine.add(createBody({
        shape: 'circle', x: x - 34, y: carY, r: 20,
        material: 'rubber', restitution: 0.4, friction: 0.9, density: 0.7,
      }));
      const w2 = engine.add(createBody({
        shape: 'circle', x: x + 34, y: carY, r: 20,
        material: 'rubber', restitution: 0.4, friction: 0.9, density: 0.7,
      }));
      for (const [wheel, lx] of [[w1, -34], [w2, 34]]) {
        if (chassis && wheel) engine.links.push(createLink('pin', chassis, wheel, lx, 12, 0, 0, 0));
      }
      const rocket = engine.add(createBody({
        shape: 'box', x: x - 78, y: carY - 18, w: 46, h: 18,
        material: 'metal', restitution: 0.1, friction: 0.2, density: 0.6,
        kind: 'rocket', thrust: 2600, burn: 2.6, lit: false,
      }));
      if (chassis && rocket) engine.links.push(createLink('weld', chassis, rocket, -62, 0, 20, 0, 0));
    }
  };

  /** Spawn one part of the toolbar's kind at a point. */
  world.spawnPart = (tool, x, y, angle) => {
    const a = angle || 0;
    if (tool === 'plank') return plank(x, y, 120, a);
    if (tool === 'box') return crate(x, y, a);
    if (tool === 'ball') return ball(x, y, 20, 'rubber');
    if (tool === 'wheel') {
      return engine.add(createBody({
        shape: 'circle', x, y, r: 24,
        material: 'rubber', restitution: 0.5, friction: 0.95, density: 0.7,
      }));
    }
    if (tool === 'balloon') {
      return engine.add(createBody({
        shape: 'circle', x, y, r: 26,
        material: 'glass', restitution: 0.6, friction: 0.1, density: 0.3,
        kind: 'balloon', lift: 1150,
      }));
    }
    if (tool === 'bomb') {
      return engine.add(createBody({
        shape: 'circle', x, y, r: 18,
        material: 'metal', restitution: 0.2, friction: 0.5, density: 1.2,
        kind: 'bomb', fuse: 4,
      }));
    }
    if (tool === 'rocket') {
      return engine.add(createBody({
        shape: 'box', x, y, w: 52, h: 20, angle: a,
        material: 'metal', restitution: 0.1, friction: 0.2, density: 0.6,
        kind: 'rocket', thrust: 2400, burn: 2.2, lit: true,
      }));
    }
    return null;
  };

  /** Score the challenge: targets knocked down, ball in the goal, car at the flag. */
  world.scoreStep = () => {
    if (world.cleared) return;
    if (world.challenge === 'topple') {
      let down = 0;
      for (const t of world.targets) {
        if (t.dead) { down += 1; continue; }
        const moved = Math.hypot(t.x - t.homeX, t.y - t.homeY);
        if (moved > 90 || t.y > world.floorY - 30) down += 1;
      }
      if (down > world.targetsDown) {
        world.score += (down - world.targetsDown) * SCORE_TARGET;
        world.targetsDown = down;
        engine.burst(world.width - 260, world.floorY - 200, '#ffd23e', 18, 260);
      }
      if (world.targets.length > 0 && down === world.targets.length) world.finishClear();
    } else if (world.challenge === 'bridge' || world.challenge === 'rocket') {
      for (const b of engine.bodies) {
        if (b.dead || b.static) continue;
        if (b.x > GOAL_ZONE.x && b.x < GOAL_ZONE.x + GOAL_ZONE.w &&
            b.y > GOAL_ZONE.y && b.y < GOAL_ZONE.y + GOAL_ZONE.h) {
          world.score += world.challenge === 'bridge' ? 300 : 400;
          world.finishClear();
          break;
        }
      }
    }
  };

  world.finishClear = () => {
    world.cleared = true;
    world.clearTime = world.elapsed;
    world.score += SCORE_CLEAR_BONUS;
    if (world.score > world.best) world.best = world.score;
    engine.burst(world.width / 2, 200, '#ffd23e', 40, 380);
    engine.burst(world.width / 2, 200, '#7ee081', 30, 320);
    engine.burst(world.width / 2, 200, '#6db3f2', 30, 300);
  };

  world.step = (dt) => {
    world.elapsed += dt;
    const events = engine.step(dt);
    world.scoreStep();
    engine.sweep();
    return events;
  };

  world.setChallenge('topple');
  return world;
}
