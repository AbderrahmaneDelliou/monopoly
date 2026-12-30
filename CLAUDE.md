# Lanternport

A real-time property trading board game for 2 to 10 friends in private rooms. No accounts.
Read `PROGRESS.md` for what is done and what comes next.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install all three packages (npm workspaces) |
| `npm run dev` | Server on :3001 and client on :5173, both with live reload |
| `npm run host` | Builds, then makes this computer the server and prints links for friends |
| `npm test` | Vitest, for `shared`, `server`, `client` and `scripts` |
| `npm run typecheck` | Type check every package |
| `npm run build` | Production build into `server/dist` and `client/dist` |

## Structure

```
shared/src/types.ts       GameState, Player, Tile, TradeOffer, AuctionState, GameAction
shared/src/editions/      One file per edition: its 40 tiles, 8 districts and 32 cards
shared/src/board.ts       Finds tiles: `getTile(game, index)`, `boardOf(game)`
shared/src/cards.ts       Card effects and lookup
shared/src/rules.ts       Read-only rule questions: rent, "can I build here?", net worth
shared/src/rulebook.ts   The rules players read, built from the constants and the room's house rules
shared/src/i18n/          English base catalogue, French, Arabic, and the translator
shared/src/constants.ts   Rule numbers, house rule defaults, tokens, colours
shared/src/protocol.ts    Typed Socket.io events, both directions
server/src/engine/        Pure game engine, see its README
server/src/rooms/         Rooms, seats, reconnecting, input validation, socket events
server/src/rooms/record.ts  Every move of a game as text, for bug reports
server/src/host.ts        Passes the host's links on to players
scripts/host.mjs          `npm run host`: install, build, server, links. Node built-ins only
scripts/tunnel.mjs        Internet link: cloudflared (pinned version and checksums), then localhost.run
scripts/network.mjs       Finds the Wi-Fi address
android/                  The Android app: a full-screen view of the live site. See its README
host-game.cmd             Double-click start for Windows. Keep its CRLF line endings
server/test/              Rule tests, room tests, simulated whole games
client/src/lib/client.ts  All requests to the server, and the room state
client/src/lib/playback.ts  Queues server states while dice and tokens animate
client/src/lib/session.ts Saved seats: one per tab, plus a list for rejoining
client/src/screens/       Home, waiting room, game, game over
client/src/board/         Board, tiles, tokens, dice
client/src/panels/        Actions, auction, trade, properties, players, chat with the game's events in it
client/src/lib/spotlight.ts Lands that light up on the board and in the lists together
client/src/lib/report.ts  Notes what went wrong in this browser, and saves the log file
client/src/lib/turnAlert.ts  Sound, vibration and flash, once when your own turn begins
client/src/art/Level.tsx  How built up a land is: houses and hotels, or stars
client/src/lib/speed.ts   How fast tokens move, chosen by each player
client/src/art/           Every drawing: one silhouette per tile, buildings, and the town scenes
```

`shared` has no build step. Vite, tsx and esbuild all read its TypeScript directly.

## Architecture rules

1. **The server decides everything.** A client sends a `GameAction` and gets state back. It never
   decides money, dice, rent or ownership. It may call `shared/src/rules.ts` to explain or disable
   a button, and the engine checks the same function again.
2. **The engine is pure.** Code in `server/src/engine` takes state and an action and returns new
   state. Randomness and the clock are passed in, so tests are repeatable. No Express, Socket.io or
   timers there.
3. **Never send `GameState` to a client.** Send `PublicGameState`, which leaves out deck order.
   Session tokens never appear in room or game state, only in the `SeatGrant` for their owner.
4. **Treat every socket payload as hostile.** Types are not checks: validate in `rooms/schemas.ts`.
5. **Rule numbers live in `shared/src/constants.ts`** and tile data in `editions/`. No magic numbers.
6. **No text for players outside `shared/src/i18n`.** Add the key to `en.ts` first, then `fr.ts` and
   `ar.ts`: type checks and tests fail until all three match. The server sends a `Message` (a key and
   values), never a sentence, because each player reads it in their own language.
7. In styles use `ms`, `pe`, `start`, `end`, `text-start` instead of left and right, so Arabic mirrors.
   The board itself keeps `dir="ltr"`.
8. Money is always a whole number of dollars.
9. **The board shows `viewStore`, not the newest server state.** Playback delays it on purpose.
10. **Invite links come from `invite()` in `client.ts`**, never from the address bar: the host's own
    page is on localhost, which friends cannot open.
11. If a socket event changes in a breaking way, bump `PROTOCOL_VERSION`.

## Rules

