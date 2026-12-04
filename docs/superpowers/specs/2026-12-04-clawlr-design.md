# Clawlr: design

2026-12-04. Items marked **(my call)** were not decided by you. Change any of them.

## What and why

A relaxed, non-competitive 2D browser game that is fun alone, on a computer or a phone.
You draw a creature, an AI teaches it to crawl and walk, and you play with it in worlds.

**Success:** a preset creature visibly learns; the first world can be completed; it plays well
with a mouse and with a finger.

**Not goals:** multiplayer, accounts, a server, timers, fail screens, scores against other people,
app-store packaging **(my call)**.

**Failure even if it "works":** creatures that gain distance by vibrating or flinging themselves;
a game that stutters while training; controls that only really work with a mouse.

## Constraints

- HTML, CSS, JavaScript ES modules, canvas. No frameworks, no libraries.
- Physics and neural nets written from scratch.
- Training runs in a Web Worker.
- Progress is saved in the browser: settings and unlocks in `localStorage`, creatures, brains
  and replays in IndexedDB, which has far more room **(my call)**. Brains are packed as binary
  numbers in text form, roughly 10 KB each. A failed save is reported and the game keeps running.
- Needs a web server (GitHub Pages or a local one); opening `index.html` from disk does not work.

## Publishing (added after approval, at your request)

The finished game goes on GitHub Pages: a **public** repository `clawlr`, played at
`https://itzalexzprime.github.io/clawlr/`. This is also the easy way to play on a phone.
Anyone with the link can play, and the code and these documents are visible. Commits use
GitHub's private `noreply` email **(my call)**. All paths in the game are relative so it works
under `/clawlr/`. It is published once, after the final checks pass **(my call)**.

## Approaches considered (physics)

| | Trade-off |
|---|---|
| **A. Points and rods (chosen)** | Stable, fast, simple. Bones give slightly on hard landings; bones pass through each other and only joints collide. |
| B. Solid bodies with motors | More realistic, several times more code and tuning, slower training. |
| C. Springs everywhere | Easiest, but can explode and is easy to exploit by vibrating. |

## Look

Notebook (variant 1 in `design/`): squared pale-green paper, ballpoint-blue ink, red-pencil
muscles, wobbly redrawn lines, highlighter yellow for the main action, index-tab menu.
Colours: paper `#eef4e6`, ink `#1f2a4a`, ballpoint `#1f3a93`, red `#d6402b`, highlight `#ffe27a`.
Font: Shantell Sans from Google Fonts with a system handwriting fallback, so the game still works
offline **(my call)**. The `design/` folder stays as reference and is not part of the game.

## Mobile support

- Layout works in portrait and landscape from 360 px wide. On narrow screens the world is on top,
  tools sit in a bar at the bottom within thumb reach, and details are in a slide-up sheet.
- Touch targets at least 44 px. Nothing depends on hover or a keyboard.
- One input path (Pointer Events) for mouse, finger and pen. Pinch to zoom, drag to pan.
- The editor uses a larger snap radius for fingers, so joints are easy to hit.
- Smaller default training population on phones; canvas resolution capped at 2x.
- Respects notches (safe areas) and the browser's changing toolbar height.
- Sound starts on the first tap. Training progress is saved every generation, because phones
  suspend background tabs.
- Playing on a phone: run the server on the PC so the local network can reach it and open the
  PC's address on the phone (same Wi-Fi, trusted network only). The README gives the command
  (`python -m http.server 8000 --bind 0.0.0.0`) and warns that it shares the whole game folder
  with that network.
  Such a page is not "secure" to the browser, so copy/paste of creature codes needs a fallback
  that does not use the clipboard API.
- Verified by me with phone-sized emulation. **A real phone is yours to try.**

## Parts of the game

### Creature
Joints (points), bones (fixed length), muscles (length can change), claws (joints with extra grip).
Name (20 characters max), body colour. A face is drawn on the front-most joint; it has no physics.
All creatures walk to the right.

Every creature you build is kept in **My creatures** (up to 30) **(my call)**. Renaming or
recolouring keeps the brain.

**Editor:** tools Joint, Bone, Muscle, Claw, Move, Delete, plus Undo. Bone and Muscle: pick two
joints. Tapping an existing link with Muscle switches it between bone and muscle. A warning
appears if the creature is in separate pieces or a muscle cannot move because bones lock it.
Three presets: **Biscuit** (four legs), **Inchworm**, **Hopper**. Presets start untrained **(my call)**.

### Physics
- Fixed time step (1/120 s), position-based points and distance constraints, no randomness inside.
- Ground and obstacles are line segments. Joints are circles that collide with them.
- Friction depends on surface and joint: claws grip more, ice grips little.
- Muscles have limited strength and a limited speed of length change.
- Constraints move both ends according to mass, so muscles alone cannot move a creature's
  centre through space. Only gravity, contact, wind and dragging can.

### Anti-cheating rules
- Top speed per joint and per muscle; brain outputs are smoothed so they cannot flicker.
- Score is forward movement of the centre of mass, counted after a short settling period.
- Movement during one airborne stretch stops counting after 0.5 s, so hops count and launches
  do not.
