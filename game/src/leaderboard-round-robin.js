// Leaderboard: round-robin, every pair in both seat orders, league pts 3/1/0.
import { runDuel } from './duel-engine.js';
export const LEADERBOARD_SEED_SETS = [
  ['arena-1', 'arena-2', 'arena-3', 'arena-4', 'arena-5', 'arena-6'],
  ['harbor-7', 'harbor-8', 'harbor-9', 'harbor-10', 'harbor-11', 'harbor-12'],
  ['night-21', 'night-22', 'night-23', 'night-24', 'night-25', 'night-26'],
];
export function runRoundRobinLeaderboard(bots, seeds) {
  const table = new Map(bots.map(b => [b.name, { name: b.name, blurb: b.blurb,
    played: 0, wins: 0, draws: 0, losses: 0, points: 0, scoreSum: 0, ordersWon: 0 }]));
  let duels = 0;
  for (let i = 0; i < bots.length; i++) for (let j = 0; j < bots.length; j++) {
    if (i === j) continue; // ordered pairs = both seat orders
    for (const seed of seeds) {
      const log = runDuel(bots[i], bots[j], seed);
      duels++;
      const a = table.get(bots[i].name), b = table.get(bots[j].name);
      a.played++; b.played++;
      a.scoreSum += log.totalOne; b.scoreSum += log.totalTwo;
      for (const leg of log.legs) for (const s of leg.steps)
        if (s.winnerName) table.get(s.winnerName).ordersWon++;
      if (log.totalOne > log.totalTwo) { a.wins++; b.losses++; a.points += 3; }
      else if (log.totalTwo > log.totalOne) { b.wins++; a.losses++; b.points += 3; }
      else { a.draws++; b.draws++; a.points += 1; b.points += 1; }
    }
  }
  const rows = [...table.values()].map(r => ({ ...r,
    avgScore: r.played ? r.scoreSum / r.played : 0,
    winPct: r.played ? (100 * r.wins) / r.played : 0 }));
  rows.sort((x, y) => y.points - x.points || y.avgScore - x.avgScore || x.name.localeCompare(y.name));
  rows.forEach((r, idx) => { r.rank = idx + 1; });
  return { rows, duels, seeds: [...seeds] };
}
