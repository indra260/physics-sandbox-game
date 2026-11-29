// Everything the player sees: sky, ground, parts with material texture,
// ropes, particles, the build toolbar, the HUD and the result banners.
import { MATERIALS, TOOLS, PRESETS, CHALLENGES, TOOLBAR_W, HUD_H, BOTTOM_BAR_H, TOOL_TOP, TOOL_PITCH, TOOL_ROW_H } from './config.js';
import { GOAL_ZONE } from './world.js';

const SKY_TOP = '#1d2b4d';
const SKY_MID = '#2c4a6e';
const SKY_BOT = '#4a6b8a';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let dpr = 1;
  // The world time of the frame being painted. The rocket flame flickers
  // off this instead of Math.random, so the same world time always paints
  // the same flame — a staged screenshot is byte-identical between runs.
  let flameTime = 0;

  function resize(w, h) {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawSky(w, h) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, SKY_TOP);
    g.addColorStop(0.55, SKY_MID);
    g.addColorStop(1, SKY_BOT);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Distant hills and a soft sun.
    ctx.fillStyle = 'rgba(255, 214, 130, 0.9)';
    ctx.beginPath();
    ctx.arc(w - 180, 92, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 214, 130, 0.18)';
    ctx.beginPath();
    ctx.arc(w - 180, 92, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#24344f';
    ctx.beginPath();
    ctx.moveTo(0, h - 120);
    ctx.quadraticCurveTo(w * 0.25, h - 220, w * 0.5, h - 130);
    ctx.quadraticCurveTo(w * 0.75, h - 200, w, h - 110);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    // Faint build grid over the play field.
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = TOOLBAR_W + 40; x < w; x += 40) { ctx.moveTo(x, HUD_H); ctx.lineTo(x, h); }
    for (let y = HUD_H + 40; y < h; y += 40) { ctx.moveTo(TOOLBAR_W, y); ctx.lineTo(w, y); }
    ctx.stroke();
  }

  function drawGoalZone(world) {
    if (world.challenge !== 'bridge' && world.challenge !== 'rocket') return;
    if (GOAL_ZONE.x === 0) return;
    // Pulse off world time, not the wall clock, so a staged frame of this
    // scene paints identically on every run.
    const pulse = 0.55 + 0.25 * Math.sin(world.elapsed * 3.33);
    ctx.save();
    ctx.fillStyle = `rgba(126, 224, 129, ${pulse * 0.35})`;
    ctx.fillRect(GOAL_ZONE.x, GOAL_ZONE.y, GOAL_ZONE.w, GOAL_ZONE.h);
    ctx.strokeStyle = '#7ee081';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 6]);
    ctx.strokeRect(GOAL_ZONE.x, GOAL_ZONE.y, GOAL_ZONE.w, GOAL_ZONE.h);
    ctx.setLineDash([]);
    ctx.fillStyle = '#eaffea';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.challenge === 'bridge' ? 'GOAL' : 'FLAG', GOAL_ZONE.x + GOAL_ZONE.w / 2, GOAL_ZONE.y + 24);
    ctx.font = '26px system-ui, sans-serif';
    ctx.fillText(world.challenge === 'bridge' ? '◎' : '⚑', GOAL_ZONE.x + GOAL_ZONE.w / 2, GOAL_ZONE.y + 58);
    ctx.restore();
  }

  function drawBody(b) {
    const mat = MATERIALS[b.material] || MATERIALS.wood;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    if (b.kind === 'floor' || b.kind === 'perch') {
      ctx.fillStyle = b.kind === 'floor' ? '#3a4a63' : '#5a4632';
      ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(-b.w / 2, -b.h / 2, b.w, 3);
      ctx.restore();
      return;
    }
    if (b.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      if (b.kind === 'bomb') {
        ctx.fillStyle = '#22252c';
        ctx.fill();
        ctx.strokeStyle = '#ff5a2e';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#ff5a2e';
        ctx.beginPath();
        ctx.arc(0, -b.r * 0.55, 3.5, 0, Math.PI * 2);
        ctx.fill();
        // Sparking fuse.
        ctx.strokeStyle = '#ffd23e';
        ctx.beginPath();
        ctx.moveTo(0, -b.r);
        ctx.quadraticCurveTo(6, -b.r - 8, 2, -b.r - 12);
        ctx.stroke();
        ctx.fillStyle = '#ffd23e';
        ctx.font = `bold ${Math.round(b.r)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('💣', 0, 2);
      } else if (b.kind === 'balloon') {
        ctx.fillStyle = '#e86a92';
        ctx.fill();
        ctx.strokeStyle = '#b23a63';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.ellipse(-b.r * 0.35, -b.r * 0.4, b.r * 0.28, b.r * 0.42, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#d8d3c3';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, b.r);
        ctx.quadraticCurveTo(4, b.r + 14, 0, b.r + 24);
        ctx.stroke();
      } else {
        // Ball / wheel: filled disc, hub and spokes so spin reads.
        ctx.fillStyle = mat.fill;
        ctx.fill();
        ctx.strokeStyle = mat.edge;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 3; i += 1) {
          const a = (i * Math.PI * 2) / 3;
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * (b.r - 3), Math.sin(a) * (b.r - 3));
        }
        ctx.stroke();
        ctx.fillStyle = '#f4f1e6';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(3, b.r * 0.22), 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Box / plank: face, edge, grain or rivets by material.
      ctx.fillStyle = mat.fill;
      ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      ctx.strokeStyle = mat.edge;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
      if (b.material === 'wood') {
        ctx.strokeStyle = 'rgba(0,0,0,0.22)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-b.w / 2 + 4, 0);
        ctx.lineTo(b.w / 2 - 4, 0);
        ctx.moveTo(-b.w / 2 + 4, -b.h / 4);
        ctx.lineTo(b.w / 2 - 4, -b.h / 4);
        ctx.moveTo(-b.w / 2 + 4, b.h / 4);
        ctx.lineTo(b.w / 2 - 4, b.h / 4);
        ctx.stroke();
      } else if (b.material === 'metal') {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        for (const [rx, ry] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          ctx.beginPath();
          ctx.arc(rx * (b.w / 2 - 7), ry * (b.h / 2 - 7), 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (b.kind === 'rocket') {
        ctx.fillStyle = '#ff5a2e';
        ctx.beginPath();
        ctx.moveTo(b.w / 2, -b.h / 2);
        ctx.lineTo(b.w / 2 + 14, 0);
        ctx.lineTo(b.w / 2, b.h / 2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f4f1e6';
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('ROCKET', 0, 1);
        if (b.lit) {
          // Flame length from the frame's world time (plus a per-body
          // phase): it still flickers live, but a staged frame repaints
          // identically because its world time never changes.
          const flicker = 0.5 + 0.5 * Math.sin(flameTime * 43 + b.id * 2.39);
          ctx.fillStyle = '#ffd23e';
          ctx.beginPath();
          ctx.moveTo(-b.w / 2, -5);
          ctx.lineTo(-b.w / 2 - 16 - flicker * 10, 0);
          ctx.lineTo(-b.w / 2, 5);
          ctx.closePath();
          ctx.fill();
        }
      }
      if (b.kind === 'target') {
        ctx.fillStyle = '#ffd23e';
        ctx.font = 'bold 26px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', 0, 1);
      }
    }
    if (b.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${b.flash * 0.5})`;
      if (b.shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill(); }
      else ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
    }
    ctx.restore();
  }

  function drawLink(link) {
    const a = link.a ? { x: link.a.x, y: link.a.y } : { x: link.ax, y: link.ay };
    const b = link.b ? { x: link.b.x, y: link.b.y } : { x: link.bx, y: link.by };
    if (link.kind === 'rope') {
      const mx = (a.x + b.x) / 2, my = Math.max(a.y, b.y) + 18;
      ctx.strokeStyle = '#d8c49a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(mx, my, b.x, b.y);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.arc(a.x, a.y, 4, 0, Math.PI * 2);
      ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawParticles(engine) {
    for (const p of engine.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawToolbar(ui, w, h) {
    ctx.fillStyle = '#1a2233';
    ctx.fillRect(0, 0, TOOLBAR_W, h);
    ctx.fillStyle = '#232f47';
    ctx.fillRect(0, 0, TOOLBAR_W, HUD_H);
    ctx.fillStyle = '#f4f1e6';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('TUMBLEWORKS', 12, 24);
    ctx.fillStyle = '#9fb3d1';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('physics sandbox', 12, 42);
    ctx.fillStyle = '#2c3a55';
    ctx.fillRect(0, HUD_H, TOOLBAR_W, 1);
    let y = TOOL_TOP;
    for (const tool of TOOLS) {
      const active = ui.tool === tool.id;
      const hot = ui.hoverTool === tool.id;
      ctx.fillStyle = active ? '#3d6fb4' : hot ? '#2a3a58' : '#22304a';
      roundRect(10, y, TOOLBAR_W - 20, TOOL_ROW_H, 6);
      ctx.fill();
      if (active) { ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2; roundRect(10, y, TOOLBAR_W - 20, TOOL_ROW_H, 6); ctx.stroke(); }
      ctx.fillStyle = active ? '#ffffff' : '#dbe4f0';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(tool.label, 20, y + 19);
      ctx.fillStyle = '#8fa3c0';
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(tool.key.toUpperCase(), TOOLBAR_W - 20, y + 19);
      y += TOOL_PITCH;
    }
    // Material picker under the tools.
    const my = y + 2;
    ctx.fillStyle = '#9fb3d1';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('MATERIAL', 12, my + 2);
    let mx = 12;
    for (const [name, mat] of Object.entries(MATERIALS)) {
      const active = ui.material === name;
      ctx.fillStyle = mat.fill;
      roundRect(mx, my + 8, 34, 20, 5);
      ctx.fill();
      if (active) { ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2; roundRect(mx, my + 8, 34, 20, 5); ctx.stroke(); }
      ctx.fillStyle = '#dbe4f0';
      ctx.font = '9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(mat.label.slice(0, 5), mx + 17, my + 41);
      mx += 40;
    }
    return { toolsTop: TOOL_TOP, materialY: my + 8 };
  }

  function drawBottomBar(ui, world, w, h) {
    const barY = h - BOTTOM_BAR_H;
    ctx.fillStyle = 'rgba(20, 28, 44, 0.92)';
    ctx.fillRect(TOOLBAR_W, barY, w - TOOLBAR_W, 46);
    let x = TOOLBAR_W + 12;
    ctx.fillStyle = '#9fb3d1';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('PRESETS', x, barY + 17);
    x += 58;
    for (const p of PRESETS) {
      ctx.fillStyle = '#22304a';
      roundRect(x, barY + 8, 92, 30, 7);
      ctx.fill();
      ctx.fillStyle = '#dbe4f0';
      ctx.font = '13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.label, x + 46, barY + 28);
      x += 100;
    }
    x += 8;
    ctx.fillStyle = '#9fb3d1';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('CHALLENGE', x, barY + 17);
    x += 78;
    for (const c of CHALLENGES) {
      const active = world.challenge === c.id;
      ctx.fillStyle = active ? '#3d6fb4' : '#22304a';
      roundRect(x, barY + 8, 96, 30, 7);
      ctx.fill();
      if (active) { ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2; roundRect(x, barY + 8, 96, 30, 7); ctx.stroke(); }
      ctx.fillStyle = '#fff';
      ctx.font = '12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(c.label, x + 48, barY + 28);
      x += 104;
    }
  }

  function drawHud(ui, world, w) {
    ctx.fillStyle = '#1a2233';
    ctx.fillRect(TOOLBAR_W, 0, w - TOOLBAR_W, HUD_H);
    ctx.fillStyle = '#f4f1e6';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const challenge = CHALLENGES.find((c) => c.id === world.challenge);
    ctx.fillText(challenge ? challenge.label : '', TOOLBAR_W + 14, 22);
    ctx.fillStyle = '#9fb3d1';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(challenge ? challenge.goal : '', TOOLBAR_W + 14, 41);
    // Score block at the right.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`SCORE ${world.score}`, w - 16, 24);
    ctx.fillStyle = '#9fb3d1';
    ctx.font = '12px system-ui, sans-serif';
    const targetText = world.challenge === 'topple'
      ? `★ ${world.targetsDown}/${world.targets.length} down`
      : `BEST ${world.best}`;
    const flags = [
      world.engine.gravityOn ? 'G:ON' : 'G:OFF',
      world.engine.timeScale < 1 ? 'SLOW-MO' : '1×',
      ui.soundOn ? 'M:ON' : 'M:OFF',
    ].join(' ');
    ctx.fillText(`${targetText}   •   ${Math.floor(world.elapsed)}s   •   ${world.engine.bodies.filter((b) => !b.static && !b.dead).length} parts   •   ${flags}`, w - 16, 42);
  }

  function drawBanner(world, w, h) {
    if (world.cleared) {
      // A compact banner at the top, so the cleared scene stays visible below.
      const bw = 500, bh = 108, bx = w / 2 - bw / 2, by = HUD_H + 12;
      ctx.save();
      ctx.fillStyle = 'rgba(20, 28, 44, 0.92)';
      roundRect(bx, by, bw, bh, 14);
      ctx.fill();
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 3;
      roundRect(bx, by, bw, bh, 14);
      ctx.stroke();
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★ CHALLENGE CLEAR! ★', w / 2, by + 40);
      ctx.fillStyle = '#f4f1e6';
      ctx.font = 'bold 19px system-ui, sans-serif';
      ctx.fillText(`SCORE ${world.score}  •  ${Math.floor(world.clearTime)}s`, w / 2, by + 70);
      ctx.fillStyle = '#9fb3d1';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText('Press C to clear, or pick another challenge below', w / 2, by + 94);
      ctx.restore();
      return;
    }
    if (world.message && world.elapsed < world.messageUntil) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (world.messageUntil - world.elapsed) * 2);
      ctx.fillStyle = 'rgba(20, 28, 44, 0.85)';
      const tw = ctx.measureText(world.message).width + 36;
      roundRect(w / 2 - tw / 2, HUD_H + 12, tw, 34, 9);
      ctx.fill();
      ctx.fillStyle = '#f4f1e6';
      ctx.font = '15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(world.message, w / 2, HUD_H + 34);
      ctx.restore();
    }
  }

  function drawGhost(ui, w, h) {
    if (!ui.ghost || ui.tool === 'move' || ui.tool === 'erase' || ui.tool === 'rope' || ui.tool === 'pin') return;
    const { x, y } = ui.ghost;
    if (x < TOOLBAR_W + 10 || y < HUD_H + 10 || y > h - BOTTOM_BAR_H - 10) return;
    ctx.save();
    ctx.globalAlpha = 0.55;
    const angle = ui.ghostAngle || 0;
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (ui.tool === 'plank') { ctx.fillStyle = MATERIALS.wood.fill; ctx.fillRect(-60, -7, 120, 14); }
    else if (ui.tool === 'box') { ctx.fillStyle = MATERIALS.wood.fill; ctx.fillRect(-23, -23, 46, 46); }
    else if (ui.tool === 'ball' || ui.tool === 'wheel' || ui.tool === 'balloon' || ui.tool === 'bomb') {
      ctx.beginPath();
      ctx.arc(0, 0, ui.tool === 'balloon' ? 26 : ui.tool === 'wheel' ? 24 : 20, 0, Math.PI * 2);
      ctx.fillStyle = ui.tool === 'balloon' ? '#e86a92' : ui.tool === 'bomb' ? '#22252c' : MATERIALS.rubber.fill;
      ctx.fill();
    } else if (ui.tool === 'rocket') { ctx.fillStyle = MATERIALS.metal.fill; ctx.fillRect(-26, -10, 52, 20); }
    ctx.restore();
  }

  function draw(world, ui, screen, best) {
    const w = canvas.clientWidth || 1280;
    const h = canvas.clientHeight || 480;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) resize(w, h);
    flameTime = world.elapsed;
    drawSky(w, h);
    drawGoalZone(world);
    for (const b of world.engine.bodies) if (!b.dead) drawBody(b);
    for (const link of world.engine.links) drawLink(link);
    drawParticles(world.engine);
    const layout = drawToolbar(ui, w, h);
    drawHud(ui, world, w);
    drawBottomBar(ui, world, w, h);
    drawGhost(ui, w, h);
    drawBanner(world, w, h);
    if (screen === 'title') {
      ctx.save();
      ctx.fillStyle = 'rgba(10, 14, 24, 0.55)';
      ctx.fillRect(TOOLBAR_W, HUD_H, w - TOOLBAR_W, h - HUD_H - 46);
      ctx.fillStyle = '#f4f1e6';
      ctx.font = 'bold 40px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TUMBLEWORKS', w / 2 + 80, h / 2 - 60);
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillStyle = '#c8d6ea';
      ctx.fillText('Build it. Break it. Launch it.', w / 2 + 80, h / 2 - 26);
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText('Pick a part on the left, click to place it, drag to move it.', w / 2 + 80, h / 2 + 8);
      ctx.fillText('Knock down the ★ crates — or just make a glorious mess.', w / 2 + 80, h / 2 + 32);
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.fillText('Click anywhere to start', w / 2 + 80, h / 2 + 72);
      ctx.restore();
    }
    return layout;
  }

  return { draw, resize };
}
