# Changelog

All notable changes to Toot Tube are listed here. Versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Moving obstacles in six levels: whirlpools, drifting logs and alligators.
- A scoreboard at the end of the race: who farted the most, who moved the tube forward and who
  caused the bumps and pops, with awards.
- Julia, a caramel dog; Joel, a brown and black dog; and Donatello, a yellow cat.
- The whole game in Brazilian Portuguese as well as English. It starts in the browser's
  language, and a switch in the menu and the lobby changes it.
- Voice chat relay (TURN) through the game server, for mobile and strict networks.

### Removed

- Biscuit, Patches, Mocha and Bandit. There are now 10 characters: Bilu, Cotoco, Emily, Nora,
  Bruno, Jojo and Donatello (cats); Foguete, Julia and Joel (dogs).

### Fixed

- Online, the panel at the end of a race could disappear right after it showed up.
- On small screens the top of the lobby (room code, invite link) could not be reached.
- The physics tuning panel no longer opens behind the level card.

## [1.0.0] - 2026-12-07

The first release. Play it at [toot-tube.onrender.com](https://toot-tube.onrender.com/).

### Gameplay

- Top-down online co-op for up to 4 players: cats and dogs sit on a round inner tube, one on
  each side, and steer it up the river by farting. Hold your key to fart; the tube moves the
  opposite way.
- One fixed key per seat (`W` top, `D` right, `S` bottom, `A` left). With fewer than 4
  players, the seats are split among them.
- Thorn balls and thorny branches pop the tube, which respawns at the last checkpoint.
  Rocks and banks bounce it and make it spin.
- Timer from the first fart, pop counter, and best time per level and difficulty saved in
  the browser.
- Four difficulties: Easy, Normal, Hard (angled farts that spin the tube) and Chaos (angled
  farts, slippery water, strong bounces).

### Levels

- 11 levels: Lazy River, Pebble Run, Bramble Bends, Thorn Lagoon, The Narrows, Gassy
  Gauntlet, Pinball Pond, Beaver Dams, Boulder Maze, Fork in the River and The Long Toot.
- River currents on six of them, shown as streaks drifting with the water; weaker on Easy,
  stronger on Chaos.
- `npm run check:levels` checks that every level has a free path and that an autopilot can
  finish it on every difficulty.

### Characters

- 11 characters: Bilu, Cotoco, Emily, Nora, Bruno and Jojo (cats); Foguete, Biscuit,
  Patches, Mocha and Bandit (dogs).
- Bruno, who gets around in a wheelchair, has a special power: while he farts, poops drop
  out now and then and give the tube an extra push.

### Multiplayer

- Rooms with 4-letter codes and invite links; the host picks the level and the difficulty.
- Authoritative server (Colyseus) running the physics at 60 Hz; clients interpolate.
- If someone leaves mid-race, their seats go to a neighbor and the race goes on.
- Voice chat between players (WebRTC), with an open mic and `V` to mute.

### Everywhere else

- Solo offline mode with a level picker.
- Touch controls for phones and tablets.
- Synthesized sound effects (no audio files), with a different fart voice for each animal.
- Race HUD in the style of the menu.
- Free deployment on Render with a Blueprint ([docs/DEPLOY.md](docs/DEPLOY.md)).

[1.0.0]: https://github.com/gtomanini/Toot-Tube/releases/tag/v1.0.0
