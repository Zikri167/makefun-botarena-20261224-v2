// Five screens — Arena, Replay, Leaderboard, Compare, Developer — all engine-driven.
import { runDuel, biggestSwingStep, flatStepsOf, CAPACITY_PER_LEG } from './duel-engine.js';
import { allBots, botByName, BOT_INTERFACE_BID_STATE } from './bot-interface-and-bots.js';
import { runRoundRobinLeaderboard, LEADERBOARD_SEED_SETS } from './leaderboard-round-robin.js';
import { compareBotVersions, COMPARE_SEEDS } from './version-compare.js';
import { exportDuelLogJson, importDuelLogJson, downloadDuelLogJson } from './duel-log-export-import-json.js';

export const appState = {
  screen: 'arena', botA: 'Taktik v2', botB: 'Zufall-fix', seed: 'arena-7', seedCounter: 7,
  log: null, step: 15, playing: false, timer: null, speed: 900,
  replayBotA: 'Taktik v2', replayBotB: 'Marge', replaySeed: 'replay-7', replayLog: null, replayStep: 0,
  seedSetIndex: 0, compareX: 'Taktik v1', compareY: 'Taktik v2', importedLog: null, devStatus: '',
};
const $ = sel => document.querySelector(sel);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function botOptions(selected) {
  return allBots().map(b => '<option' + (b.name === selected ? ' selected' : '') + '>' + esc(b.name) + '</option>').join('');
}
export function ensureArenaLog() {
  if (!appState.log || appState.log.botOne !== appState.botA ||
      appState.log.botTwo !== appState.botB || appState.log.seed !== appState.seed)
    appState.log = runDuel(botByName(appState.botA), botByName(appState.botB), appState.seed);
  return appState.log;
}
// Running totals up to a flat step — live score only, never the final result.
function liveTotalsAt(log, stepIdx) {
  let one = 0, two = 0, wonOne = 0, wonTwo = 0;
  const steps = flatStepsOf(log);
  for (let i = 0; i <= stepIdx && i < steps.length; i++) {
    if (steps[i].winnerName === log.botOne) { one += steps[i].earned; wonOne++; }
    if (steps[i].winnerName === log.botTwo) { two += steps[i].earned; wonTwo++; }
  }
  return { one, two, wonOne, wonTwo };
}
function botCard(log, step, seat, stepIdx) {
  const side = seat === 'A' ? step.seatA : step.seatB;
  const bot = botByName(side.name);
  const t = liveTotalsAt(log, stepIdx);
  const total = side.name === log.botOne ? t.one : t.two;
  const won = side.name === log.botOne ? t.wonOne : t.wonTwo;
  const isWinner = step.winnerSeat === seat;
  const bidTxt = side.bid === null ? 'PASS' : side.bid;
  const note = side.valid ? (isWinner ? '★ WINS +' + step.earned + ' pts' : 'valid, beaten') : side.reason;
  const pips = '▣'.repeat(side.capacityAfter) + '▢'.repeat(CAPACITY_PER_LEG - side.capacityAfter);
  return '<section class="bot-card seat-' + seat.toLowerCase() + (isWinner ? ' winner' : '') + '">' +
    '<div class="bot-name">' + esc(side.name) + '<span class="seat-tag">Seat ' + seat + '</span></div>' +
    '<div class="bot-blurb">' + esc(bot.blurb) + '</div>' +
    '<div class="bid-row"><span class="bid-lbl">Bid</span><span class="bid-val">' + bidTxt + '</span>' +
    '<span class="bid-note">' + esc(note) + '</span></div>' +
    '<div class="cap-txt">Capacity left <b>' + side.capacityAfter + '</b> / ' + CAPACITY_PER_LEG + '</div>' +
    '<div class="cap-pips">' + pips + '</div>' +
    '<div class="cap-bar"><div class="cap-fill" style="width:' + (100 * side.capacityAfter / CAPACITY_PER_LEG) + '%"></div></div>' +
    '<div class="score-row"><span>Leg score <b>' + side.scoreAfter + '</b></span>' +
    '<span>Duel total <b>' + total + '</b></span><span>Orders won <b>' + won + '</b></span></div></section>';
}
function orderCard(step) {
  const units = '▣'.repeat(step.size) + '▢'.repeat(5 - step.size);
  return '<section class="order-card"><div class="order-title">Order ' + (step.orderIndex + 1) + ' of 30 · Leg ' + step.leg + ' of 2</div>' +
    '<div class="order-units">' + units + '</div>' +
    '<div class="order-nums">size <b>' + step.size + '</b> · <span class="ceil">ceiling <b>' + step.ceiling + '</b></span>' +
    ' · <span class="cost">cost <b>' + step.cost + '</b></span></div>' +
    '<div class="leg-line">' + esc(step.seatA.name) + ' = Seat A · ' + esc(step.seatB.name) + ' = Seat B</div>' +
    '<div class="leg-line dim">Lowest valid bid wins · tie = Seat A priority</div>' +
    '<div class="leg-line dim">Winner earns bid − cost, spends ' + step.size + ' capacity</div></section>';
}
function orderStrip(log, currentFlat) {
  const leg = currentFlat < 30 ? 0 : 1;
  let html = '<div class="strip">';
  for (let i = 0; i < 30; i++) {
    const s = log.legs[leg].steps[i];
    const flat = leg * 30 + i;
    let cls = 'cell';
    if (flat <= currentFlat) cls += s.winnerSeat === 'A' ? ' done-a' : s.winnerSeat === 'B' ? ' done-b' : ' done-none';
    if (flat === currentFlat) cls += ' now';
    html += '<div class="' + cls + '">' + (i + 1) + '</div>';
  }
  return html + '</div><div class="strip-legend">Leg ' + (leg + 1) + ' orders 1–30 · amber = Seat A won · teal = Seat B won · grey = nobody · white ring = current order</div>';
}
// Arena banner: seed + log hash big, LIVE score only — no final-result spoiler.
function liveSeedBanner(log, stepIdx) {
  const t = liveTotalsAt(log, stepIdx);
  const leader = t.one === t.two ? 'level' : (t.one > t.two ? log.botOne : log.botTwo) + ' leads';
  return '<div class="seed-banner"><span class="lbl">Seed</span><span class="val">' + esc(log.seed) + '</span>' +
    '<span class="lbl">Log hash</span><span class="val hash">' + esc(log.hash) + '</span>' +
    '<span class="live-score">LIVE&nbsp; ' + t.one + ' — ' + t.two + ' <small>(' + esc(leader) + ')</small></span></div>';
}
// Replay banner: seed + hash big on row 1, final on its own full-width row.
function replaySeedBanner(log) {
  const finalTxt = log.result === 'draw'
    ? 'Final: ' + log.botOne + ' ' + log.totalOne + ' — ' + log.totalTwo + ' ' + log.botTwo + ' · DRAW'
    : 'Final: ' + log.botOne + ' ' + log.totalOne + ' — ' + log.totalTwo + ' ' + log.botTwo + ' · ' + log.result + ' wins';
  return '<div class="seed-banner replay-banner"><span class="lbl">Seed</span><span class="val">' + esc(log.seed) + '</span>' +
    '<span class="lbl">Log hash</span><span class="val hash">' + esc(log.hash) + '</span>' +
    '<span class="final-line">' + esc(finalTxt) + '</span></div>';
}
export function renderArena() {
  const log = ensureArenaLog();
  const steps = flatStepsOf(log);
  appState.step = Math.max(0, Math.min(59, appState.step));
  const step = steps[appState.step];
  $('#app').innerHTML =
    '<div class="controls"><label>Bot A</label><select id="botA">' + botOptions(appState.botA) + '</select>' +
    '<label>Bot B</label><select id="botB">' + botOptions(appState.botB) + '</select>' +
    '<label>Seed</label><input type="text" id="seed" value="' + esc(appState.seed) + '" size="11">' +
    '<button class="act" id="randSeed">⟳ New seed</button>' +
    '<button class="act primary" id="playBtn">' + (appState.playing ? '❚❚ Pause' : '▶ Play') + '</button>' +
    '<button class="act" id="stepBack">◀ Step back</button><button class="act" id="stepFwd">Step fwd ▶</button>' +
    '<button class="act" id="resetBtn">Reset</button>' +
    '<label>Speed</label><select id="speed"><option value="1400">slow</option>' +
    '<option value="900"' + (appState.speed === 900 ? ' selected' : '') + '>normal</option>' +
    '<option value="420">fast</option></select>' +
    '<span class="step-count">Step ' + (appState.step + 1) + ' / 60</span></div>' +
    liveSeedBanner(log, appState.step) +
    '<div class="duel-grid">' + botCard(log, step, 'A', appState.step) + orderCard(step) +
    botCard(log, step, 'B', appState.step) + '</div>' +
    '<div class="explain">Why: ' + esc(step.explanation) + '</div>' + orderStrip(log, appState.step);
  $('#botA').onchange = e => { appState.botA = e.target.value; appState.step = 0; render(); };
  $('#botB').onchange = e => { appState.botB = e.target.value; appState.step = 0; render(); };
  $('#seed').onchange = e => { appState.seed = e.target.value.trim() || 'arena-42'; appState.step = 0; render(); };
  $('#randSeed').onclick = () => { appState.seedCounter += 1; appState.seed = 'arena-' + appState.seedCounter; appState.step = 0; render(); };
  $('#stepFwd').onclick = () => { stopPlay(); appState.step = Math.min(59, appState.step + 1); render(); };
  $('#stepBack').onclick = () => { stopPlay(); appState.step = Math.max(0, appState.step - 1); render(); };
  $('#resetBtn').onclick = () => { stopPlay(); appState.step = 0; render(); };
  $('#speed').onchange = e => { appState.speed = Number(e.target.value); if (appState.playing) startPlay(); };
  $('#playBtn').onclick = () => appState.playing ? (stopPlay(), render()) : startPlay();
}
function startPlay() {
  stopPlay(); appState.playing = true; render();
  appState.timer = setInterval(() => {
    if (appState.step >= 59) { stopPlay(); render(); return; }
    appState.step += 1; render();
  }, appState.speed);
}
function stopPlay() { appState.playing = false; if (appState.timer) clearInterval(appState.timer); appState.timer = null; }
export function renderReplay() {
  if (!appState.replayLog || appState.replayLog.seed !== appState.replaySeed ||
      appState.replayLog.botOne !== appState.replayBotA || appState.replayLog.botTwo !== appState.replayBotB)
    appState.replayLog = appState.importedLog && appState.importedLog.seed === appState.replaySeed
      ? appState.importedLog : runDuel(botByName(appState.replayBotA), botByName(appState.replayBotB), appState.replaySeed);
  const log = appState.replayLog;
  const steps = flatStepsOf(log);
  appState.replayStep = Math.max(0, Math.min(59, appState.replayStep));
  const step = steps[appState.replayStep];
  const swing = biggestSwingStep(log);
  $('#app').innerHTML =
    '<h2 class="screen-title">Replay — reopen a finished duel from its seed</h2>' +
    '<div class="controls"><label>Bot A</label><select id="rBotA">' + botOptions(appState.replayBotA) + '</select>' +
    '<label>Bot B</label><select id="rBotB">' + botOptions(appState.replayBotB) + '</select>' +
    '<label>Seed</label><input type="text" id="rSeed" value="' + esc(appState.replaySeed) + '" size="11">' +
    '<button class="act primary" id="rOpen">Open replay</button>' +
    '<button class="act" id="rBack">◀ Prev order</button><button class="act" id="rFwd">Next order ▶</button>' +
    '<button class="act" id="rSwing">⚡ Biggest swing L' + swing.leg + ' #' + (swing.orderIndex + 1) + ' (+' + swing.earned + ')</button>' +
    '<span class="step-count">Step ' + (appState.replayStep + 1) + ' / 60</span></div>' +
    replaySeedBanner(log) +
    '<div class="duel-grid">' + botCard(log, step, 'A', appState.replayStep) + orderCard(step) +
    botCard(log, step, 'B', appState.replayStep) + '</div>' +
    '<div class="explain">Why won / lost: ' + esc(step.explanation) + '</div>' + orderStrip(log, appState.replayStep);
  $('#rOpen').onclick = () => { appState.replayBotA = $('#rBotA').value; appState.replayBotB = $('#rBotB').value;
    appState.replaySeed = $('#rSeed').value.trim() || 'replay-7'; appState.importedLog = null;
    appState.replayLog = null; appState.replayStep = 0; render(); };
  $('#rFwd').onclick = () => { appState.replayStep = Math.min(59, appState.replayStep + 1); render(); };
  $('#rBack').onclick = () => { appState.replayStep = Math.max(0, appState.replayStep - 1); render(); };
  $('#rSwing').onclick = () => { appState.replayStep = (swing.leg - 1) * 30 + swing.orderIndex; render(); };
}
export function renderLeaderboard() {
  const seeds = LEADERBOARD_SEED_SETS[appState.seedSetIndex % LEADERBOARD_SEED_SETS.length];
  const { rows, duels } = runRoundRobinLeaderboard(allBots(), seeds);
  const medals = ['🥇', '🥈', '🥉', '4', '5', '6', '7'];
  $('#app').innerHTML =
    '<h2 class="screen-title">Leaderboard — round-robin of all ' + rows.length + ' built-in bots</h2>' +
    '<div class="screen-sub">Every pair, both seat orders · seeds ' + seeds.join(', ') + ' · ' + duels +
    ' duels · league points 3 win / 1 draw / 0 loss</div>' +
    '<div class="controls"><button class="act primary" id="recompute">⟳ Recompute on next seed set</button>' +
    '<span class="step-count">Seed set ' + (appState.seedSetIndex % LEADERBOARD_SEED_SETS.length + 1) +
    ' of ' + LEADERBOARD_SEED_SETS.length + '</span></div>' +
    '<table class="data"><tr><th>Rank</th><th>Bot</th><th>Played</th><th>W</th><th>D</th><th>L</th>' +
    '<th>League pts</th><th>Avg score</th><th>Orders won</th><th>Win %</th><th></th></tr>' +
    rows.map((r, i) => '<tr class="' + (i === 0 ? 'champion' : '') + '"><td class="rank-medal">' + medals[i] + '</td>' +
      '<td><b>' + esc(r.name) + '</b><br><span class="dim-small">' + esc(r.blurb) + '</span></td>' +
      '<td>' + r.played + '</td><td>' + r.wins + '</td><td>' + r.draws + '</td><td>' + r.losses + '</td>' +
      '<td><b class="pts">' + r.points + '</b></td><td>' + r.avgScore.toFixed(1) + '</td><td>' + r.ordersWon + '</td>' +
      '<td>' + r.winPct.toFixed(0) + '%</td><td><div class="winbar"><div style="width:' + r.winPct + '%"></div></div></td></tr>').join('') +
    '</table>' +
    '<div class="explain">League pts decide rank, avg score breaks ties · each duel: 30 orders × 2 legs, seats swapped, capacity reset to 24.</div>';
  $('#recompute').onclick = () => { appState.seedSetIndex += 1; render(); };
}
// Big developer panel: bot interface + JSON export/import, visible in Compare.
function developerPanelHtml(log) {
  return '<section class="dev-panel"><div class="dev-panel-head">Developer — write a bot, export / import the duel log</div>' +
    '<div class="dev-panel-grid">' +
    '<pre class="dev-code">' + esc(BOT_INTERFACE_BID_STATE.example) + '</pre>' +
    '<div class="dev-mid"><div class="dev-state">state: ' + BOT_INTERFACE_BID_STATE.stateFields.join(' · ') + '</div>' +
    '<div class="dev-valid">Valid bid: <code>' + esc(BOT_INTERFACE_BID_STATE.validWhen) + '</code> · lowest valid wins · tie = Seat A</div>' +
    '<div class="controls dev-buttons"><button class="act primary big-btn" id="devExport">⬇ Export JSON</button>' +
    '<button class="act big-btn" id="devImport">⬆ Import JSON</button>' +
    '<span class="hash-check">✓ hash-check · ' + esc(log.seed) + ' · ' + esc(log.hash) + '</span></div></div>' +
    '</div><div class="status-line" id="devPanelStatus"></div></section>';
}
function wireDeveloperPanel() {
  const log = ensureArenaLog();
  const exp = $('#devExport'), imp = $('#devImport');
  if (exp) exp.onclick = () => { downloadDuelLogJson(log);
    $('#devPanelStatus').textContent = 'Exported full duel log JSON (30 orders × 2 legs) with hash ' + log.hash + '.';
    $('#devPanelStatus').className = 'status-line ok'; };
  if (imp) imp.onclick = () => { appState.screen = 'developer'; render(); };
}
export function renderCompare() {
  const opponents = allBots().filter(b => b.name !== appState.compareX && b.name !== appState.compareY).slice(0, 3);
  const cmp = compareBotVersions(botByName(appState.compareX), botByName(appState.compareY), opponents, COMPARE_SEEDS);
  const shown = cmp.changedOrders.slice(0, 7);
  $('#app').innerHTML =
    '<h2 class="screen-title">Version comparison — X vs Y, same 3 opponents, same seeds</h2>' +
    '<div class="controls"><label>Version X</label><select id="cmpX">' + botOptions(appState.compareX) + '</select>' +
    '<label>Version Y</label><select id="cmpY">' + botOptions(appState.compareY) + '</select>' +
    '<span class="step-count">Opponents: ' + opponents.map(o => esc(o.name)).join(', ') +
    ' · seeds ' + COMPARE_SEEDS.join(', ') + '</span></div>' +
    '<div class="compare-banner"><span class="lbl">Total X</span><span class="val">' + cmp.totalX + '</span>' +
    '<span class="lbl">Total Y</span><span class="val hash">' + cmp.totalY + '</span>' +
    '<span class="lbl">Diff Y−X</span><span class="val ' + (cmp.totalDiff >= 0 ? 'pos' : 'neg') + '">' +
    (cmp.totalDiff >= 0 ? '+' : '') + cmp.totalDiff + '</span>' +
    '<span class="compare-rec">Record X ' + cmp.recordX + ' · Y ' + cmp.recordY + ' · ' +
    cmp.changedOrders.length + ' orders changed winner</span></div>' +
    '<div class="compare-grid"><div>' +
    '<table class="data"><tr><th>Opponent</th><th>X</th><th>Y</th><th>Diff</th><th>Record X → Y (W-D-L)</th></tr>' +
    cmp.perOpponent.map(r => '<tr><td><b>' + esc(r.opponent) + '</b></td><td>' + r.scoreX + '</td><td>' + r.scoreY + '</td>' +
      '<td class="' + (r.diff >= 0 ? 'pos' : 'neg') + '">' + (r.diff >= 0 ? '+' : '') + r.diff + '</td>' +
      '<td>' + r.recordX + ' → ' + r.recordY + '</td></tr>').join('') + '</table>' +
    '<div class="explain">Identical tasks: only the bot changed, so every diff is the version.</div></div><div>' +
    '<h2 class="screen-title small">Orders where the winner changed (top ' + shown.length + ' by swing)</h2>' +
    '<table class="data compact"><tr><th>Seed</th><th>Leg·Order</th><th>Size/Ceil</th><th>Opponent</th><th>Bid X → Y</th><th>Winner X → Y</th></tr>' +
    shown.map(c => '<tr><td>' + esc(c.seed) + '</td><td>L' + c.leg + ' #' + c.order + '</td>' +
      '<td>' + c.size + ' / ' + c.ceiling + '</td><td>' + esc(c.opponent) + '</td>' +
      '<td>' + (c.bidX ?? 'PASS') + ' → <b>' + (c.bidY ?? 'PASS') + '</b></td>' +
      '<td>' + esc(c.winnerWithX) + ' → <b>' + esc(c.winnerWithY) + '</b></td></tr>').join('') +
    '</table></div></div>' + developerPanelHtml(ensureArenaLog());
  $('#cmpX').onchange = e => { appState.compareX = e.target.value; render(); };
  $('#cmpY').onchange = e => { appState.compareY = e.target.value; render(); };
  wireDeveloperPanel();
}
export function renderDeveloper() {
  const log = ensureArenaLog();
  $('#app').innerHTML =
    '<h2 class="screen-title">Developer — bot interface &amp; duel-log JSON export / import</h2>' +
    '<div class="dev-grid"><section class="dev-card"><h3>Bot interface: bid(state)</h3>' +
    '<p>A bot is a JavaScript object <code>{ name, blurb, bid(state) }</code>. On every order it receives ' +
    'the visible state and returns <b>' + esc(BOT_INTERFACE_BID_STATE.signature) + '</b>.</p>' +
    '<p>State fields: <code>' + BOT_INTERFACE_BID_STATE.stateFields.join(', ') + '</code></p>' +
    '<p>Valid when: <code>' + esc(BOT_INTERFACE_BID_STATE.validWhen) + '</code>. Lowest valid bid wins; tie-break: Seat A priority.</p>' +
    '<pre>' + esc(BOT_INTERFACE_BID_STATE.example) + '</pre>' +
    '<p>Add your bot in <code>game/src/bot-interface-and-bots.js</code> and call <code>registerBot(myBot)</code> — ' +
    'it appears in every picker, the leaderboard and version comparisons.</p></section>' +
    '<section class="dev-card"><h3>Export / import duel log (JSON)</h3>' +
    '<p>Current arena duel: seed <b>' + esc(log.seed) + '</b> · hash <b>' + esc(log.hash) + '</b> · ' +
    esc(log.botOne) + ' ' + log.totalOne + ' — ' + log.totalTwo + ' ' + esc(log.botTwo) + '</p>' +
    '<div class="controls"><button class="act primary big-btn" id="exportBtn">⬇ Export JSON</button>' +
    '<button class="act big-btn" id="downloadBtn">Download .json</button></div>' +
    '<textarea class="logbox" id="logBox" placeholder="Exported duel-log JSON appears here. Paste a log here to import it."></textarea>' +
    '<div class="controls" style="margin-top:8px"><button class="act big-btn" id="importBtn">⬆ Import &amp; open in Replay</button>' +
    '<label>or file</label><input type="file" id="importFile" accept=".json,application/json"></div>' +
    '<div class="status-line" id="devStatus">' + esc(appState.devStatus) + '</div>' +
    '<p>Import re-computes the log hash and rejects altered logs — replay stays exact.</p></section></div>';
  $('#exportBtn').onclick = () => { $('#logBox').value = exportDuelLogJson(ensureArenaLog());
    $('#devStatus').textContent = 'Exported full log (30 orders × 2 legs) with hash ' + log.hash + '.';
    $('#devStatus').className = 'status-line ok'; };
  $('#downloadBtn').onclick = () => downloadDuelLogJson(ensureArenaLog());
  const doImport = text => {
    const res = importDuelLogJson(text);
    if (!res.ok) { $('#devStatus').textContent = 'Import rejected: ' + res.error; $('#devStatus').className = 'status-line err'; return; }
    appState.importedLog = res.log; appState.replayLog = res.log;
    appState.replaySeed = res.log.seed; appState.replayBotA = res.log.botOne; appState.replayBotB = res.log.botTwo;
    appState.replayStep = 0; appState.screen = 'replay'; render();
  };
  $('#importBtn').onclick = () => doImport($('#logBox').value);
  $('#importFile').onchange = e => { const f = e.target.files[0]; if (f) f.text().then(doImport); };
}
export function render() {
  document.querySelectorAll('#tabs .tab').forEach(t =>
    t.classList.toggle('active', t.dataset.screen === appState.screen));
  ({ arena: renderArena, replay: renderReplay, leaderboard: renderLeaderboard,
     compare: renderCompare, developer: renderDeveloper })[appState.screen]();
}
export function initTabs() {
  document.querySelectorAll('#tabs .tab').forEach(t =>
    t.onclick = () => { stopPlay(); appState.screen = t.dataset.screen; render(); });
}