The rules follow the traditional ones for this kind of game. Known differences: buildings go up only on your
own turn, a shortage of houses is first come first served, auctions run on a clock, and the first player is
random. By choice of the owner of this project: auctions open at $50 and rise by at least $10.
Mortgaged property cannot be sold or traded. Only a bankruptcy hands it on, with the 10% fee.
Trades need something on both sides, never cash for cash, and land sold for cash costs at least its listed price.
Swaps are free, with a warning when one side gets under 75%. Whoever is locked up collects no rent, unless
the host turns that house rule (`noRentInLockup`) off. The start is bottom right and play runs clockwise.

A rule that changes also changes in `shared/src/rulebook.ts` and its texts (`rules...` in `i18n`).

## Problem reports

Players can save a log file (the button is in the toolbar). It holds the errors of their browser and the record of the
game: every action, what the game said, and all changes in money and property. Read it from the top and find the
first line that is wrong. Problems also go to the server's console as `PROBLEM`, which Render keeps for a while.
Never put tokens, chat or deck order in it. Landing on somebody's land must always say something: rent, debt or
why there is none (`noRentReason`). The simulated games check that.

`game:state` carries the moves of a version once. A refresh gets none, or everybody would see the last roll again.

Wins and losses are counted by each browser (`session.ts`) and shown to the room. There is no database, so they are lost with
the browser's data, and players could edit them. Do not treat them as proof.

The host can remove players and people who watch (`room:kick`). There are no accounts, so with the code they can come back:
to watch, or to play once the room is in the lobby. A host who is away from a game for 45 seconds passes the role on.

People who watch have no `playerId`: `null` in the client, absent in `socket.data`. They get `PublicGameState` only.

## Editions

An edition is places, prices, cards, words and colours. Rules and board shape never differ, so nothing
in the engine may ask which edition is played. It is `rules.edition`, chosen by the host in the lobby.
A tile index means nothing without its edition, but district and card ids are unique across editions.

The four transit stops are always in the middle of a side (`TRANSIT_INDEXES`) and share one picture in each edition.

To add one: its id and districts in `types.ts`, a file in `editions/`, its words in `i18n/<id>/`, its
pictures in `client/src/art/<id>.ts` and `Scene.tsx`, its colours in `client/src/index.css` (`[data-edition]`), and its
name in the waiting room's picker. Types and tests point at whatever is missing.

Harbour is Lanternport, city is Brassgate, valley is Pinewhistle, bridges is Cirta (Constantine, Algeria; its places are real,
so no text may call one poor or dangerous). In the valley and bridges editions each district has one drawing, shown once, twice
or three times, and buildings show as stars (`hasStars`), five for a hotel.

`.board-light` marks the parts of the board that are light in the city, valley and bridges editions, and `.on-table` puts the
normal colours back for cards lying on it.

## Releases

Deliver by pushing to `main`, not as a zip. Render redeploys on every push, which ends running games.
Raise `version` in the root `package.json` for every delivery (and run `npm install` to update the lock
file). The app shows it. Name the version in the commit message.

The Android app shows the live site, so a push reaches it by itself. It needs a new APK only when `android/` changes.
Then replace `client/public/lanternport.apk` too: the home screen offers it (`AppDownload.tsx`), and its address never changes. Its
signing key is never in this repository. `client/public/.well-known/assetlinks.json` lets invite links open it. The app also
relies on `<dialog>` for its Back button and on `?room=`, and the site knows it by `LanternportApp/` in the user agent.

## Speed

A home connection may be uploading to ten players, so keep messages small. `game:state` carries only
new log lines, and `playback.ts` adds them to the ones it has. The client build leaves `.br` and `.gz`
copies that `server/src/static.ts` sends. Dice start moving on the click, before the server answers.

## Original content

Pictures are silhouettes in the text colour: lists of shapes that add (`fill`) or take away (`cut`), drawn for this
game. Tiles put the owner's name where the price was.

Every edition is its own. Its name, place names, prices, layout, card text, tokens and art are
original. Do not bring in names, card wording, artwork or mascots from any published board game.

Terms in code follow the harbour edition: *Lockup* is jail, a *release pass* gets you out of it, *Lantern Square* is the jackpot corner,
*Turn of the Tide* (`tide`) and *Town Notice* (`town`) are the two card decks.

## Design

The city board has one colour, `--color-board` in `client/src/index.css`. Lands, corners and middle all use it, and thin
lines (`--color-tile-line`) part them. Keep cards calm: district strip, owner's colour, one dark silhouette.

Dark slate and emerald felt table, warm lamplight yellow as the single accent, off-white property
cards. Bricolage Grotesque for headings, Figtree for text, both self-hosted. Theme tokens are in
`client/src/index.css`. Every district has a glyph as well as a colour, so colour is never the only
cue. Respect `prefers-reduced-motion`.
