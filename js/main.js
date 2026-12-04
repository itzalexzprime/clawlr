// Entry point: wires storage, sound and screens together.
import { createApp } from './ui/app.js';
import { createStore, memoryBackend } from './storage/store.js';
import { browserBackend } from './storage/db.js';
import { createSfx } from './audio/sfx.js';
import { home } from './ui/screens/home.js';
import { editor } from './editor/editorScreen.js';
import { train } from './ui/screens/train.js';
import { adventure } from './ui/screens/adventure.js';
import { sandbox } from './ui/screens/sandbox.js';
import { zoo } from './ui/screens/zoo.js';
import { flops } from './ui/screens/flops.js';

const backend = window.indexedDB ? browserBackend() : { ...memoryBackend(), persistent: false };
const store = createStore(backend);
const sfx = createSfx({ muted: Boolean(store.loadSettings().muted) });

createApp(document.getElementById('app'), {
  store,
  sfx,
  screens: { home, editor, train, adventure, sandbox, zoo, flops },
}).start();
