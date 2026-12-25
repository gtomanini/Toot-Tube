# MVP plan — Toot Tube

A top-down 2D online co-op game for up to 4 players. The players are cats and dogs sitting on a
round inner tube in a river. Each one has a single action: **hold to fart**. The fart works like
a fan and pushes the tube the opposite way.

> This is an original game, with its own name, characters and art. The mechanics are inspired
> by the genre, but we do not copy the name, art, music or levels of any existing game.

---

## 1. Rules and design decisions

| Topic | Decision |
|---|---|
| Players | 1 to 4, online |
| Seats | 4 fixed seats on the tube (top, right, bottom, left), facing the center |
| Action | Hold the button = continuous push while it is held |
| Fart direction | Straight out of the tube (pushes without spinning). Angled farts only on Hard and Chaos |
| Gas | Unlimited |
| River current | None by default: the tube moves by farting. Some levels have current stretches (added later, see "More levels") |
| Failure | The tube pops and goes back to the last checkpoint |
| Fewer than 4 players | Seats are split among the humans, no bots (see 1.1) |
| Art | Simple vector with a dark outline; cats and dogs with selectable coats |
| Language | Game in English and Brazilian Portuguese (texts in [i18n.ts](packages/client/src/i18n.ts)); code and docs in English |

### 1.1 Seat assignment

Seats are numbered 0 = top, 1 = right, 2 = bottom, 3 = left.

| Players | Split |
|---|---|
| 1 | P1: 0, 1, 2, 3 |
| 2 | P1: 0 + 1 · P2: 2 + 3 (neighbors, so each one can go diagonally) |
| 3 | P1: 0 + 1 · P2: 2 · P3: 3 (the first to join gets 2) |
| 4 | One seat each |

If someone leaves mid-game, their seats go to the player in the neighboring seat. The game does
not stop.

### 1.2 Controls (keyboard, for the MVP)

Each seat has its own fixed key in WASD:

| Seat | Key |
|---|---|
| 0 · top | `W` |
| 1 · right | `D` |
| 2 · bottom | `S` |
| 3 · left | `A` |

Each player only uses the keys of their own seats: one key with 1 seat, two with 2, all four
when playing alone. The key belongs to the seat, not to a screen direction. When the tube spins,
the `W` animal may end up at the bottom of the screen, so each animal shows its key label.
Touch controls for phones come after the MVP.

### 1.3 Difficulty levels

Every value lives in a config file ([config.ts](packages/shared/src/config.ts)), so we can tune
by playing.

| | Easy | Normal | Hard | Chaos |
|---|---|---|---|---|
| Fart angle | 0° | 0° | 12° (pushes **and** spins) | 20° (pushes **and** spins) |
| Fart thrust | high | medium | medium | medium |
| Water drag | high (tube stops quickly) | medium | medium | low (tube slides) |
| Bounce off rocks | soft | medium | medium | strong |
| Hazards that pop the tube | fewer | default | default | more |

**Hard** only changes the fart direction. **Chaos** combines angled farts with slippery water,
strong bounces and more hazards.

---

## 2. Tech

| Part | Choice |
|---|---|
| Language | TypeScript everywhere |
| Client | Phaser 4 + Vite 8 (runs in the browser) |
| Server | Node.js + Colyseus 0.18 (`@colyseus/core` + `ws-transport` + `schema`) |
| Node | v26 (pinned in `.nvmrc`) |
| Physics | Small and custom, in the shared package (a circle against circles and segments) |
| Levels | JSON files. Later, if needed, the Tiled editor |
| Repo layout | Monorepo with npm workspaces |

### 2.1 Network architecture

- **The server is authoritative.** It runs the simulation at 60 Hz and sends state at ~20 Hz.
- **The client only sends input:** `{ seat, holding: true | false }` when a key is pressed or
  released. Never positions.
- **The client interpolates** the tube between the last two received states, with a deliberate
  ~100 ms delay to keep it smooth.
- **Instant local feedback:** when you press, your animal's tail, cloud and sound start right
  away, without waiting for the server. Only the tube movement comes from the server.
