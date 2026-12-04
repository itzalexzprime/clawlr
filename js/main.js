// Entry point: wires storage, sound and screens together.
import { createApp } from './ui/app.js';
import { createStore, memoryBackend } from './storage/store.js';
import { browserBackend } from './storage/db.js';
import { createSfx } from './audio/sfx.js';
import { createMusic } from './audio/music.js';
import { home } from './ui/screens/home.js';
import { editor } from './editor/editorScreen.js';
import { train } from './ui/screens/train.js';
import { adventure } from './ui/screens/adventure.js';
import { sandbox } from './ui/screens/sandbox.js';
import { zoo } from './ui/screens/zoo.js';
import { flops } from './ui/screens/flops.js';

const backend = window.indexedDB ? browserBackend() : { ...memoryBackend(), persistent: false };
const store = createStore(backend);
const settings = store.loadSettings();
const sfx = createSfx({ muted: Boolean(settings.muted) });
const music = createMusic({ getContext: () => sfx.context, on: settings.music !== false });
setInterval(music.tick, 100);
document.addEventListener('visibilitychange', music.tick);

createApp(document.getElementById('app'), {
  store,
  sfx,
  music,
  screens: { home, editor, train, adventure, sandbox, zoo, flops },
}).start();
