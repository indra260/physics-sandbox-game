// Input: mouse and touch for dragging and placing, keyboard shortcuts,
// and hit-testing the canvas-drawn toolbar and bottom bar.
import { TOOLS, PRESETS, CHALLENGES, TOOLBAR_W, HUD_H, BOTTOM_BAR_H, TOOL_TOP, TOOL_PITCH, TOOL_ROW_H } from './config.js';

export function createInput(canvas, world, ui, sound) {
  const input = {
    mouse: { x: 0, y: 0, down: false },
    dragged: null,
    dragOffset: { x: 0, y: 0 },
    ropeFirst: null,
    pinFirst: null,
    actions: 0,
  };

  function posOf(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function bodyAt(x, y) {
    let found = null, best = Infinity;
    for (const b of world.engine.bodies) {
      if (b.dead || b.static) continue;
      let d;
      if (b.shape === 'circle') d = Math.hypot(b.x - x, b.y - y) - b.r;
      else {
        const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
        const lx = (x - b.x) * c - (y - b.y) * s;
        const ly = (x - b.x) * s + (y - b.y) * c;
        d = Math.max(Math.abs(lx) - b.w / 2, Math.abs(ly) - b.h / 2);
      }
      if (d < 12 && d < best) { best = d; found = b; }
    }
    return found;
  }

  /** Which toolbar tool (if any) sits under this point. */
  function toolAt(x, y) {
    if (x < 10 || x > TOOLBAR_W - 10 || y < TOOL_TOP) return null;
    const index = Math.floor((y - TOOL_TOP) / TOOL_PITCH);
    if (index < 0 || index >= TOOLS.length) return null;
    const top = TOOL_TOP + index * TOOL_PITCH;
    if (y > top + TOOL_ROW_H) return null;
    return TOOLS[index].id;
  }

  function materialAt(x, y) {
    // Material swatches live under the tools; their row is laid out by the renderer.
    if (x < 12 || x > 12 + 4 * 40 || y < ui.layout.materialY || y > ui.layout.materialY + 22) return null;
    const names = ['wood', 'metal', 'rubber', 'glass'];
    const index = Math.floor((x - 12) / 40);
    return names[index] ?? null;
  }

  function bottomAt(x, y, w, h) {
    const barY = h - BOTTOM_BAR_H;
    if (y < barY + 8 || y > barY + 38) return null;
    let px = TOOLBAR_W + 12 + 58;
    for (const p of PRESETS) {
      if (x >= px && x <= px + 92) return { type: 'preset', id: p.id };
      px += 100;
    }
    px += 8 + 78;
    for (const c of CHALLENGES) {
      if (x >= px && x <= px + 96) return { type: 'challenge', id: c.id };
      px += 104;
    }
    return null;
  }

  function onDown(event) {
    const p = posOf(event);
    input.mouse.x = p.x; input.mouse.y = p.y; input.mouse.down = true;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (ui.screen === 'title') { ui.screen = 'play'; return; }
    const tool = toolAt(p.x, p.y);
    if (tool) { ui.tool = tool; input.ropeFirst = null; input.pinFirst = null; sound.blip(660, 0.05); return; }
    const mat = materialAt(p.x, p.y);
    if (mat) { ui.material = mat; sound.blip(520, 0.05); return; }
    const bottom = bottomAt(p.x, p.y, w, h);
    if (bottom) {
      if (bottom.type === 'preset') {
        world.spawnPreset(bottom.id, Math.min(Math.max(p.x, TOOLBAR_W + 140), w - 160), world.floorY);
        sound.blip(440, 0.08);
      } else {
        world.setChallenge(bottom.id);
        sound.blip(520, 0.08);
      }
      return;
    }
    if (p.x < TOOLBAR_W || p.y < HUD_H) return;
    if (ui.tool === 'erase') {
      const b = bodyAt(p.x, p.y);
      if (b) { world.engine.remove(b); world.engine.burst(b.x, b.y, '#8a8f98', 10, 160); sound.blip(220, 0.06); }
      return;
    }
    if (ui.tool === 'rope' || ui.tool === 'pin') {
      const b = bodyAt(p.x, p.y);
      if (ui.tool === 'rope') {
        if (!input.ropeFirst) { input.ropeFirst = b; if (b) sound.blip(700, 0.05); }
        else if (b && b !== input.ropeFirst) {
          const a = input.ropeFirst;
          const len = Math.hypot(b.x - a.x, b.y - a.y);
          world.engine.links.push({ kind: 'rope', a, b, ax: 0, ay: 0, bx: 0, by: 0, restLength: Math.max(40, len), slack: true });
          input.ropeFirst = null;
          sound.blip(880, 0.07);
        }
      } else if (b) {
        // Pin a body to the world at the click point (or weld two bodies).
        if (!input.pinFirst) { input.pinFirst = b; sound.blip(700, 0.05); }
        else if (b !== input.pinFirst) {
          world.engine.links.push({ kind: 'pin', a: input.pinFirst, b, ax: 0, ay: 0, bx: 0, by: 0, restLength: 0, slack: false });
          input.pinFirst = null;
          sound.blip(880, 0.07);
        } else {
          // Same body twice: pin it to the world where it sits.
          world.engine.links.push({ kind: 'pin', a: b, b: null, ax: 0, ay: 0, bx: b.x, by: b.y, restLength: 0, slack: false });
          input.pinFirst = null;
          sound.blip(880, 0.07);
        }
      }
      return;
    }
    if (ui.tool === 'move') {
      const b = bodyAt(p.x, p.y);
      if (b) {
        input.dragged = b;
        input.dragOffset = { x: b.x - p.x, y: b.y - p.y };
      }
      return;
    }
    // Spawn tools place a part at the click.
    const placed = world.spawnPart(ui.tool, p.x, p.y, ui.ghostAngle || 0);
    if (placed) sound.blip(500 + Math.random() * 200, 0.05);
  }

  function onMove(event) {
    const p = posOf(event);
    input.mouse.x = p.x; input.mouse.y = p.y;
    ui.ghost = { x: p.x, y: p.y };
    if (input.dragged) {
      const targetX = p.x + input.dragOffset.x;
      const targetY = p.y + input.dragOffset.y;
      const b = input.dragged;
      const k = 0.35;
      b.vx += (targetX - b.x) * k;
      b.vy += (targetY - b.y) * k;
      b.vx *= 0.86; b.vy *= 0.86;
      b.av *= 0.8;
    }
  }

  function onUp() {
    input.mouse.down = false;
    input.dragged = null;
  }

  canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); onDown(e); });
  canvas.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    const tool = TOOLS.find((t) => t.key === key);
    if (tool) { ui.tool = tool.id; return; }
    if (key === 'r') { ui.ghostAngle = ((ui.ghostAngle || 0) + Math.PI / 12) % (Math.PI * 2); return; }
    if (key === 'g') { world.engine.gravityOn = !world.engine.gravityOn; return; }
    if (key === ' ') {
      event.preventDefault();
      world.engine.timeScale = world.engine.timeScale < 1 ? 1 : 0.3;
      return;
    }
    if (key === 'm') { ui.soundOn = !ui.soundOn; sound.setMuted(!ui.soundOn); return; }
    if (key === 'c') { world.setChallenge(world.challenge); return; }
    if (key === 'b') {
      for (const b of [...world.engine.bodies]) {
        if (b.kind === 'bomb' && !b.dead) { b.fuse = 0.01; }
      }
      return;
    }
    if (key === 'enter' && ui.screen === 'title') { ui.screen = 'play'; return; }
  });

  return input;
}
