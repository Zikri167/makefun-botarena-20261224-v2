// Developer JSON: exportDuelLogJson / importDuelLogJson with hash-check on import.
import { hashDuelLog, ORDERS_PER_DUEL } from './duel-engine.js';
export function exportDuelLogJson(log) {
  return JSON.stringify({ app: 'BotArena', kind: 'duel-log', version: 2,
    seed: log.seed, botOne: log.botOne, botTwo: log.botTwo, tieBreak: log.tieBreak,
    orders: log.orders, legs: log.legs, totalOne: log.totalOne, totalTwo: log.totalTwo,
    result: log.result, hash: log.hash }, null, 2);
}
export function importDuelLogJson(text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { return { ok: false, error: 'Not valid JSON: ' + e.message }; }
  if (!data || data.app !== 'BotArena' || !Array.isArray(data.orders) || !Array.isArray(data.legs))
    return { ok: false, error: 'Not a BotArena duel log (missing app / orders / legs).' };
  if (data.orders.length !== ORDERS_PER_DUEL || data.legs.length !== 2)
    return { ok: false, error: 'Log must hold 30 orders and 2 legs.' };
  for (const leg of data.legs)
    if (!Array.isArray(leg.steps) || leg.steps.length !== ORDERS_PER_DUEL)
      return { ok: false, error: 'Each leg must hold 30 steps.' };
  const recomputed = hashDuelLog(data);
  if (recomputed !== data.hash)
    return { ok: false, error: 'Hash mismatch: log says ' + data.hash + ', recomputed ' + recomputed + '. Log was altered.' };
  return { ok: true, log: data, hash: recomputed };
}
export function downloadDuelLogJson(log) {
  const blob = new Blob([exportDuelLogJson(log)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'botarena-' + log.seed + '-' + log.hash + '.json';
  a.click();
  URL.revokeObjectURL(url);
}