- **Physics lives in the `shared` package**, so the client can run it alone in Stage 1 (offline
  prototype) and, if ever needed, do client-side prediction.

### 2.2 Room state (Colyseus schema)

```
RoomState
  phase: "lobby" | "playing" | "finished"
  difficulty: "easy" | "normal" | "hard" | "chaos"
  levelId: string
  timeMs: number
  checkpoint: number
  raft: { x, y, angle, vx, vy, va, popped: boolean }
  seats[4]: { owner: sessionId | "", holding: boolean }
  players: Map<sessionId, { name, animal: "cat" | "dog", fur: number, ready: boolean }>
```

**Client-to-server messages:** `hold {seat, on}`, `setProfile {name, animal, fur}`, `ready`,
`setDifficulty` (host only), `start` (host only).

### 2.3 Tube physics model

- Circular body with position, velocity, angle and angular velocity.
- Each holding seat applies a force `F` in the direction `-(seat's outward direction)`, taking
  the tube's current rotation into account. On Hard and Chaos that direction is tilted by the
  configured angle, which creates torque.
- Linear and angular drag simulate the water.
- Collision with rocks and banks: the tube bounces (restitution) and tangential friction spins
  it. This is the main source of rotation on Easy and Normal.
- Touching a sharp hazard: the tube pops, plays a short animation and goes back to the
  checkpoint with zero velocity.

---

## 3. Folder structure

```
toot-tube/
  package.json            # workspaces
  packages/
    shared/               # physics, constants, types, level format
      src/physics.ts
      src/config.ts       # thrust, drag, difficulties
      src/level.ts        # types + helpers
      src/run.ts          # race rules: pops, checkpoints, finish, timer
      src/seats.ts        # seat assignment and hand-over, room codes
      src/protocol.ts     # synced state shape and messages
      levels/             # levels as JSON
    server/               # Colyseus
      src/index.ts
      src/RaftRoom.ts
      src/schema.ts
    client/               # Phaser + Vite
      index.html
      src/main.ts
      src/app.ts          # menu → lobby → race flow, owns the room connection
      src/ui/overlay.ts   # menu and lobby (HTML)
      src/race/           # RaceDriver: solo and online
      src/scenes/Game.ts
      src/scenes/Backdrop.ts
      src/render/         # vector drawing: tube, animals, farts, river
      src/net.ts
```

---

## 4. Stages

Each stage ends with something playable and verifiable.

### Stage 0 — Setup ✅
- Create the monorepo, set up TypeScript, Vite and the `dev` scripts.
- **Done when:** `npm run dev` starts client and server and the browser shows a blank screen.

### Stage 1 — Offline prototype (find the fun) ✅ physics still open to tuning
- Physics in `shared`, a tube with 4 seats controlled by `W` `D` `S` `A`, a following camera,
  a test level with banks and rocks.
- Tune thrust, drag and bounce until it feels good to control. Press `T` in game for the
  tuning panel.
- **Done when:** you can get through the test level alone and the controls are fun.
  This is the most important stage: if it isn't fun here, no amount of networking will save it.

### Stage 2 — Full level ✅
- Sharp hazards (popping), checkpoints, finish line, timer, victory screen.
- JSON level format and a first real level (`river-01`, *Lazy River*).
- **Done when:** you can play start to finish, pop, and go back to the checkpoint.
- Race rules live in [run.ts](packages/shared/src/run.ts) so the server can reuse them in
  Stage 3. The best time per level and difficulty is kept in the browser's localStorage.

### Stage 3 — Online ✅
- Colyseus server running the simulation, rooms with a 4-letter code, joining by code.
- Seat assignment, controls per number of seats, interpolation, instant local feedback.
- Leaving mid-game hands the seats over.
- **Done when:** 4 browser tabs play together, including with 150 ms of simulated latency.
- Notes:
  - The room is locked while racing; new players join when it is back in the lobby.
  - The host (first to join, then the next one) picks the difficulty, starts, restarts (`R`)
    and returns everyone to the lobby (`L`).
  - Menu and lobby are HTML over the canvas ([overlay.ts](packages/client/src/ui/overlay.ts));
    an invite link `?room=CODE` pre-fills the code.
  - The game scene talks to a `RaceDriver` ([race/](packages/client/src/race/driver.ts)):
    solo runs the simulation locally, online sends inputs and interpolates server states.
  - Not done yet: reconnecting after a dropped connection, and checking that a new random
    room code is not already in use (4 letters from 24 = 331,776 codes).

