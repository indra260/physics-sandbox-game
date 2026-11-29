// The four posed moments the screenshots are taken from. Each one plays the
// real game forward from a fresh world for a fixed number of steps, so the
// frame is what a short session really looks like and the same seed always
// gives the same frame. ?shot=1|2|3|4 (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { STEP } from './config.js';

function runSteps(world, seconds) {
  const count = Math.round(seconds / STEP);
  for (let i = 0; i < count; i += 1) world.step(STEP);
}

/** 1 — the cover: a catapult launches a ball at the target tower. */
function stageLaunch(world) {
  world.setChallenge('topple');
  world.spawnPreset('catapult', 330, world.floorY);
  // Two balls already sailing in a loose arc toward the tower, so the
  // launch reads at a glance — slow enough that the tower still stands.
  const flyer = world.spawnPart('ball', 470, world.floorY - 230, 0);
  if (flyer) { flyer.vx = 300; flyer.vy = -240; }
  const trailer = world.spawnPart('ball', 365, world.floorY - 180, 0);
  if (trailer) { trailer.vx = 315; trailer.vy = -205; }
  runSteps(world, 0.7);
  return { screen: 'play' };
}

/** 2 — a tower mid-collapse after a bomb goes off at its base. */
function stageCollapse(world) {
  world.setChallenge('topple');
  world.spawnPreset('tower', 640, world.floorY);
  const bomb = world.spawnPart('bomb', 640, world.floorY - 24, 0);
  if (bomb) bomb.fuse = 0.4;
  // A plank bridge leaning on the tower for extra chaos.
  world.spawnPart('plank', 470, world.floorY - 90, 0.5);
  // 0.7 s catches the tower still falling — crates in the air, blast
  // particles visible. Any later and it has settled into a flat pile;
  // any earlier and the blast has barely reached it.
  runSteps(world, 0.7);
  return { screen: 'play' };
}

/** 3 — the rocket car mid-flight over the ramp toward the flag. */
function stageRocket(world) {
  world.setChallenge('rocket');
  // The car's own rocket is already lit by the challenge; give it a head start.
  runSteps(world, 1.7);
  return { screen: 'play' };
}

/** 4 — the result: targets knocked off, the clear banner and the score. */
function stageResult(world) {
  world.setChallenge('topple');
  // Shove every starred crate off its perch with real velocity, then let
  // the game score it and raise the banner itself.
  for (const t of world.targets) {
    t.vx = 260 + (t.id % 3) * 90;
    t.vy = -320;
    t.av = 2.5;
  }
  runSteps(world, 0.85);
  return { screen: 'play' };
}

export function stageShot(name, world) {
  if (name === '2') return stageCollapse(world);
  if (name === '3') return stageRocket(world);
  if (name === '4') return stageResult(world);
  return stageLaunch(world);
}