- Tests: random brains, rapid-flicker brains and a zero-gravity run must gain about nothing.

### Brain and training
- One small network per creature design: inputs are each joint's position and velocity relative
  to the creature, ground contact, and a timing signal (sine and cosine); one hidden layer;
  one output per muscle.
- Evolution: keep the best few, pick parents by small tournaments, copy with random changes.
- Default population 60 on desktop, 30 on phone; each trial 20 simulated seconds **(my call; 12 s taught fragile gaits that fell over later)**.
- Training track: flat with small bumps.
- The Web Worker evaluates generations and sends back the best brain and statistics.
- Editing a creature's body resets its brain, and the game asks first.

### Watch mode
Follow the leader, 1x / 4x / 16x, pause, generation counter, best and typical distance graph,
replay of each saved generation's best (re-simulated from its brain). Faded rivals behind the
leader. Up to 40 replays per creature are kept, thinning the older ones **(my call)**.

How speed works **(my call)**: the worker computes a generation without drawing it and sends
back its brains. The screen then re-runs the best few at the chosen speed, so 1x, 4x and 16x
control what you watch. A separate **Train fast** switch lets the worker run ahead while the
screen keeps showing the latest best.

### Adventure
- Your trained creature walks by itself. You press Go or Stop. No steering.
- Flags are checkpoints. Reaching a new flag unlocks something. Falling or getting stuck quietly
  returns you to the last flag.
- **Train here:** continue training your creature on the current stretch, so it can learn to
  cope with that terrain **(my call, and the main way past harder obstacles)**.
- Four worlds **(my call)**: Meadow (gentle hills), Gully (small gaps), Brickyard (low walls),
  Rink (ice). Later worlds open when the one before is finished.
- Meadow must be completable by a preset trained only on the training track.
- Flag progress belongs to the world, not the creature, so you can go and build longer legs and
  carry on from the last flag **(my call)**.
- **Train here** keeps the previous brain so you can switch back **(my call)**.
- Only creatures you built within your unlocked limits can go on adventures; imported ones are
  for the zoo and sandbox **(my call)**.
- The other three worlds are each checked for completability too; if one cannot be proven by
  automated test, I will say so.
- Start limits **(my call)**: 11 joints, 12 bones, 10 muscles, 2 claws, 3 colours. All presets fit.
  Unlocks rise to 20 joints, 30 bones, 20 muscles, 8 claws, 8 colours, and two special parts:
  **Balloon** (a joint that floats a little) and **Weight** (a heavy joint) **(my call)**.

### Sandbox
Place ramps, balls, trampolines and wind; gravity slider; drag creatures by any joint; erase
and clear. Up to 6 creatures at once **(my call)**. No unlocks needed.

### Zoo
Save trained creatures (up to 12, **my call**) and watch them wander. At a fence a creature is
mirrored and walks back. Creatures pass through each other **(my call)**.

### Surprises
About 12 silly achievements; commentary written from templates triggered by what the creature
actually does; **Hall of Flops** keeps up to 12 memorable fails and replays them.

### Sharing
A creature code is a text string holding body, colour, name and best brain. Imported codes are
treated as untrusted: size, counts, types and ranges are checked, and names are shown as plain
text. Imported creatures may use parts you have not unlocked. A code is about 10 to 15 KB of text. Because browsers differ very
slightly in maths, a shared creature may not walk identically on another device.

### Sound
Made with WebAudio, no audio files: footsteps, flag, unlock, achievement, flop. Mute button.
Background music (added after release): "Rainy afternoon", soft chords, a gentle beat and rain
hiss, with its own on/off switch.

## Code layout

```
index.html, css/, js/main.js
js/physics/   joints, bones, muscles, collisions      (no browser APIs)
js/ai/        neural net, evolution, training worker  (core has no browser APIs)
js/editor/    creature builder
js/game/      worlds, adventure, sandbox toys, zoo, achievements, commentary
js/ui/        menus, graphs, camera, notebook drawing
js/audio/     sound effects
js/storage/   saves, creature codes
data/         worlds, presets
tests/        run with Node's built-in test runner, no packages
README.md, package.json (only to mark modules and run tests)
```

- Physics and AI core run in the browser, the worker and Node unchanged.
- Files stay small (under 400 lines).
- Menus and saved data are never mutated in place. The simulation's inner loop updates typed
  arrays in place for speed; this is a deliberate exception to your immutability rule.
- A full browser save is handled without crashing: the game says so and keeps running.

## How we build

Stages in your order: physics, editor, training, first world (then the other three), sandbox,
zoo, polish (surprises, sharing, sound, mobile pass). Mobile layout and touch are built in from
the first screen. Each stage: tests first, then code, then a check in the browser at desktop and
phone size, then a short report with my advice before the next one.

**Final proof:** automated tests show a preset's best distance rising over generations and that
preset completing Meadow **with training on the flat track only, never "Train here"**, and show
that the same brain gives the same result twice.

## Left to the builder

Tuning numbers (masses, strengths, friction, mutation rate, network size), exact world shapes,
achievement and commentary text, sound design.
