# Game engine

Pure functions: state and an action in, new state out. Nothing here may import Express or Socket.io,
start a timer, or call `Math.random` or `Date.now`. Randomness and the time arrive in
`EngineContext`, so every game can be replayed and tested.

| File | What it holds |
| --- | --- |
| `index.ts` | Public API: `createGame`, `applyAction`, `advanceClock`, `autoPlay`, `removePlayer` |
| `actions.ts` | One handler per `GameAction` |
| `turn.ts` | Moving, landing, cards, and what happens next in a turn |
| `money.ts` | Payments, debts, bankruptcy |
| `auction.ts` | Bidding and closing auctions |
| `trade.ts` | Offers, counter-offers, swaps |
| `context.ts` | Shared context, errors and the log |

Questions such as "can I build here?" live in `shared/src/rules.ts`, so the interface gives the same
answer as the engine.
