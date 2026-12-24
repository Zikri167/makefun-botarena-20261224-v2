// Version compare: X vs Y, same 3 opponents, same seeds, changed orders listed.
import { runDuel } from './duel-engine.js';
export const COMPARE_SEEDS = ['cmp-1', 'cmp-2', 'cmp-3', 'cmp-4', 'cmp-5', 'cmp-6', 'cmp-7', 'cmp-8'];
export function compareBotVersions(botX, botY, opponents, seeds) {
  const perOpponent = [];
  const changedOrders = [];
  let totalX = 0, totalY = 0, winsX = 0, winsY = 0, drawsX = 0, drawsY = 0, lossesX = 0, lossesY = 0;
  for (const opp of opponents) {
    let scoreX = 0, scoreY = 0, wX = 0, dX = 0, lX = 0, wY = 0, dY = 0, lY = 0;
    for (const seed of seeds) {
      const logX = runDuel(botX, opp, seed);
      const logY = runDuel(botY, opp, seed);
      scoreX += logX.totalOne; scoreY += logY.totalOne;
      if (logX.totalOne > logX.totalTwo) wX++; else if (logX.totalOne < logX.totalTwo) lX++; else dX++;
      if (logY.totalOne > logY.totalTwo) wY++; else if (logY.totalOne < logY.totalTwo) lY++; else dY++;
      for (let leg = 0; leg < 2; leg++) for (let k = 0; k < 30; k++) {
        const sx = logX.legs[leg].steps[k], sy = logY.legs[leg].steps[k];
        const role = st => st.winnerName === null ? 'nobody' : (st.winnerName === opp.name ? opp.name : 'version');
        const bidOf = (st, name) => st.seatA.name === name ? st.seatA.bid : st.seatB.bid;
        if (role(sx) !== role(sy)) changedOrders.push({
          seed, leg: leg + 1, order: k + 1, size: sx.size, ceiling: sx.ceiling,
          opponent: opp.name, bidX: bidOf(sx, botX.name), bidY: bidOf(sy, botY.name),
          winnerWithX: role(sx) === 'version' ? botX.name : role(sx),
          winnerWithY: role(sy) === 'version' ? botY.name : role(sy),
          earnedX: sx.winnerName === botX.name ? sx.earned : 0,
          earnedY: sy.winnerName === botY.name ? sy.earned : 0 });
      }
    }
    perOpponent.push({ opponent: opp.name, scoreX, scoreY, diff: scoreY - scoreX,
      recordX: wX + '-' + dX + '-' + lX, recordY: wY + '-' + dY + '-' + lY });
    totalX += scoreX; totalY += scoreY;
    winsX += wX; drawsX += dX; lossesX += lX; winsY += wY; drawsY += dY; lossesY += lY;
  }
  changedOrders.sort((a, b) => Math.abs(b.earnedY - b.earnedX) - Math.abs(a.earnedY - a.earnedX));
  return { botX: botX.name, botY: botY.name, seeds: [...seeds], perOpponent, changedOrders,
    totalX, totalY, totalDiff: totalY - totalX,
    recordX: winsX + 'W ' + drawsX + 'D ' + lossesX + 'L',
    recordY: winsY + 'W ' + drawsY + 'D ' + lossesY + 'L' };
}
