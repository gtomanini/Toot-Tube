# Toot Tube

A top-down 2D online co-op game for up to 4 players. Cats and dogs sit on a round inner tube in
the middle of a river, one on each side, facing the center. Each player has a single action:
**hold to fart**. The fart works like a fan and pushes the tube the opposite way. The team has
to coordinate to make it up the river without popping the tube on rocks and branches.

> Status: **Stage 2 (full offline level)**. The first level, *Lazy River*, is playable start to
> finish on a single computer: hazards that pop the tube, checkpoints, a finish line, a timer and
> best times. Online multiplayer comes in Stage 3. See [PLAN.md](PLAN.md).

## How to play

| Key | Action |
|---|---|
| `W` | The animal in the top seat farts |
| `D` | The animal in the right seat farts |
| `S` | The animal in the bottom seat farts |
| `A` | The animal in the left seat farts |

- The key belongs to the **seat**, not to a direction on screen. As the tube spins, each
  animal's letter is shown next to it.
- Two opposite animals farting together cancel out. Two neighbors send the tube diagonally.
- Grazing rocks and banks makes the tube spin.
- **Thorn balls** and **thorny branches** pop the tube. It respawns at the last checkpoint
  (the flags along the banks turn green when reached), and the timer keeps running.
- Cross the checkered finish line to win. The timer starts with the first fart, and the best
  time per level and difficulty is saved in the browser.

In the prototype, one person controls all four seats. Online, seats are split among the players
(with 2 players, each one gets two neighboring seats).

### Prototype shortcuts

| Key | Action |
|---|---|
| `1` `2` `3` `4` | Difficulty: Easy, Normal, Hard, Chaos |
| `R` | Restarts the race from the beginning |
| `T` | Opens the physics tuning panel |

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

Then open http://localhost:5173.

`npm run dev` starts both:

- the **client** (Vite) at http://localhost:5173
- the **server** (Colyseus) at `ws://localhost:2567`

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Client and server in development mode, with auto reload |
| `npm run build` | Builds the production client into `packages/client/dist` |
| `npm run typecheck` | Type-checks every package |

## Project layout

```
packages/
  shared/    Tube physics, race rules (pops, checkpoints, finish), difficulty values,
             level format and constants. Used by both client and server.
    levels/  Levels as JSON (river-01.json = Lazy River)
  server/    Multiplayer server (Colyseus): rooms and state sync
  client/    The game in the browser (Phaser 4 + Vite)
    src/render/  Vector drawing of the tube, the animals and the level
    src/scenes/  Game scenes
```

## Tech

- **TypeScript** everywhere, with npm workspaces
- **Phaser 4** for the browser game
- **Vite** for the dev server and builds
- **Colyseus 0.18** for multiplayer (the server is authoritative over the physics)
- Small custom physics: one disc against rocks and banks, fixed 60 Hz step

## Roadmap

The full roadmap, with the design decisions, is in [PLAN.md](PLAN.md). In short:

1. ~~Setup~~
2. ~~Offline prototype, to tune the physics~~ (still open to tuning)
3. ~~Full level: hazards that pop the tube, checkpoints, finish line and timer~~
4. Online multiplayer with rooms and invite codes (next)
5. Art and sound
6. Refined difficulties
7. Release
