# Lanternport

A real-time property trading board game for 2 to 10 friends. Make a private room, share the
4-letter code, and buy up the town. No accounts. In English, French and Arabic, and
each player picks their own language.

The host picks an edition in the waiting room:

- **Lanternport**, a lamplit harbour town on a dark table.
- **Brassgate**, a big city on a light, traditional-looking tabletop board.
- **Pinewhistle**, a snowy mountain valley with calm, matching icons and stars instead of houses.
- **Cirta**, Constantine in Algeria, the city of bridges: real neighbourhoods and bridges, with matching icons and stars.

All are original. Their names, places, prices, boards, cards and art are their own. The rules are the same.

## Play with friends: your computer is the server

You need [Node.js](https://nodejs.org) 22.12 or newer. Your friends need only a browser.

On Windows, double-click `host-game.cmd`. On any system you can run this in the game's folder instead:

```
npm run host
```

To keep one folder that stays up to date, get it once with [Git](https://git-scm.com):

```
git clone https://github.com/AbderrahmaneDelliou/monopoly
```

From then on `host-game.cmd` fetches the newest version each time it starts, and installs again only
when something it needs has changed.

It installs what it needs the first time, opens the game, and prints up to three addresses: one for
you, one for friends on your Wi-Fi, and an `https` link for friends anywhere. Create a room, press
**Copy invite link**, and send it.

- Keep the window open and the computer awake. Closing it ends the game for everyone.
- If Windows asks about network access, allow **private networks**, or friends on your Wi-Fi cannot
  join directly. The internet link works either way.
- Wait until the window says **ONLINE** before you send the link. It says so only after your computer
  has opened the game through the link. The waiting room shows the same under the copy button.
- The internet link is a free [Cloudflare quick tunnel](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).
  It needs no account. The helper program (`cloudflared`) is downloaded once and checked. Cloudflare
  gives no uptime guarantee and its terms apply. If your network blocks it, the game switches to
  [localhost.run](https://localhost.run) by itself, which is also free and needs no account. Its address can
  change during a long game.
- The link is new each time you host. Anyone who has it can open the game, but needs a room code to join.
- If the link changes during a game, the terminal shows the new one. Players who used the old link
  cannot take their seats back through the new one.
- If the link opens for you but not for a friend, their network may block it. Close the window and run
  `npm run host -- --other-link` to use the other service.
- `npm run host -- --wifi` skips the internet link.
- If the window says **NOT ONLINE**, it also says why. The details are in `.host/cloudflare.log` and
  `.host/localhost.run.log`.

## Work on the game

```
npm install
npm run dev
```

Open http://localhost:5173. To try it alone, open the invite link in a second tab: each tab is its
own player.

| Command | What it does |
| --- | --- |
| `npm test` | Rule, room and whole-game tests |
| `npm run typecheck` | Type check all three packages |
| `npm run build` then `npm start` | The production version, on http://localhost:3001 |

## Put it online permanently (optional)

Push this folder to a GitHub repository first. Then pick one.

### Option A: one free service (simplest)

The server also serves the client, so one host is enough.

1. In the [Render dashboard](https://dashboard.render.com), choose **New > Blueprint**.
2. Press **Connect** next to your repository. Render reads `render.yaml` and fills in everything: the
   free plan, in Frankfurt.
3. Press **Deploy Blueprint**, wait for it to finish, then open the service's address and share it.
   The address stays the same, and every push to the repository updates the game.

[Railway](https://railway.com) works too: build command `npm run build`, start command `npm start`.

### Option B: client on Vercel, server on Render or Railway

1. Deploy the server as in option A and copy its address.
2. In [Vercel](https://vercel.com/new), import the same repository and keep the root folder.
   `vercel.json` holds the settings. Add the environment variable `VITE_SERVER_URL` with the
   server's address, then deploy.
3. On the server host, set `CLIENT_ORIGIN` to the Vercel address and redeploy.

### Good to know

- Games live in the server's memory. A restart or a new deployment ends them.
- Render's free plan sleeps after 15 minutes without visitors, and then takes about a minute to wake. It
  may also restart at any time, which ends a running game.
- Run a single server instance. Rooms are not shared between instances.

## Versions and speed

The version, from the root `package.json`, shows on the home screen, in the waiting room and during a
game. Next to it is the delay: how long a message takes to the server and back. Under 150 ms feels
instant. A high number means the connection is slow, not the game.

## Changing things

| To change | Edit |
| --- | --- |
| Prices, rents, English street names and cards | `shared/src/editions/harbour.ts` and `city.ts` |
| All other text, and the French and Arabic versions | `shared/src/i18n/` (the city's are in `city/`) |
| Salary, fees, auction time, the game's name | `shared/src/constants.ts` |
| Colours and fonts | `client/src/index.css` |
| Sounds | `client/src/lib/sound.ts` |

`CLAUDE.md` explains how the code fits together.

## Rules that differ from what you may expect

- A mortgaged property that changes hands stays mortgaged, with no extra fee.
- Declined and bankrupt properties are auctioned only when the Auctions rule is on.
- A player who is disconnected for 45 seconds is played for, simply, until they return.
- With 6 to 10 players the districts are split many ways, so trading decides the game. Expect a long one.
- Leaving on purpose is final: your properties go back to the bank.