### Stage 4 — Art and juice ✅
- Cats and dogs with coats chosen in the lobby, tail lifting, fart clouds, popping animation,
  water ripples.
- Sounds: farts (several, pitch varying per animal), bounce, pop, checkpoint and victory.
  Use CC0 sounds or record/generate our own.
- **Done when:** you want to show it to your friends.
- Notes:
  - 10 named characters, picked in the menu (remembered) or in the lobby (`setLook`): cats
    Bilu (black), Cotoco (white, no ears), Emily (gray tabby), Nora (calico), Bruno (brown
    tabby in a wheelchair, back legs paralyzed), Jojo (white with black markings) and Donatello (yellow); dogs
    Foguete (brown miniature pinscher), Julia (caramel) and Joel (brown and black). Dark-furred characters get colored
    eyes.
  - Bruno's power (in the shared simulation, `stepRun`): while he farts, a poop drops at
    `POOP_RATE` per second (random, decided by the server online) and pushes the tube by
    `POOP_BOOST` along his fart. Which seat shows which character is a shared rule
    ([characters.ts](packages/shared/src/characters.ts)) so the server knows where Bruno sits.
    A player's extra seats get looks nobody picked ([looks.ts](packages/client/src/render/looks.ts)).
  - Faces: animals blink now and then and squint while farting.
  - Juice: wake rings behind the moving tube, a squash when it hits something, camera shake on
    a pop.
  - All sounds are synthesized with the Web Audio API in [sfx.ts](packages/client/src/audio/sfx.ts):
    farts are a sawtooth with a fast volume flutter plus a little noise, pitched by animal
    (cats higher, dogs lower). `M` mutes. The server now also broadcasts hard impacts (speed
    ≥ 120, at most one per 120 ms) so everyone hears the thumps.

### Extra — Voice chat ✅
- Added between Stages 4 and 5 so players can coordinate by talking.
- Opt-in "Join voice chat" in the lobby; open mic, `V` mutes/unmutes (lobby and race).
- WebRTC full mesh (max 6 connections for 4 players) in
  [voice.ts](packages/client/src/voice/voice.ts). The game server relays signaling
  (`signal` messages, max 16 KB) and syncs `voice` / `micMuted` per player. The player with
  the smaller session id makes the offer, so both sides never call at once.
- The WebSocket transport's max payload was raised from the 4 KB default to 32 KB: a WebRTC
  offer can be bigger than 4 KB, and going over the limit disconnects the player.
- Talking players light up in the lobby and on the tube (audio level from an AnalyserNode).
  Each player can mute others locally.
- Needs HTTPS or localhost for the microphone (the live site has HTTPS).
- TURN relay for strict networks (mobile carriers, offices): the server hands out ICE servers
  with the `getIce` → `ice` messages, only to players in a room, so TURN secrets never reach
  the public page ([ice.ts](packages/server/src/ice.ts)). Metered via `METERED_DOMAIN` +
  `METERED_API_KEY` (used by the live game), Cloudflare Realtime TURN via `TURN_KEY_ID` +
  `TURN_KEY_API_TOKEN` (24 h credentials), or any provider via `ICE_SERVERS`. Fetched lists
  are reused for 6 h; if the provider fails, voice falls back to STUN. Setup in [docs/DEPLOY.md](docs/DEPLOY.md).

### Extra — Touch controls ✅
- Phones and tablets get on-screen buttons, one per seat the player controls, built from
  pointer events with pointer capture so several fingers can hold different buttons
  ([touch.ts](packages/client/src/ui/touch.ts)). Shown when the pointer is coarse, or with
  `?touch=1`.
