# Orbital Trail

A 3D light-cycle arena on tiny planets, for one to six players: against bots, on a shared keyboard, or over LAN with phones and PCs.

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

| Folder        | What it does                                                                   |
| ------------- | ------------------------------------------------------------------------------ |
| `src/config`  | Numbers to tweak: gravity and speeds in `tuning.ts`, arenas, fighters, colours |
| `src/sim`     | The rules: movement, trails, crashes, bots. No graphics, so it's easy to test  |
| `src/net`     | Connections, messages, and hiding network delay                                |
| `src/lobby`   | Who plays, and hosting or joining rooms                                        |
| `src/render`  | Everything 3D                                                                  |
| `src/input`   | Keyboard and touch                                                             |
| `src/ui`      | The screens around the game. Their HTML is in `index.html`                     |
| `src/game.ts` | Connects all of the above                                                      |

`sim` never imports from `render`, `ui` or `net`. Keep it that way: it lets the host, the guests and the tests run exactly the same rules.

## How LAN mode works

The host's device runs the match. Guests send their input and get back positions 30 times a second. A guest's own rider reacts immediately, because the guest runs the same rules and corrects itself when the host's answer arrives.

- **With a room code**, PeerJS's free public server introduces the devices to each other. The game data then goes directly between them. If a network blocks that, the browser tries PeerJS's relay servers; the data stays encrypted.
- **Without internet**, two devices on the same Wi-Fi can connect by exchanging codes. The page must already be open on both.
- To use your own introduction server, build with `VITE_PEER_SERVER=https://your-server/path`.
- When you change a message in `src/net/protocol.ts`, raise `PROTOCOL_VERSION`.

## Keep it fast on weak PCs

The game must stay playable without a real graphics card. For every new effect:

- It needs a version for LOW quality, or must be off there. LOW has no blur, glow, shadows of trails, or smoothed edges.
- No full-screen effects such as bloom. Paint the light into the object's own shader instead, as `src/render/neon.ts` does.
- Work per frame must not grow with the length of the match. `src/render/trailMesh.ts` only writes what is new.
- Create objects before the round, not during it. `src/render/effects.ts` reuses a fixed number of sparks.

Without a choice by the player, the game switches to LOW when it runs below 40 frames per second for three seconds.
