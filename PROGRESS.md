# Progress

**All six phases are complete, plus translations, three editions and self-hosting.** Next: review each part and improve it.

## Phase 1: Project setup and architecture

- [x] npm workspaces monorepo, strict TypeScript, Vite, Tailwind CSS, typed Socket.io events
- [x] Shared types and an original 40-tile board

## Phase 2: Game engine, unit tested

- [x] Dice, movement, rent, buying, doubles, lockup
- [x] Houses and hotels with bank limits, even building, mortgages
- [x] Two original decks of 16 cards
- [x] Debts, bankruptcy to a player or the bank, winning
- [x] Rule tests, plus simulated whole games checked after every step

## Phase 3: Multiplayer server and private lobby

- [x] Rooms with 4-letter codes, invite links, host controls, house rules, ready-up
- [x] Reconnecting after a refresh or a dropped connection, one seat per tab
- [x] Absent players are played for, and an empty room pauses
- [x] Home and waiting room screens

## Phase 4: Board, HUD and animations

- [x] Responsive board with owner bands, houses, hotels and mortgages
- [x] 3D dice, token hopping, card reveal, live feed
- [x] Player list with cash, net worth and properties, mute, emotes

## Phase 5: Trading, auctions, property management and audio

- [x] Property drawer, trades with counter-offers, live auctions
- [x] Synthesized sound, bankruptcy and victory screens, rematch

## Phase 6: Polish and deployment

- [x] Playthroughs in three browsers at once, desktop and phone
- [x] `README.md`, `render.yaml`, `vercel.json`

## After the first release

- [x] French and Arabic, with English as the base. Each player picks a language
- [x] Right-to-left layout for Arabic
- [x] Checked with 8 players at once
- [x] A second edition, Brassgate: a big city on a light board, chosen by the host
- [x] The host's computer is the server: one command, a Wi-Fi link and an internet link
- [x] A second way online when the first is blocked, and links are tested before they are shown
- [x] v1.1.0: compressed files, much smaller updates, faster connecting, dice that react at once
- [x] Version and delay shown in the app
- [x] v1.2.0: owners named on the board, a drawing for every place, chat beside the board and in the waiting room
- [x] v1.3.0: start bottom right, traditional mortgage interest, auctions and utility rents, larger lands that
  light up, stronger player colours, slower tokens with a speed choice, houses and hotels you can see
- [x] v1.4.0: a wider and larger board, lands in one quiet colour with silhouettes, better houses and hotels,
  watching without a seat, a log file for bug reports, offers from a land's card, 24 reactions, auctions from $50
- [x] v1.5.0: the rules, readable from every screen and matching the room, up to 10 players, a third edition (Pinewhistle) with
  stars for the level, pictures in the theme menu, a refresh that no longer replays the last roll, build and mortgage buttons
  on a land's card, crowns and losses, fair trades, no rent while locked up, an alert when your turn begins
- [x] v1.6.0: the host can remove players and people who watch, also during a game
- [x] v1.7.0: a fourth edition, Cirta, set in Constantine with its real neighbourhoods and bridges
- [x] v1.7.1: an Android app (`android/`) that shows the live site, and invite links that open it
- [x] v1.7.2: the ready button at the top of the waiting room, and mortgaged property can no longer be traded
- [x] v1.7.3: no more error page when leaving a game or playing again in the newest browsers
- [x] v1.8.0: the Android app can be downloaded from the home screen
- [x] v1.8.1: the four transit stops are in the middle of every side and share one picture, in every edition
- [x] v1.8.2: Rofak Ville takes the place of Filali in Cirta
- [x] v1.8.3: Cirta in sand and blue, close to Brassgate
- [x] v1.8.4: the Arabic name of Rofak Ville is ابن زياد
- [ ] Let a player take their seat back when the internet link changes mid-game
- [x] The internet link and `host-game.cmd` work on a real Windows computer
- [x] Put the game on Render: https://lanternport.onrender.com

## Ideas for later

- [ ] Computer players
- [ ] A shorter game mode with a time limit
- [ ] Saving games so a server restart does not end them
