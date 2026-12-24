// Bot interface: a bot is { name, blurb, bid(state) } — registerBot adds it everywhere.
import { hashSeedString, mulberry32 } from './duel-engine.js';
export const BOT_INTERFACE_BID_STATE = {
  signature: 'bid(state) → integer bid, or null to pass',
  stateFields: ['bot', 'seat', 'leg', 'seed', 'orderIndex', 'orderSize', 'ceiling', 'cost',
    'capacityLeft', 'capacityStart', 'score', 'ordersLeft', 'ordersTotal', 'costPerUnit', 'tieBreak'],
  validWhen: 'cost < bid <= ceiling and capacityLeft >= orderSize',
  example: 'const myBot = { name: "MyBot", blurb: "cheap",\n  bid(state) { return state.ceiling > state.cost + 1\n    ? state.cost + 1 : null; } };\nregisterBot(myBot);',
};
const registry = new Map();
export function registerBot(bot) {
  if (!bot || typeof bot.name !== 'string' || typeof bot.bid !== 'function')
    throw new Error('registerBot needs { name, blurb, bid(state) }');
  registry.set(bot.name, bot);
  return bot;
}
export function allBots() { return [...registry.values()]; }
export function botByName(name) { return registry.get(name) || allBots()[0]; }
function clampBid(state, wanted) {
  if (state.capacityLeft < state.orderSize) return null;
  const bid = Math.max(state.cost + 1, Math.min(state.ceiling, Math.round(wanted)));
  return bid > state.cost && bid <= state.ceiling ? bid : null;
}
// Sprint: bids cost+1/+2 on small orders to win volume cheaply.
export const sprintBot = registerBot({ name: 'Sprint', blurb: 'Bids cost+1/+2 on small orders to win volume cheaply.',
  bid(s) {
    if (s.orderSize >= 4 && s.ordersLeft > 8) return null;
    return clampBid(s, s.cost + (s.orderSize >= 3 ? 2 : 1));
  } });
// Marge: bids near the ceiling for margin; skips thin orders.
export const margeBot = registerBot({ name: 'Marge', blurb: 'Bids near the ceiling for margin; skips thin orders.',
  bid(s) {
    if (s.ceiling - s.cost < 5) return null;
    return clampBid(s, s.cost + Math.ceil((s.ceiling - s.cost) * 0.72));
  } });
// Taktik v1: fixed margin share, bids on almost every order.
export const taktikV1Bot = registerBot({ name: 'Taktik v1', blurb: 'v1: fixed margin share, bids on almost every order.',
  bid(s) {
    const pressure = s.capacityLeft / Math.max(1, s.ordersLeft);
    const share = pressure > 1.1 ? 0.38 : pressure > 0.7 ? 0.5 : 0.62;
    return clampBid(s, s.cost + Math.max(1, Math.round((s.ceiling - s.cost) * share)));
  } });
// Taktik v2: efficiency filter, capacity pacing, late-leg lift, tie shading.
export const taktikV2Bot = registerBot({ name: 'Taktik v2', blurb: 'v2: efficiency filter, pacing, late lift, tie shading.',
  bid(s) {
    const headroom = s.ceiling - s.cost;
    if (headroom < 2) return null;
    const efficiency = headroom / s.orderSize;
    const late = s.orderIndex >= 19;
    if (!late && efficiency < 1.5) return null;              // save capacity for rich orders
    if (!late && s.orderSize >= 5 && efficiency < 2.2) return null;
    if (!late && s.capacityLeft <= 8 && efficiency < 2.4) return null;
    let share = efficiency > 3.5 ? 0.46 : efficiency > 2.4 ? 0.54 : 0.62;
    if (late) share = Math.min(0.79, share + 0.15);          // rivals run capacity-poor late
    if (s.ordersLeft <= 4 && s.capacityLeft >= s.orderSize) share = 0.85;
    let bid = s.cost + Math.max(1, Math.round(headroom * share));
    if (s.seat === 'B' && bid > s.cost + 1) bid -= 1;        // shade under likely ties
    return clampBid(s, bid);
  } });
// Zufall-fix: seeded pseudo-random bids — same seed, same bids, every time.
export const zufallFixBot = registerBot({ name: 'Zufall-fix', blurb: 'Seeded pseudo-random — same seed, same bids.',
  bid(s) {
    const rand = mulberry32(hashSeedString(s.seed + ':' + s.leg + ':' + s.orderIndex + ':' + s.seat))();
    if (rand < 0.18) return null;
    return clampBid(s, s.cost + 1 + Math.floor(rand * Math.max(1, s.ceiling - s.cost)));
  } });
// Kapitan: guards capacity; bids only on efficient orders, firm price.
export const kapitanBot = registerBot({ name: 'Kapitan', blurb: 'Guards capacity; bids only on efficient orders, firm price.',
  bid(s) {
    const efficiency = (s.ceiling - s.cost) / s.orderSize;
    if (efficiency < 2.1 && s.ordersLeft > 5) return null;
    if (s.capacityLeft <= 6 && efficiency < 2.8 && s.ordersLeft > 3) return null;
    return clampBid(s, s.cost + Math.max(2, Math.round((s.ceiling - s.cost) * 0.6)));
  } });
// Sniper: waits, then strikes rich late orders just under the ceiling.
export const sniperBot = registerBot({ name: 'Sniper', blurb: 'Waits, then strikes rich late orders just under the ceiling.',
  bid(s) {
    const headroom = s.ceiling - s.cost;
    const rich = headroom >= 9;
    if (!rich && s.ordersLeft > 6) return null;
    if (s.orderIndex < 10 && headroom < 13) return null;
    const share = s.ordersLeft <= 6 ? 0.55 : 0.68;
    return clampBid(s, s.cost + Math.max(1, Math.round(headroom * share)));
  } });
