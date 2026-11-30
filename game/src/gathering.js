// Gathering: the island's resource nodes. Berry thickets, driftwood piles,
// palm trees, rock outcrops and the fishing shallows at the pool and shore.
// Walk up and press E: one press takes one yield, nodes regrow or wash back
// in over time, and every take feeds the score and the pickup banner.

import { PLAYER, SCORE } from './config.js';

const NODE_DEFS = [
  // kind, item, yield, respawn seconds — placed kinds are listed in createNodes
  { kind: 'berry', item: 'berry', yield: 2, respawn: 26 },
  { kind: 'wood', item: 'wood', yield: 2, respawn: 30 },
  { kind: 'frond', item: 'frond', yield: 2, respawn: 34 },
  { kind: 'stone', item: 'stone', yield: 2, respawn: 40 },
  { kind: 'fish', item: 'fish', yield: 1, respawn: 20 },
];
export const NODE_DEF = Object.fromEntries(NODE_DEFS.map((d) => [d.kind, d]));

export function createNodes(random) {
  const spots = [
    // Two berry thickets flank the camp clearing, so the cover scene's camp
    // and thicket share one frame; the rest of the island spreads wider.
    ['berry', 838, 782], ['berry', 1206, 1022], ['berry', 1520, 700], ['berry', 700, 1120],
    ['wood', 760, 1290], ['wood', 1450, 1180], ['wood', 1780, 900], ['wood', 560, 860], ['wood', 1150, 420],
    ['frond', 900, 560], ['frond', 1330, 860], ['frond', 1620, 480], ['frond', 830, 1180],
    ['stone', 1700, 560], ['stone', 1880, 430], ['stone', 1250, 1250], ['stone', 480, 1020],
    ['fish', 700, 585], ['fish', 1010, 1330], ['fish', 1690, 1090],
  ];
  return spots.map(([kind, x, y], i) => ({
    kind, item: NODE_DEF[kind].item,
    x: x + (random() - 0.5) * 30, y: y + (random() - 0.5) * 30,
    amount: 3, max: 3, respawnT: 0, sway: random() * Math.PI * 2, id: i,
  }));
}

export function stepNodes(state, dt) {
  for (const n of state.nodes) {
    if (n.amount < n.max) {
      n.respawnT -= dt;
      if (n.respawnT <= 0) { n.amount += 1; n.respawnT = NODE_DEF[n.kind].respawn; }
    }
  }
}

export function nearestNode(state, maxDist = PLAYER.reach) {
  const p = state.player;
  let best = null, bestD = maxDist;
  for (const n of state.nodes) {
    if (n.amount <= 0) continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

/** Gather from the node in reach. Returns event flags (0 when nothing was in reach). */
export function tryGather(state) {
  const n = nearestNode(state);
  if (!n) return 0;
  const def = NODE_DEF[n.kind];
  const take = Math.min(def.yield, n.amount);
  n.amount -= take;
  if (n.amount < n.max && n.respawnT <= 0) n.respawnT = def.respawn;
  state.inv[n.item] += take;
  state.gathered += take;
  state.score += SCORE.gather * take;
  const label = { berry: '+BERRIES', wood: '+DRIFTWOOD', frond: '+PALM FROND', stone: '+STONE', fish: '+FISH' }[n.item];
  state.bannerFn(label, take > 1 ? `${take} gathered` : 'Gathered');
  return 1; // EV_PICKUP
}
