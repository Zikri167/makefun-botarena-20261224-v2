# makefun-botarena-20261224-v2

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/Zikri167/makefun-botarena-20261224-v2/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/Zikri167/makefun-botarena-20261224-v2/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

# BotArena — replayable duel arena for autonomous bots

Two bot strategies bid sealed on 30 delivery orders, the same orders are
replayed with seats swapped, and every duel is deterministic from its seed:
watch it live, replay a loss order by order, run a round-robin leaderboard,
and compare two versions of your bot on identical opponents and seeds.

## Run it

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080 in desktop Chrome
```

No build step, no network requests, no external fonts or scripts — plain
static files and ES modules under `game/`. Screenshot states:
`?shot=arena`, `?shot=replay`, `?shot=leaderboard`, `?shot=compare`.

## Duel rules

- 30 delivery orders; each needs 1–5 capacity units and pays at most 8–28
  points (its ceiling).
- Each bot starts each leg with 24 capacity units. Cost is 3 points per unit.
- On every order both bots hand in one hidden integer bid, or pass. A bid is
  valid only if it is above cost, not above the ceiling, and the bot has
  enough capacity left.
- The lowest valid bid wins. Tie-break: Seat A priority. An order with no
  valid bid goes to nobody.
- The winner spends the capacity and earns its bid minus its cost.
- The same 30 orders are played twice with the seats swapped (two legs,
  capacity reset to 24). Higher total wins; equal totals are a draw.
- Same seed + same bots = identical duel log, verified by the short log hash
  shown large beside the seed on the Arena and Replay screens. The Arena
  shows only the live score; the final result appears on Replay.

## Screens

1. **Arena** — pick Bot A, Bot B and a seed; play, pause, step forward/back
   through all 60 orders with bids, winner, capacity and running score.
2. **Replay** — reopen any finished duel from its seed, step order by order
   with a why-won/lost explanation, or jump to the biggest swing.
3. **Leaderboard** — round-robin of all seven built-in bots, every pair in
   both seat orders over a fixed seed set; W/D/L, league points (3/1/0),
   average score, orders won, win %.
4. **Compare** — version X vs version Y (default Taktik v1 vs Taktik v2)
   against the same three opponents on the same eight seeds, with
   per-opponent differences, the orders whose winner changed, and a large
   developer panel (bot interface + JSON export/import with hash-check).
5. **Developer** — the bot interface, how to add a bot, and JSON
   export/import of a full duel log with hash validation on import.

Built-in bots: Sprint (cheap volume), Marge (margin), Taktik v1 (fixed
margin share), Taktik v2 (efficiency filter, capacity pacing, late-leg
price lift, tie shading), Zufall-fix (seeded pseudo-random), Kapitan
(capacity guard), Sniper (waits for rich late orders). All deterministic.

## Bot interface

A bot is a JavaScript object with a `bid(state)` function. It receives the
visible state and returns an integer bid, or `null` to pass:

```js
const myBot = {
  name: 'MyBot',
  blurb: 'cheap and cheerful',
  bid(state) {
    // state: bot, seat, leg, seed, orderIndex, orderSize, ceiling, cost,
    // capacityLeft, capacityStart, score, ordersLeft, ordersTotal,
    // costPerUnit, tieBreak
    return state.ceiling > state.cost + 1 ? state.cost + 1 : null;
  },
};
registerBot(myBot);
```

A bid is valid only when `cost < bid <= ceiling` and
`capacityLeft >= orderSize`.

## Add your own bot

Define your bot in `game/src/bot-interface-and-bots.js` and register it with
`registerBot(myBot)`. It then appears in every bot picker, the round-robin
leaderboard and version comparisons. Keep it deterministic (derive any
randomness from `state.seed` + `state.orderIndex`, like Zufall-fix) so
replays stay exact.

## Layout

- `game/index.html`, `game/style.css` — page shell and theme
- `game/src/duel-engine.js` — orders from seed, leg/duel runner, explanations, log hash
- `game/src/bot-interface-and-bots.js` — `bid(state)` interface, `registerBot`, seven bots
- `game/src/leaderboard-round-robin.js` — round-robin league table
- `game/src/version-compare.js` — X vs Y comparison and changed orders
- `game/src/duel-log-export-import-json.js` — JSON export/import with hash-check
- `game/src/arena-ui-screens.js` — the five screens, all driven by the engine
- `game/src/screenshot-shots.js` — fixed `?shot=` states for captures
- `main.ts` — copies `game/` and `screenshots/` to the output directory and writes `dossier.json`
- `vendor/makefun-game.ts` — make.fun's dossier library, vendored unchanged