- A top bar replaces the keys: Menu/Leave, Restart, Lobby (host), difficulty (solo), Sound, Mic.
- The world camera zooms out on small screens (about 900×650 world units visible, never
  zooming in); a second camera draws the HUD so it keeps its size.
- No pinch zoom or page scrolling during play; 16 px inputs so iOS does not zoom on focus;
  a hint suggests landscape in portrait.
- Tested by emulating phone sizes and touch in the browser pane; still to test on real
  devices (iPhone Safari and Android Chrome) once deployed.

### Extra — More levels ✅
- First five, after Lazy River: Pebble Run (rock slalom), Bramble
  Bends (branches at every bend), Thorn Lagoon (a wide lake full of thorn balls), The Narrows
  (tight zig-zag canyon) and Gassy Gauntlet (four checkpoints, everything at once).
- Then five more: Pinball Pond (big rocks), Beaver Dams (branches from alternating banks),
  Boulder Maze (rock walls with one gap each), Fork in the River (an island: thorny wide
  channel or clean narrow one) and The Long Toot (marathon finale, five checkpoints).
- The host picks the level in the lobby (`setLevel` message, lobby only); solo players pick
  it in the menu (remembered in localStorage). Best times are kept per level and difficulty.
- Currents (`currents` in the level JSON): stretches of river where the water flows at a given
  velocity, optionally limited to an x range. Drag acts on the tube's speed relative to the
  water, so an idle tube drifts with the flow. The strength scales per difficulty
  (`current`: Easy 0.6, Normal/Hard 1, Chaos 1.2). Drawn as white streaks drifting with the
  water. Used in Pebble Run, Bramble Bends, The Narrows, Beaver Dams, Fork in the River and
  The Long Toot.
- `npm run check:levels` ([tools/](packages/shared/tools)) checks every level: a grid search
  for a free path that keeps clear of hazards, then an autopilot that farts along that path
  with the real physics and must finish on every difficulty.

### Extra — Moving obstacles and scoreboard ✅
- Whirlpools, logs and alligators (`whirlpools`, `logs`, `gators` in the level JSON,
  [obstacles.ts](packages/shared/src/obstacles.ts)). Their position is a function of the race
  clock, so nothing extra is synced; the client draws them at the same interpolated time as the
  tube. Used in Pebble Run, Thorn Lagoon, Gassy Gauntlet, Pinball Pond, Beaver Dams and The
  Long Toot. `check:levels` also checks their placement, and its autopilot dodges alligators.
- Scoreboard ([stats.ts](packages/shared/src/stats.ts), [results.ts](packages/client/src/ui/results.ts)):
  the simulation splits the tube's speed into the share each seat gave it, and blames a hit or
  pop on the seat with the largest share going into the obstacle. Stats are per seat, sent with
  the `finish` event, and added up per player. When a player leaves mid-race, their seats start
  from zero for the new owner.

### Stage 5 — Difficulties
- Easy, Normal, Hard (angled farts) and Chaos (angled farts + slippery water + more hazards),
  chosen by the host in the lobby.
- **Done when:** all four levels are playable and each one is clearly harder than the last.

### Stage 6 — Release
- In progress: deployment to Render is set up with [render.yaml](render.yaml) (free web
  service for the server, free static site for the client). See [docs/DEPLOY.md](docs/DEPLOY.md) for the steps.
- The client is static: it can be served by the local Apache or any static host.
- The server goes to Fly.io, Render or a VPS, over `wss://`.
- ✅ HTTPS for the client (Render) and TURN support for voice (needs a TURN key in the server's environment).
- Map the host's port variable to `GAME_SERVER_PORT`.
- **Done when:** friends play through a link, from different homes.

---

## 5. Out of the MVP (ideas for later)

- Gamepad support
- Emotes and quick pings ("me!", "wait!")
- Best-time leaderboard per level
- More animals and accessories (hats, glasses)

## 6. Open questions

- Where to host the server (decide in Stage 6)
- Whether cats and dogs get different fart sounds or strength, or only different looks
