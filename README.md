# Toot Tube

A top-down 2D online co-op game for up to 4 players. Cats and dogs sit on a round inner tube in
the middle of a river, one on each side, facing the center. Each player has a single action:
**hold to fart**. The fart works like a fan and pushes the tube the opposite way. The team has
to coordinate to make it up the river without popping the tube on thorns and branches.

**Play it now: [toot-tube.onrender.com](https://toot-tube.onrender.com/)** — on a computer or
a phone (landscape works best). The server runs on Render's free plan, so if nobody played for
a while the first connection can take up to a minute.

> **Version 1.0.0.** Up to 4 players race any of the [11 levels](#levels) together through
> a room code, each with the cat or dog they picked, or alone offline. What is in each version
> is in the [CHANGELOG](CHANGELOG.md); what comes next is in [PLAN.md](PLAN.md).

## How to play

1. Open the game, type your name, pick your character (see [Characters](#characters)) and click
   **Create room**.
2. Share the 4-letter **room code** (or the invite link) with your friends. They type it and
   click **Join**.
3. Anyone can change their animal in the lobby. The host picks the level and the difficulty
   and clicks **Start race**.

To play alone, pick a level in the menu and click **Play solo**.

### Levels

| # | Level | What makes it tricky |
|---|---|---|
| 1 | Lazy River | A calm warm-up with a few rocks, thorns and branches |
| 2 | Pebble Run | A slalom through lots of rocks, with rapids that carry you up through them, and three whirlpools |
| 3 | Bramble Bends | A snaking river with thorny branches at every bend; at some bends the current pushes you toward them |
| 4 | Thorn Lagoon | The river opens into a wide lake full of floating thorn balls, patrolled by four alligators |
| 5 | The Narrows | A tight zig-zag canyon where the tube barely fits, flowing against you |
| 6 | Gassy Gauntlet | Four checkpoints and everything at once: logs, alligators and a whirlpool too |
| 7 | Pinball Pond | A wide pond of big round rocks to bounce between (wild on Chaos), with whirlpools and drifting logs |
| 8 | Beaver Dams | Thorny branches from alternating banks: weave left and right while side currents push you toward them and logs drift across |
| 9 | Boulder Maze | Walls of rocks across the river, each with one gap to find |
| 10 | Fork in the River | An island splits the river: a wide thorny channel that flows your way, or a narrow clean one that flows against you |
| 11 | The Long Toot | The marathon: dams, a boulder maze, a canyon against the current and a drifting thorn lake, with whirlpools, logs and alligators; five checkpoints |

Every level is checked by `npm run check:levels`: a free path must exist from the start to
the finish, moving obstacles must be placed fairly (no log can crush the tube, nothing reaches
a respawn point), and an autopilot must be able to finish it on every difficulty.

### Moving obstacles

- **Whirlpools** drag the tube around and toward the middle, and make it spin, so your keys end
  up pointing somewhere else. They do not pop it.
- **Logs** drift from side to side. They are solid: they bounce the tube and shove it along.
- **Alligators** swim back and forth. Touching one pops the tube. *Chomp!*

### Scoreboard

At the end of a race, everyone sees who did what: seconds farting, how far each one pushed the
tube up the river (it can be negative!), and the bumps and pops they **caused**. The game keeps
track of how much each seat contributed to the tube's speed, so the blame goes to whoever pushed
it into the rock. Hits caused by the river itself count for nobody. There are awards for the
gassiest player, the tube engine, the rock magnet and the tube popper. If one person controls
all the seats, the scoreboard compares the animals instead.

### Characters

| Name | Who |
|---|---|
| **Bilu** | Black cat with yellow eyes |
| **Cotoco** | White cat with no ears |
| **Emily** | Gray tabby cat |
| **Nora** | Calico cat: white with orange and black patches |
| **Bruno** | Brown tabby cat whose back legs are paralyzed; he gets around in a little wheelchair. **Special power:** see below |
| **Foguete** | Brown miniature pinscher (small, with a higher-pitched toot) |
| **Jojo** | White cat with black markings |
| **Joel** | Brown dog with a black back and black ears |
| **Donatello** | Yellow cat with darker stripes |
| **Julia** | Caramel dog with a dark muzzle, like the *vira-lata caramelo*, Brazil's beloved mixed-breed street dog |

### Bruno's special power

While Bruno farts, now and then (about once every 1.5 seconds on average) a poop drops out
behind him and gives the tube an **extra push** in the direction of his fart. The poops float
on the river for a few seconds and then sink; they do not get in anyone's way. Online, the
server decides when they drop, so everyone sees the same thing.

### Language

The game is in **English** and **Brazilian Portuguese**. It starts in your browser's language;
the switch at the top of the menu and the lobby changes it, and your choice is remembered.
Each player sees the game in their own language, even in the same room.

All texts are in [i18n.ts](packages/client/src/i18n.ts). A text missing from one of the
languages is a type error, so `npm run typecheck` catches it.

### Voice chat

Click **Join voice chat** in the lobby to talk with the other players; the browser asks for
microphone access. The mic is open (no push-to-talk): press `V` at any time, in the lobby or
during a race, to mute or unmute it. Players who are talking light up in the lobby list and
next to their animals on the tube, and you can mute any other player just for yourself.

- Made for friends who are far apart: voice works across different homes, cities and
  networks, including mobile data (4G/5G), thanks to a relay server (see below).
- Browsers only allow the microphone on **localhost or HTTPS**. Over `npm run dev:lan`
  (plain http) voice chat is not available; it works on the live site, which uses HTTPS.
- The browser pane inside some apps blocks the microphone; use a regular browser.

#### How voice connects

Voice uses WebRTC. The audio does not go through the game server; it goes between the
players' browsers, either directly or through a relay:

```mermaid
flowchart LR
  A[Player A] -- "(1) join voice: asks for ICE servers" --> G[Game server]
  G -- "(2) STUN + TURN list (only to players in the room)" --> A
  A <-- "(3) connection setup messages, relayed" --> G
  G <--> B[Player B]
  A <== "(4a) audio, direct (most home networks)" ==> B
  A <-. "(4b) audio through the TURN relay (mobile data, strict networks)" .-> T[Metered TURN relay]
  T <-.-> B
```

1. When you click **Join voice chat**, your browser asks the game server which ICE servers
   to use: a STUN server (finds a direct route) and the TURN relay with its credentials.
2. The server only answers players who are in a room, so the relay cannot be used by
   strangers and its credentials never appear in the public web page.
3. The two browsers exchange their connection details through the game server.
4. They connect **directly** when they can (most home networks). When a network blocks that,
   as mobile carriers and offices often do, the audio goes through the **TURN relay** instead.

On the live game the relay is [Metered](https://www.metered.ca/). If the game server has no
relay configured, or the relay does not answer, voice still works with STUN only, just not on
the networks that block direct connections. How to set up a relay:
[docs/DEPLOY.md](docs/DEPLOY.md#voice-chat-relay-turn).

Privacy: with a direct connection, each player can see the others' IP addresses, as in any
peer-to-peer call. Through the relay, the other players see the relay's address instead.

Your first seat shows the animal you picked. If you control more than one seat, the extra ones
get animals nobody picked, so a solo player is not four identical cats.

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
- **Currents:** on some levels the water flows, shown by white streaks drifting the way it
  goes. A current carries the tube along: it can help you, hold you back or push you sideways
  into trouble. Currents are weaker on Easy and stronger on Chaos.
- **Thorn balls** and **thorny branches** pop the tube. It respawns at the last checkpoint
  (the flags along the banks turn green when reached), and the timer keeps running.
- Cross the checkered finish line to win. The timer starts with the first fart, and the best
  time per level and difficulty is saved in the browser.
- If someone leaves mid-race, their seats go to a neighbor and the race goes on.

### On a phone or tablet

On touch screens the game shows one big round button per seat you control, with your
animal and its letter: **hold a button to fart**. You can hold several at once (one finger
each). With all four seats (solo), W and A sit under your left thumb and D and S under your
right one. A small bar at the top has Menu/Leave, Restart and Lobby (host), Sound and Mic.

- Landscape works best; in portrait the game zooms out and suggests turning the phone.
- The camera zooms out on small screens so enough of the river stays visible.
- Add `?touch=1` to the address to try the touch controls with a mouse.

### Keys during a race

| Key | Online | Solo |
|---|---|---|
| `R` | Host: race again from the start | Restart |
| `L` | Host: back to the lobby | — |
| `Esc` | Leave the room | Back to the menu |
| `M` | Sound on/off (remembered) | Sound on/off (remembered) |
| `V` | Mute/unmute your microphone (voice chat) | — |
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
firewall must allow that port. To play over the internet, use the
[live game](https://toot-tube.onrender.com/) or deploy your own copy ([docs/DEPLOY.md](docs/DEPLOY.md)).

### Server settings

| Environment variable | Default | What it does |
|---|---|---|
| `GAME_SERVER_PORT` | `2567` | Port of the game server |
| `NODE_ENV` | — | With `production`, the server listens on the host's `PORT` (Render sets it) |
| `COLYSEUS_LATENCY` | — | Simulated round-trip latency in ms, for testing (e.g. `150`) |
| `METERED_DOMAIN`, `METERED_API_KEY` | — | Metered TURN for the voice chat relay ([docs/DEPLOY.md](docs/DEPLOY.md#voice-chat-relay-turn)) |
| `TURN_KEY_ID`, `TURN_KEY_API_TOKEN` | — | Cloudflare Realtime TURN instead of Metered |
| `ICE_SERVERS` | Google STUN | JSON list of ICE servers for voice, if you use another TURN provider |

Client setting (read by Vite at build/dev time):

| Environment variable | Default | What it does |
|---|---|---|
| `VITE_SERVER_URL` | same host, port 2567 | Address of the game server, e.g. `wss://toot-tube-server.onrender.com` |
| `VITE_ICE_SERVERS` | — | For testing only: a fixed JSON list of ICE servers baked into the page, instead of asking the game server. Anything here is public |

## Deploying

The live game runs on free plans:

| Part | Where |
|---|---|
| Game page (static, HTTPS) | Render static site: `toot-tube.onrender.com` |
| Game server (rooms, physics, voice setup) | Render web service: `toot-tube-server.onrender.com` |
| Voice relay (TURN) | Metered, configured on the game server with `METERED_DOMAIN` and `METERED_API_KEY` |

Render uses the [render.yaml](render.yaml) Blueprint, and every push to `main` redeploys it.
The steps, the relay setup and what to know about the free plans are in
[docs/DEPLOY.md](docs/DEPLOY.md).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Client and server in development mode, with auto reload |
| `npm run dev:lan` | Same, but the client is reachable from other devices on your network |
| `npm run build` | Builds the production client into `packages/client/dist` |
| `npm run typecheck` | Type-checks every package |
| `npm run check:levels` | Checks that every level can be finished (free path + autopilot) |

## Project layout

```
packages/
  shared/    Tube physics, race rules (pops, checkpoints, finish), seat rules, network
             protocol, difficulty values, level format. Used by both client and server.
    levels/  Levels as JSON (river-01.json = Lazy River ... river-11.json = The Long Toot)
    tools/   Level checker (free path + autopilot), run by `npm run check:levels`
  server/    Multiplayer server (Colyseus): rooms with codes, lobby, authoritative physics
  client/    The game in the browser (Phaser 4 + Vite)
    src/ui/      Menu and lobby (HTML over the game), animal picker, touch controls
    src/race/    Race drivers: solo (local simulation) and online (server + interpolation)
    src/render/  Vector drawing of the tube, the 10 animals and the levels
    src/audio/   Synthesized sound effects (Web Audio API, no audio files)
    src/voice/   Voice chat (WebRTC mesh, signaling through the game server)
    src/scenes/  Game scenes
docs/        DEPLOY.md: how the live game is deployed on Render
render.yaml  Render Blueprint (server + static site)
```

## Tech

- **TypeScript** everywhere, with npm workspaces
- **Phaser 4** for the browser game
- **Vite** for the dev server and builds
- **Colyseus 0.18** for multiplayer: the server runs the physics at 60 Hz and sends state at
  20 Hz; clients only send "hold/release" and draw the tube ~100 ms in the past, blending
  between server states
- Small custom physics: one disc against rocks and banks, fixed 60 Hz step
- **WebRTC** voice chat between the players (a full mesh: with 4 players, 6 connections), with
  a TURN relay ([Metered](https://www.metered.ca/)) for networks that block direct connections;
  the game server relays the setup messages and hands out the relay credentials

## Roadmap

The full roadmap, with the design decisions, is in [PLAN.md](PLAN.md). In short:

1. ~~Setup~~
2. ~~Offline prototype, to tune the physics~~ (still open to tuning)
3. ~~Full level: hazards that pop the tube, checkpoints, finish line and timer~~
4. ~~Online multiplayer with rooms and invite codes~~
5. ~~Art and sound~~
6. Refined difficulties (next)
7. Release
