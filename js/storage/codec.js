// Packing brains into text, and reading creature codes from strangers.
import { brainShape } from '../ai/brain.js';
import { genomeSize } from '../ai/net.js';

export const PREFIX = 'CLW1.';
export const LIMITS = { code: 100000, joints: 20, bones: 30, muscles: 20, claws: 8, name: 20, reach: 10, colors: 8 };
const JOINT_TYPES = ['joint', 'claw', 'balloon', 'weight'];

const toBase64 = (bytes) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
const fromBase64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

export function packFloats(values) {
  const floats = Float32Array.from(values);
  return toBase64(new Uint8Array(floats.buffer));
}

export function unpackFloats(text) {
  const bytes = fromBase64(text);
  if (bytes.length % 4) throw new Error('Brain data is cut off.');
  return new Float32Array(bytes.buffer);
}

export const newId = () => `c-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;

// Control characters and the invisible marks that reorder text.
const HIDDEN = /[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

export function cleanName(name) {
  const text = String(name).replace(HIDDEN, '').trim();
  return [...text].slice(0, LIMITS.name).join('') || 'Nameless';
}

// Errors written for the player. Anything else is reported in general words.
class CodeError extends Error {}
const fail = (message) => { throw new CodeError(message); };
const near = (v) => (Number.isFinite(v) && Math.abs(v) <= LIMITS.reach ? v : fail('A joint is in an impossible place.'));

function readJoints(list) {
  if (!Array.isArray(list) || !list.length || list.length > LIMITS.joints) fail('Wrong number of joints.');
  const joints = list.map((item) => {
    const [x, y, type] = Array.isArray(item) ? item : fail('A joint is damaged.');
    if (!JOINT_TYPES.includes(type)) fail('Unknown kind of joint.');
    return { x: near(x), y: near(y), type };
  });
  if (joints.filter((j) => j.type === 'claw').length > LIMITS.claws) fail('Too many claws.');
  return joints;
}

function readLinks(list, jointCount) {
  if (!Array.isArray(list) || list.length > LIMITS.bones + LIMITS.muscles) fail('Wrong number of parts.');
  const valid = (i) => Number.isInteger(i) && i >= 0 && i < jointCount;
  const links = list.map((item) => {
    const [a, b, kind] = Array.isArray(item) ? item : fail('A part is damaged.');
    if (!valid(a) || !valid(b) || a === b) fail('A part is attached to nothing.');
    if (kind !== 'bone' && kind !== 'muscle') fail('Unknown kind of part.');
    return { a, b, kind };
  });
  const count = (kind) => links.filter((l) => l.kind === kind).length;
  if (count('bone') > LIMITS.bones || count('muscle') > LIMITS.muscles) fail('Too many bones or muscles.');
  return links;
}

function readBrain(text, design) {
  if (!text) return null;
  if (typeof text !== 'string') fail('Brain data is damaged.');
  let genome;
  try {
    genome = unpackFloats(text);
  } catch {
    fail('Brain data is damaged.');
  }
  if (genome.length !== genomeSize(brainShape(design))) fail('The brain does not fit this body.');
  if (!genome.every((w) => Number.isFinite(w) && Math.abs(w) < 1000)) fail('Brain data is damaged.');
  return genome;
}

export function encodeCreature(design, genome) {
  const raw = {
    n: design.name,
    c: design.color,
    j: design.joints.map((j) => [j.x, j.y, j.type]),
    l: design.links.map((l) => [l.a, l.b, l.kind]),
    w: genome ? packFloats(genome) : '',
  };
  return PREFIX + toBase64(new TextEncoder().encode(JSON.stringify(raw)));
}

function parse(code) {
  if (!code.startsWith(PREFIX)) fail('That is not a Clawlr creature code.');
  try {
    return JSON.parse(new TextDecoder().decode(fromBase64(code.slice(PREFIX.length))));
  } catch {
    return fail('The code is incomplete or damaged.');
  }
}

// Codes come from other people, so every field is checked.
export function decodeCreature(text) {
  try {
    const code = String(text).replace(/\s+/g, '');
    if (code.length > LIMITS.code) fail('That code is far too long.');
    const raw = parse(code);
    if (!raw || typeof raw.n !== 'string') fail('The code has no creature in it.');
    const joints = readJoints(raw.j);
    const color = Number.isInteger(raw.c) && raw.c >= 0 && raw.c < LIMITS.colors ? raw.c : 0;
    const design = { id: newId(), name: cleanName(raw.n), color, joints, links: readLinks(raw.l, joints.length) };
    return { ok: true, design, genome: readBrain(raw.w, design) };
  } catch (error) {
    return { ok: false, error: error instanceof CodeError ? error.message : 'The code could not be read.' };
  }
}
