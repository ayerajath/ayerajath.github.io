// The visitor's current bend, with undo. Kept in this browser only.
import { useSyncExternalStore } from 'react';
import { clean, decode, DEFAULT, diff, encode, isBent } from './recipe.js';

const KEY = 'bend';
const LINK = /^#bend=([\w-]+)$/;
const MAX_UNDO = 50;

const NORMAL = { recipe: DEFAULT, past: [], apart: false, playing: false };

let state = null;
let lastEdit = { key: null, at: 0 };
const listeners = new Set();

const saved = () => {
  try {
    return clean(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return DEFAULT;
  }
};

// A bend in the address bar, if any. It stays there until the first edit, so a
// reload shows it again and the visitor's own saved bend is left alone.
const linked = () => decode(window.location.hash.match(LINK)?.[1] || '');

const dropLink = () => {
  if (!LINK.test(window.location.hash)) return;
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
};

const get = () => {
  if (!state) {
    const mine = saved();
    const theirs = linked();
    // Undo after opening someone's link goes back to your own version.
    state = theirs ? { ...NORMAL, recipe: theirs, past: [mine] } : { ...NORMAL, recipe: mine };
  }
  return state;
};

const set = (patch, save = true) => {
  state = { ...get(), ...patch };
  if (patch.recipe && save) {
    dropLink();
    try {
      if (isBent(state.recipe)) localStorage.setItem(KEY, JSON.stringify(diff(state.recipe)));
      else localStorage.removeItem(KEY);
    } catch {
      // Storage blocked: the bend still works until the page is closed.
    }
  }
  listeners.forEach((l) => l());
};

// `key` names a control: quick repeats from the same one (dragging a slider)
// count as a single undo step.
export const bend = (patch, key = null) => {
  const { recipe, past } = get();
  const next = clean({ ...recipe, ...patch });
  if (encode(next) === encode(recipe)) return;
  const now = Date.now();
  const same = key && key === lastEdit.key && now - lastEdit.at < 800;
  lastEdit = { key, at: now };
  set({ recipe: next, past: same ? past : [...past, recipe].slice(-MAX_UNDO) });
};

export const undo = () => {
  const { past } = get();
  if (!past.length) return;
  lastEdit = { key: null, at: 0 };
  set({ recipe: past[past.length - 1], past: past.slice(0, -1) });
};

export const reset = () => bend(DEFAULT);
export const setApart = (apart) => set({ apart, playing: false });
export const setPlaying = (playing) => set({ playing, apart: false });

export const openLink = () => {
  const recipe = linked();
  if (recipe) set({ recipe, past: [...get().past, get().recipe].slice(-MAX_UNDO) }, false);
};

export const shareLink = () => `${window.location.origin}/#bend=${encode(get().recipe)}`;

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

// The prerendered page is always the normal site; the bend lands right after.
export const useBend = () => useSyncExternalStore(subscribe, get, () => NORMAL);
