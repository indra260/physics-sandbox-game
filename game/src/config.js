// Tunables for Tumbleworks: world size, physics constants, materials and the toolbar.
// Nothing here is a secret; every value is part of the game the player can see.
export const STEP = 1 / 60;
export const GRAVITY = 980;
export const MAX_BODIES = 140;
export const TOOLBAR_W = 176;
export const HUD_H = 52;
export const BOTTOM_BAR_H = 46;
/** Toolbar rows: compact so all 11 tools plus materials fit in 480 px. */
export const TOOL_TOP = HUD_H + 6;
export const TOOL_PITCH = 32;
export const TOOL_ROW_H = 28;

/** Materials: density scales mass, restitution is bounciness, friction grips the floor. */
export const MATERIALS = {
  wood:   { density: 1.0, restitution: 0.15, friction: 0.55, fill: '#b07a3e', edge: '#7d5426', label: 'Wood' },
  metal:  { density: 2.6, restitution: 0.05, friction: 0.35, fill: '#8d99ad', edge: '#5a6577', label: 'Metal' },
  rubber: { density: 0.8, restitution: 0.82, friction: 0.9,  fill: '#c94f4f', edge: '#8f2f2f', label: 'Rubber' },
  glass:  { density: 1.2, restitution: 0.3,  friction: 0.2,  fill: '#9fd8e8', edge: '#5fa8bf', label: 'Glass' },
};

/** The toolbar, in order: key, label, what a click spawns or does. */
export const TOOLS = [
  { id: 'move',    key: '1', label: 'Move',    hint: 'Drag parts' },
  { id: 'plank',   key: '2', label: 'Plank',   hint: 'Wood beam' },
  { id: 'box',     key: '3', label: 'Crate',   hint: 'Stackable box' },
  { id: 'ball',    key: '4', label: 'Ball',    hint: 'Bouncy ball' },
  { id: 'wheel',   key: '5', label: 'Wheel',   hint: 'Rolls freely' },
  { id: 'balloon', key: '6', label: 'Balloon', hint: 'Floats up' },
  { id: 'rope',    key: '7', label: 'Rope',    hint: 'Click 2 parts' },
  { id: 'pin',     key: '8', label: 'Pin',     hint: 'Weld in place' },
  { id: 'bomb',    key: '9', label: 'Bomb',    hint: 'Boom on hit' },
  { id: 'rocket',  key: '0', label: 'Rocket',  hint: 'Thrust!' },
  { id: 'erase',   key: 'x', label: 'Erase',   hint: 'Click to remove' },
];

/** Preset builds offered on the bottom bar. */
export const PRESETS = [
  { id: 'tower',    label: 'Tower' },
  { id: 'bridge',   label: 'Bridge' },
  { id: 'catapult', label: 'Catapult' },
  { id: 'rocketcar', label: 'Rocket Car' },
];

/** Challenges: each one sets targets and a goal zone and scores the player. */
export const CHALLENGES = [
  { id: 'topple', label: 'Tower Topple', goal: 'Knock every ★ crate off its perch' },
  { id: 'bridge', label: 'Bridge Gap',   goal: 'Get the ball into the glowing goal' },
  { id: 'rocket', label: 'Rocket Run',   goal: 'Drive the rocket car to the flag' },
  { id: 'free',   label: 'Free Play',    goal: 'Build anything — no score, just play' },
];

export const SCORE_TARGET = 100;
export const SCORE_CLEAR_BONUS = 250;
export const BEST_KEY = 'tumbleworks-best';
