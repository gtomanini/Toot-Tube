# Toot Tube

A top-down 2D online co-op game for up to 4 players. Cats and dogs sit on a round inner tube in
the middle of a river, one on each side, facing the center. Each player has a single action:
**hold to fart**. The fart works like a fan and pushes the tube the opposite way. The team has
to coordinate to make it up the river without popping the tube on thorns and branches.

> Status: **Stage 3 (online multiplayer)**. Up to 4 players race the first level, *Lazy
> River*, together through a room code. Solo (offline) play is still available. Art and sound
> come in Stage 4. See [PLAN.md](PLAN.md).

## How to play

1. Open the game, type your name and click **Create room**.
2. Share the 4-letter **room code** (or the invite link) with your friends. They type it and
   click **Join**.
3. The host picks the difficulty and clicks **Start race**.

Seats are split among the players:

| Players | Seats |
|---|---|
| 1 | You control all four |
| 2 | Two neighboring seats each, so each player can go diagonally |
| 3 | The first player gets two seats, the others one each |
| 4 | One seat each |

Each seat has its own fixed key. You only use the keys of your seats:

| Key | Seat |
|---|---|
| `W` | Top |
| `D` | Right |
| `S` | Bottom |
| `A` | Left |

- The key belongs to the **seat**, not to a direction on screen. As the tube spins, your
  letters are shown next to your animals, and the other players' names next to theirs.
- Two opposite animals farting together cancel out. Two neighbors send the tube diagonally.
- Grazing rocks and banks makes the tube spin.
- **Thorn balls** and **thorny branches** pop the tube. It respawns at the last checkpoint
  (the flags along the banks turn green when reached), and the timer keeps running.
- Cross the checkered finish line to win. The timer starts with the first fart, and the best
  time per level and difficulty is saved in the browser.
- If someone leaves mid-race, their seats go to a neighbor and the race goes on.

### Keys during a race

| Key | Online | Solo |
|---|---|---|
| `R` | Host: race again from the start | Restart |
| `L` | Host: back to the lobby | — |
| `Esc` | Leave the room | Back to the menu |
| `1` `2` `3` `4` | — (the host picks in the lobby) | Difficulty: Easy, Normal, Hard, Chaos |
| `T` | — | Physics tuning panel |

### Difficulties

| Level | What changes |
|---|---|
| Easy | Straight farts, strong thrust, the tube stops quickly |
| Normal | Default values |
| Hard | Angled farts: they push and spin the tube |
| Chaos | Angled farts, slippery water, strong bounces |

## Requirements

- Node.js 24 or newer (the project uses 26, pinned in `.nvmrc`)
- npm 10 or newer

## Getting started

```bash
nvm use
npm install
npm run dev
```

Then open http://localhost:5173. To try multiplayer on one computer, open it in a few browser
tabs and join the same room code.

`npm run dev` starts both:

- the **client** (Vite) at http://localhost:5173
- the **server** (Colyseus) at `ws://localhost:2567`

### Playing with friends on the same network

```bash
npm run dev:lan
```

Vite prints a `Network` address such as `http://192.168.0.10:5173`. Friends on the same Wi-Fi
open that address. The client connects to the game server on the same host, port 2567, so your
firewall must allow that port. Playing over the internet comes in Stage 6.

### Server settings

| Environment variable | Default | What it does |
|---|---|---|
| `GAME_SERVER_PORT` | `2567` | Port of the game server |
| `COLYSEUS_LATENCY` | — | Simulated round-trip latency in ms, for testing (e.g. `150`) |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Client and server in development mode, with auto reload |
| `npm run dev:lan` | Same, but the client is reachable from other devices on your network |
| `npm run build` | Builds the production client into `packages/client/dist` |
| `npm run typecheck` | Type-checks every package |

## Project layout

```
packages/
  shared/    Tube physics, race rules (pops, checkpoints, finish), seat rules, network
             protocol, difficulty values, level format. Used by both client and server.
    levels/  Levels as JSON (river-01.json = Lazy River)
  server/    Multiplayer server (Colyseus): rooms with codes, lobby, authoritative physics
  client/    The game in the browser (Phaser 4 + Vite)
    src/ui/      Menu and lobby (HTML over the game)
    src/race/    Race drivers: solo (local simulation) and online (server + interpolation)
    src/render/  Vector drawing of the tube, the animals and the level
    src/scenes/  Game scenes
```

## Tech

- **TypeScript** everywhere, with npm workspaces
- **Phaser 4** for the browser game
- **Vite** for the dev server and builds
- **Colyseus 0.18** for multiplayer: the server runs the physics at 60 Hz and sends state at
  20 Hz; clients only send "hold/release" and draw the tube ~100 ms in the past, blending
  between server states
- Small custom physics: one disc against rocks and banks, fixed 60 Hz step

## Roadmap

The full roadmap, with the design decisions, is in [PLAN.md](PLAN.md). In short:

1. ~~Setup~~
2. ~~Offline prototype, to tune the physics~~ (still open to tuning)
3. ~~Full level: hazards that pop the tube, checkpoints, finish line and timer~~
4. ~~Online multiplayer with rooms and invite codes~~
5. Art and sound (next)
6. Refined difficulties
7. Release
