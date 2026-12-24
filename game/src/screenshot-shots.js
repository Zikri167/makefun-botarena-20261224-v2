// Screenshot mode ?shot=arena|replay|leaderboard|compare — real engine, fixed states.
import { appState, render } from './arena-ui-screens.js';
import { runDuel, biggestSwingStep } from './duel-engine.js';
import { botByName } from './bot-interface-and-bots.js';
export function applyShotMode() {
  const shot = new URLSearchParams(location.search).get('shot');
  if (!shot) return false;
  if (shot === 'arena') {
    // Step 16 of arena-7 is a 12–12 tie: cover shows Seat A priority live,
    // with only the LIVE score — the final result is not spoiled.
    appState.screen = 'arena'; appState.botA = 'Taktik v2'; appState.botB = 'Zufall-fix';
    appState.seed = 'arena-7'; appState.log = null; appState.step = 15;
  } else if (shot === 'replay') {
    appState.screen = 'replay'; appState.replayBotA = 'Taktik v2'; appState.replayBotB = 'Marge';
    appState.replaySeed = 'replay-7';
    const log = runDuel(botByName('Taktik v2'), botByName('Marge'), 'replay-7');
    const swing = biggestSwingStep(log);
    appState.replayLog = log;
    appState.replayStep = (swing.leg - 1) * 30 + swing.orderIndex;
  } else if (shot === 'leaderboard') {
    appState.screen = 'leaderboard'; appState.seedSetIndex = 0;
  } else if (shot === 'compare') {
    appState.screen = 'compare'; appState.compareX = 'Taktik v1'; appState.compareY = 'Taktik v2';
  } else if (shot === 'developer') {
    appState.screen = 'developer';
  } else return false;
  render();
  return true;
}
