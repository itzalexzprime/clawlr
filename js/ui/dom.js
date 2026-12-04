// Small helpers for building the screens. Text is always set as text, never HTML.

export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

export const button = (label, onClick, props = {}) => el('button', { type: 'button', text: label, onClick, ...props });

// Marks exactly one button of a group as pressed.
export function press(buttons, active) {
  buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === active)));
}

// The layout every screen shares: title, tools, world, details.
export function frame(host, { title, intro, onHome, tools = [], panel = [], label }) {
  const canvas = el('canvas', { role: 'img', 'aria-label': label });
  const hint = el('span');
  let sheetLabel = 'Details';
  const setSheet = (open) => {
    root.classList.toggle('sheet-open', open);
    sheet.textContent = open ? 'Close' : sheetLabel;
  };
  const sheet = button(sheetLabel, () => setSheet(!root.classList.contains('sheet-open')), { class: 'sheet-toggle' });
  const brand = el('header', { class: 'brand' },
    el('h1', { text: 'Clawlr' }),
    el('h2', { text: title }),
    intro ? el('p', { text: intro }) : null,
    onHome ? button('Home', onHome, { class: 'home' }) : null,
    sheet);
  const nav = el('nav', { class: 'nav', 'aria-label': 'Tools' }, tools);
  const side = el('aside', { class: 'panel' }, panel);
  const root = el('main', { class: 'frame' }, brand, nav,
    el('section', { class: 'stage' }, canvas, el('div', { class: 'hint', 'aria-live': 'polite' }, hint)), side);
  host.replaceChildren(root);
  return {
    root,
    canvas,
    nav,
    panel: side,
    setSheet,
    nameSheet: (label) => { sheetLabel = label; sheet.textContent = label; },
    say: (text) => { hint.textContent = text; },
  };
}

let toastTimer;
export function toast(message) {
  document.querySelector('.toast')?.remove();
  const node = el('div', { class: 'toast', role: 'status', text: message });
  document.body.append(node);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.remove(), 4000);
}

// A yes/no question. Resolves false if dismissed.
export function ask(message, yes = 'Yes', no = 'Cancel') {
  return new Promise((resolve) => {
    const done = (answer) => {
      dialog.close();
      dialog.remove();
      resolve(answer);
    };
    const dialog = el('dialog', { onCancel: () => done(false) },
      el('p', { text: message }),
      el('div', { class: 'row' }, button(yes, () => done(true), { class: 'primary' }), button(no, () => done(false))));
    document.body.append(dialog);
    dialog.showModal();
  });
}
