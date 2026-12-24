// BotArena duel engine — deterministic sealed-bid duels from a seed.
export const ORDERS_PER_DUEL = 30;
export const CAPACITY_PER_LEG = 24;
export const COST_PER_UNIT = 3;
export const TIE_BREAK_SEAT_A = 'Seat A priority';

export function hashSeedString(text) {
  let h = 2166136261 >>> 0;
  const s = String(text);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function mulberry32(seedNumber) {
  let a = seedNumber >>> 0;
  return function nextRandom() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 30 orders from the seed: size 1-5 units, ceiling 8-28 points, cost 3/unit.
export function ordersFromSeed(seed) {
  const rand = mulberry32(hashSeedString('botarena-orders:' + seed));
  const orders = [];
  for (let i = 0; i < ORDERS_PER_DUEL; i++) {
    const size = 1 + Math.floor(rand() * 5);
    const ceiling = 8 + Math.floor(rand() * 21);
    orders.push({ index: i, size, ceiling, cost: COST_PER_UNIT * size });
  }
  return orders;
}
// A bid is valid only above cost, at most the ceiling, capacity permitting.
export function classifyBid(bid, order, capacityLeft) {
  if (bid === null || bid === undefined) return { valid: false, reason: 'pass' };
  if (!Number.isInteger(bid)) return { valid: false, reason: 'not an integer bid' };
  if (capacityLeft < order.size)
    return { valid: false, reason: 'only ' + capacityLeft + ' capacity left, order needs ' + order.size };
  if (bid <= order.cost) return { valid: false, reason: 'bid ' + bid + ' not above cost ' + order.cost };
  if (bid > order.ceiling) return { valid: false, reason: 'bid ' + bid + ' above ceiling ' + order.ceiling };
  return { valid: true, reason: 'valid bid' };
}
// Human explanation of why this order was won, lost, tied or went to nobody.
export function explainOrder(step) {
  const a = step.seatA, b = step.seatB;
  if (!a.valid && !b.valid)
    return 'No valid bid — order goes to nobody. ' + a.name + ': ' + a.reason + '. ' + b.name + ': ' + b.reason + '.';
  if (a.valid && !b.valid)
    return a.name + ' wins with the only valid bid (' + a.bid + '). ' + b.name + ': ' + b.reason + '.';
  if (!a.valid && b.valid)
    return b.name + ' wins with the only valid bid (' + b.bid + '). ' + a.name + ': ' + a.reason + '.';
  if (a.bid === b.bid)
    return 'Equal bids ' + a.bid + ' — tie-break is Seat A priority, so ' + a.name + ' (Seat A) wins +' + step.earned + '.';
  const w = a.bid < b.bid ? a : b, l = a.bid < b.bid ? b : a;
  return w.name + ' wins: lowest valid bid ' + w.bid + ' beats ' + l.bid +
    ' — earns ' + w.bid + ' − cost ' + step.cost + ' = +' + step.earned + ' pts.';
}
function visibleStateForBot(botName, seat, leg, seed, order, capacityLeft, score, ordersLeft) {
  return { bot: botName, seat, leg, seed: String(seed), orderIndex: order.index,
    orderSize: order.size, ceiling: order.ceiling, cost: order.cost,
    capacityLeft, capacityStart: CAPACITY_PER_LEG, score, ordersLeft,
    ordersTotal: ORDERS_PER_DUEL, costPerUnit: COST_PER_UNIT, tieBreak: TIE_BREAK_SEAT_A };
}
// One leg: both bots start again with 24 capacity; seats fixed for the leg.
export function runLeg(orders, seatABot, seatBBot, leg, seed) {
  const cap = { A: CAPACITY_PER_LEG, B: CAPACITY_PER_LEG };
  const score = { A: 0, B: 0 };
  const steps = [];
  for (const order of orders) {
    const left = ORDERS_PER_DUEL - order.index;
    const bidA = seatABot.bid(visibleStateForBot(seatABot.name, 'A', leg, seed, order, cap.A, score.A, left));
    const bidB = seatBBot.bid(visibleStateForBot(seatBBot.name, 'B', leg, seed, order, cap.B, score.B, left));
    const ca = classifyBid(bidA, order, cap.A);
    const cb = classifyBid(bidB, order, cap.B);
    let winnerSeat = null;
    if (ca.valid && cb.valid) winnerSeat = bidA <= bidB ? 'A' : 'B'; // tie: Seat A
    else if (ca.valid) winnerSeat = 'A';
    else if (cb.valid) winnerSeat = 'B';
    let earned = 0;
    if (winnerSeat) {
      earned = (winnerSeat === 'A' ? bidA : bidB) - order.cost;
      cap[winnerSeat] -= order.size;
      score[winnerSeat] += earned;
    }
    const step = { leg, orderIndex: order.index, size: order.size, ceiling: order.ceiling, cost: order.cost,
      seatA: { name: seatABot.name, bid: bidA ?? null, valid: ca.valid, reason: ca.reason, capacityAfter: cap.A, scoreAfter: score.A },
      seatB: { name: seatBBot.name, bid: bidB ?? null, valid: cb.valid, reason: cb.reason, capacityAfter: cap.B, scoreAfter: score.B },
      winnerSeat, winnerName: winnerSeat === 'A' ? seatABot.name : winnerSeat === 'B' ? seatBBot.name : null, earned };
    step.explanation = explainOrder(step);
    steps.push(step);
  }
  return { leg, seatAName: seatABot.name, seatBName: seatBBot.name, steps,
    scoreA: score.A, scoreB: score.B, capacityLeftA: cap.A, capacityLeftB: cap.B };
}
// Full duel: same 30 orders twice, seats swapped in leg 2, totals decide.
export function runDuel(botOne, botTwo, seed) {
  const orders = ordersFromSeed(seed);
  const leg1 = runLeg(orders, botOne, botTwo, 1, seed);
  const leg2 = runLeg(orders, botTwo, botOne, 2, seed);
  const totalOne = leg1.scoreA + leg2.scoreB;
  const totalTwo = leg1.scoreB + leg2.scoreA;
  const log = { app: 'BotArena', version: 2, seed: String(seed), botOne: botOne.name, botTwo: botTwo.name,
    tieBreak: TIE_BREAK_SEAT_A, orders, legs: [leg1, leg2], totalOne, totalTwo,
    result: totalOne > totalTwo ? botOne.name : totalTwo > totalOne ? botTwo.name : 'draw' };
  log.hash = hashDuelLog(log);
  return log;
}
export function canonicalDuelLog(log) {
  const parts = ['seed=' + log.seed, 'one=' + log.botOne, 'two=' + log.botTwo];
  for (const o of log.orders) parts.push('o' + o.index + ':' + o.size + '/' + o.ceiling);
  for (const leg of log.legs) for (const s of leg.steps)
    parts.push('L' + s.leg + '#' + s.orderIndex + ' A=' + s.seatA.bid + ' B=' + s.seatB.bid +
      ' w=' + (s.winnerSeat || '-') + ' e=' + s.earned +
      ' ca=' + s.seatA.capacityAfter + ' cb=' + s.seatB.capacityAfter);
  parts.push('totals=' + log.totalOne + '-' + log.totalTwo);
  return parts.join('|');
}
// Short log hash shown beside the seed: same seed + bots = same hash, always.
export function hashDuelLog(log) {
  let h1 = 2166136261 >>> 0, h2 = 424242 >>> 0;
  const text = canonicalDuelLog(log);
  for (let i = 0; i < text.length; i++) {
    h1 ^= text.charCodeAt(i); h1 = Math.imul(h1, 16777619);
    h2 = (Math.imul(h2, 31) + text.charCodeAt(i)) >>> 0;
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + '-' + (h2 >>> 0).toString(16).padStart(6, '0');
}
export function biggestSwingStep(log) {
  let best = null;
  for (const leg of log.legs) for (const s of leg.steps)
    if (!best || s.earned > best.earned) best = s;
  return best;
}
export function flatStepsOf(log) { return [...log.legs[0].steps, ...log.legs[1].steps]; }
