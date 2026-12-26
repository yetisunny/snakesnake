# SnakeSnake

A 3D light-cycle arena on tiny planets, for one to six players: against bots, on a shared screen with up to four controllers, on a TV with phones as the controllers, or online with phones and PCs.

## Put it on GitHub Pages

1. Push this folder to a GitHub repository, on the `main` branch. Include the hidden `.github` folder.
2. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Open **Actions**, choose **Check and deploy**, and run it. After that, every push to `main` deploys by itself.

The game works at any address, so the repository can have any name.

## Work on it

You need [Node.js](https://nodejs.org) 22.12 or newer.

```sh
npm install
npm run dev      # play while you edit
npm run check    # types, linter, formatting and tests; GitHub runs the same
npm run format   # fix the formatting
npm run build    # create the website in dist/
```

## Where things are

| Folder        | What it does                                                                                               |
| ------------- | ---------------------------------------------------------------------------------------------------------- |
| `src/config`  | Numbers to tweak: gravity and speeds in `tuning.ts`, power-ups in `powerUps.ts`, arenas, fighters, colours |
| `src/sim`     | The rules: movement, trails, crashes, bots. No graphics, so it's easy to test                              |
| `src/net`     | Connections, messages, and hiding network delay                                                            |
| `src/lobby`   | Who plays, and hosting or joining rooms                                                                    |
| `src/render`  | Everything 3D                                                                                              |
| `src/input`   | Keyboard, touch and controllers                                                                            |
| `src/ui`      | The screens around the game. Their HTML is in `index.html`                                                 |
| `src/game.ts` | Connects all of the above                                                                                  |
| `src/assets`  | The fonts, Lilita One and Nunito, with their open licences                                                 |
| `relay`       | The Cloudflare Worker for networks that block direct connections                                           |

`sim` never imports from `render`, `ui` or `net`. Keep it that way: it lets the host, the guests and the tests run exactly the same rules.

## How online mode works

The code still calls it LAN, its first name.

The host's device runs the match. Guests send their input and get back positions 30 times a second. A guest's own rider reacts immediately, because the guest runs the same rules and corrects itself when the host's answer arrives.

- **With a room code**, PeerJS's free public server introduces the devices to each other. The game data then goes directly between them. If a network blocks that, it goes through a relay, if you have set one up (see below); the data stays encrypted.
- **Without internet**, two devices on the same Wi-Fi can connect by exchanging codes. The page must already be open on both.
- To use your own introduction server, build with `VITE_PEER_SERVER=https://your-server/path`.

### Big Screen

A TV or laptop shows the game in split screen, and up to six people join with their phones. Open the site with `/tv` behind it, or choose **Big Screen**, and scan the code.

It is an online room (`party` in the lobby) whose host has no rider. The phones send input as any guest does, but draw nothing and get no trails. Whoever joined first is the captain, who can start and pick the arena from their phone. See `src/ui/phonePad.ts`, `src/render/splitScreen.ts` and `src/styles/party.css`.

- Power-ups are decided by the host. Guests get them as events, and their effect on a rider as part of its state.
- Whoever is out watches a rider from above (`src/render/overhead.ts`): `V` goes to the next one, and dragging or zooming shows the whole arena.
- What happens to a body after a crash is in `src/render/crashes`. All of them follow the rhythm in `timing.ts`, and `src/render/grave.ts` marks the spot. `program.ts` has the word and the sounds for each, and `src/audio/crashSounds.ts` those sounds. Add one? Then also raise the number in `src/config/crashes.ts`. The flat death screens are in `src/ui/deathScreen.ts`; a button in the settings switches between them.
- Silly prizes after a round are in `src/config/awards.ts`, and `src/sim/roundStats.ts` counts for them.
- Whoever is out may choose once, after six seconds: ride on as a ghost, or do one big thing to
  everyone. A ghost that goes through a trail is slow for a moment. `src/config/ghosts.ts` has the numbers, `src/sim/entrant.ts` the states, `src/sim/chaos.ts`
  what the powers do to moving, and `src/sim/hazards.ts` the meteors and lava.
- When you change a message in `src/net/protocol.ts`, raise `PROTOCOL_VERSION`.

## The relay

Some networks don't let devices reach each other directly. Players there see "Found no way to connect". Cloudflare's relay (TURN) solves this, and the Worker in `relay/` gives the game short-lived logins for it. Without it, the game still works on networks that allow direct connections.

To set it up, with a free Cloudflare account:

1. In Cloudflare's dashboard, open **Realtime → TURN Server** and create a key. Keep its ID and secret; the secret is shown only once.
2. Put the Worker online. It asks you to log in, and prints the Worker's address at the end.

   ```sh
   cd relay
   npx wrangler deploy
   npx wrangler secret put TURN_KEY_ID
   npx wrangler secret put TURN_KEY_API_TOKEN
   ```

3. On GitHub, open **Settings → Secrets and variables → Actions → Variables** and add `RELAY_URL` with that address. Then run **Check and deploy** again.

To use it with `npm run dev`, put `VITE_RELAY_URL=<address>` in a file named `.env.local`.

- **Costs:** the first 1,000 GB a month are free, then $0.05 per GB (December 2026). A guest in a six-player match uses about 0.14 GB an hour, and only if a direct connection fails.
- **Limits:** the allowed websites and the number of logins per day are in `relay/wrangler.jsonc`. Run `npx wrangler deploy` after changing them. The daily limit is on logins, not on data.
- **Switching it off:** delete the TURN key in the dashboard. Logins already given out stop working a little later.

## Keep it fast on weak PCs

The game must stay playable without a real graphics card. For every new effect:

- It needs a version for LOW quality, or must be off there. LOW has no blur, glow, shadows of trails, or smoothed edges.
- No full-screen effects such as bloom. Paint the light into the object's own shader instead, as `src/render/neon.ts` does.
- Work per frame must not grow with the length of the match. `src/render/trailMesh.ts` only writes what is new.
- Create objects before the round, not during it. `src/render/effects.ts` reuses a fixed number of sparks.

Without a choice by the player, the game switches to LOW when it runs below 40 frames per second for three seconds.
