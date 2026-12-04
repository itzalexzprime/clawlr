// Markup for the three mockup screens. All numbers are sample data.

export const VARIANTS = [
  { id: 'notebook', name: '1 Notebook', note: 'Your creature is a ballpoint doodle on squared paper that wobbles as if redrawn.' },
  { id: 'clay', name: '2 Clay', note: 'A claymation play set: chunky parts, big buttons that squish.' },
  { id: 'tank', name: '3 Terrarium', note: 'A pet tank at dusk. Calm, the creature is the only bright thing.' },
  { id: 'blueprint', name: '4 Blueprint', note: 'An inventor\'s drafting table: linkages, springs and measurements.' },
  { id: 'riso', name: '5 Print shop', note: 'A two-ink screen-printed comic. Loudest, funniest, best for the flops.' },
];

export const SCREENS = [
  { id: 'home', name: 'Home' },
  { id: 'editor', name: 'Editor' },
  { id: 'train', name: 'Training' },
];

const stage = (screen, label) =>
  `<section class="stage"><canvas data-scene="${screen}" role="img" aria-label="${label}"></canvas></section>`;

const brand = (sub) => `<div class="brand"><h1>Clawlr</h1><p>${sub}</p></div>`;

const home = () => `
  ${brand('Draw a creature. Teach it to walk. See what goes wrong.')}
  <nav class="nav" aria-label="Game">
    <button class="primary">Draw a creature</button>
    <button>Train</button>
    <button>Adventure</button>
    <button>Sandbox</button>
    <button>Zoo</button>
    <button>Hall of Flops</button>
  </nav>
  ${stage('home', 'Biscuit, a four-legged creature, walking over low hills')}
  <aside class="panel">
    <h2>Biscuit</h2>
    <p>Generation 14. Walks 6.2 m, mostly forwards.</p>
    <p class="quip">Latest flop: Biscuit invented the face-first slide.</p>
    <button>Keep training Biscuit</button>
  </aside>`;

const editor = () => `
  ${brand('Editor')}
  <nav class="nav tools" aria-label="Building tools">
    <button class="primary" aria-pressed="true">Joint</button>
    <button>Bone</button>
    <button>Muscle</button>
    <button>Claw</button>
    <button>Delete</button>
    <button>Undo</button>
  </nav>
  ${stage('editor', 'Creature being built on a grid')}
  <aside class="panel">
    <label>Name <input value="Biscuit"></label>
    <div class="swatches" role="group" aria-label="Body colour">
      <button aria-label="Tomato" style="--c:#ef5b45"></button>
      <button aria-label="Mango" style="--c:#f5a623"></button>
      <button aria-label="Leaf" style="--c:#4caf6a"></button>
      <button aria-label="Sky" style="--c:#3d8bfd"></button>
      <button aria-label="Grape" style="--c:#8e5bd9"></button>
    </div>
    <p>Bones 9 of 12<br>Muscles 8 of 10<br>Claws 2 of 2</p>
    <h2>Start from</h2>
    <div class="row"><button>Biscuit</button><button>Inchworm</button><button>Hopper</button></div>
    <button class="primary">Teach it to walk</button>
  </aside>`;

const train = () => `
  ${brand('Training')}
  <nav class="nav speed" aria-label="Training controls">
    <button>Pause</button>
    <button aria-pressed="true" class="primary">1x</button>
    <button>4x</button>
    <button>16x</button>
    <button>Follow leader</button>
    <button>Replay best</button>
  </nav>
  ${stage('train', 'Training run: the leading creature ahead of faded rivals')}
  <aside class="panel">
    <h2>Generation 14</h2>
    <p>Best 6.2 m<br>Typical 2.9 m</p>
    <canvas data-graph role="img" aria-label="Best distance rising from 0.3 to 6.2 metres over 14 generations"></canvas>
    <p class="quip">"Leg three has joined the team. Nobody told leg three which way."</p>
  </aside>`;

export const MARKUP = { home, editor, train };
