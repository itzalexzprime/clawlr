# Clawlr

Draw a creature. Teach it to walk. See what goes wrong.

A relaxed 2D browser game: you build a creature from joints, bones and muscles, a small neural
network learns to move it by trial and error, and you play with it in worlds, a sandbox and a zoo.
Plain HTML, CSS and JavaScript. The physics and the neural networks are written from scratch.

**Play online:** https://itzalexzprime.github.io/clawlr/

## Run it yourself

The game needs a web server. Opening `index.html` straight from disk does not work, because
browsers block JavaScript modules and Web Workers there.

With Python:

```
python -m http.server 8000
```

Then open http://localhost:8000. (`npx serve` works too.)

### On a phone, from your computer

```
python -m http.server 8000 --bind 0.0.0.0
```

Open `http://<your computer's IP address>:8000` on the phone, on the same Wi-Fi.
**This shares the whole game folder with everyone on that network**, so only do it on a network
you trust, and stop the server afterwards. The online version needs none of this.

## How to play

1. **Draw a creature**, or start from Biscuit, Inchworm or Hopper. Bones keep their length,
   muscles change theirs, claws grip.
2. **Teach it to walk.** Each generation, the best brains are copied with small random changes.
   *Train fast* lets learning run ahead of what you are watching.
3. **Adventure.** Press Go. Reaching new flags unlocks parts and colours. If your creature gets
   stuck, use *Train here*, or build it a better body and come back.
4. **Sandbox**, **Zoo** and the **Hall of Flops** are there for fun.

Share a creature from the Zoo: *Share* gives a text code, and a friend pastes it into theirs.

Music and sound effects start with your first tap, and each has its own switch on the home page.

Progress is saved in your browser. Clearing site data erases it.

## Good to know

- The Rink is much harder than the other worlds and takes several rounds of *Train here*.
- Bones pass through each other, and only joints touch the ground and obstacles.
- A shared creature may walk slightly differently on another browser.

## Development

No packages to install. Tests use Node's built-in runner (Node 22 or newer):

```
npm test
```

The learning tests take a few minutes. They prove that every preset learns and that a Biscuit
trained only on the flat track finishes the first world.

```
node tools/prove-worlds.mjs        # can every world be finished?
node tools/make-demo-brain.mjs     # retrain the walker on the home screen
```

| Folder | Contents |
|---|---|
| `js/physics` | points, bones, muscles, collisions |
| `js/ai` | neural net, evolution, scoring, training worker |
| `js/editor` | creature builder |
| `js/game` | worlds, unlocks, sandbox, zoo, achievements, commentary |
| `js/ui` | screens, camera, notebook drawing |
| `js/audio` | synthesised sound |
| `js/storage` | saves and creature codes |
| `data` | presets, worlds, training track |
| `docs` | design, plan, world checks |
| `design` | the five look mock-ups; not part of the game |
