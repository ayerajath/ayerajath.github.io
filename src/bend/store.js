// The visitor's current bend, with undo. Kept in this browser only.
import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { clean, decode, DEFAULT, diff, encode, isBent } from './recipe.js';

const KEY = 'bend';
const LINK = /^#bend=([\w-]+)$/;
const MAX_UNDO = 50;

const BEAT = /^#beat=(\d{1,4})$/;

// `mine` holds the visitor's own recipe and undo steps while a game borrows the
// page; `beat` is the time in a challenge link, in seconds.
const NORMAL = { recipe: DEFAULT, past: [], apart: false, playing: false, mine: null, beat: 0 };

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
    const beat = Number(window.location.hash.match(BEAT)?.[1] || 0);
    state = theirs ? { ...NORMAL, recipe: theirs, past: [mine] } : { ...NORMAL, recipe: mine, beat };
  }
  return state;
};

const notify = () => listeners.forEach((l) => l());

// Blocks glide to their new places where the browser can do it.
const morph = () => {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || calm || document.hidden) {
    notify();
    return;
  }
  const root = document.documentElement;
  root.setAttribute('data-morph', '');
  const change = document.startViewTransition(() => flushSync(notify));
  change.ready.catch(() => {}); // Skipped by a newer change: nothing to do.
  change.finished.finally(() => root.removeAttribute('data-morph'));
};

const set = (patch, { save = true, smooth = false } = {}) => {
  state = { ...get(), ...patch };
  if (patch.recipe && save && !state.mine) {
    dropLink();
    try {
      if (isBent(state.recipe)) localStorage.setItem(KEY, JSON.stringify(diff(state.recipe)));
      else localStorage.removeItem(KEY);
    } catch {
      // Storage blocked: the bend still works until the page is closed.
    }
  }
  if (smooth) morph();
  else notify();
};

// `key` names a control: quick repeats from the same one (dragging a slider)
// count as a single undo step.
export const bend = (patch, key = null, smooth = !key) => {
  const { recipe, past } = get();
  const next = clean({ ...recipe, ...patch });
  if (encode(next) === encode(recipe)) return;
  const now = Date.now();
  const same = key && key === lastEdit.key && now - lastEdit.at < 800;
  lastEdit = { key, at: now };
  set({ recipe: next, past: same ? past : [...past, recipe].slice(-MAX_UNDO) }, { smooth: smooth && !get().playing });
};

export const undo = () => {
  const { past } = get();
  if (!past.length) return;
  lastEdit = { key: null, at: 0 };
  set({ recipe: past[past.length - 1], past: past.slice(0, -1) }, { smooth: true });
};

export const reset = () => bend(DEFAULT);
export const setApart = (apart) => get().apart !== apart && set({ apart });

// A game borrows the page: whatever it changes is put back afterwards.
export const startGame = () => {
  const { recipe, past, mine } = get();
  set({ playing: true, apart: false, mine: mine || { recipe, past } });
};
export const startRound = (round) => {
  const { mine } = get();
  if (mine) set({ recipe: clean({ ...mine.recipe, ...round }) });
};
export const stopGame = () => {
  const { mine } = get();
  if (mine) set({ ...mine, mine: null, playing: false }, { save: false });
};

export const openLink = () => {
  const recipe = linked();
  if (recipe) set({ recipe, past: [...get().past, get().recipe].slice(-MAX_UNDO) }, { save: false });
};

export const challengeLink = (seconds) => `${window.location.origin}/#beat=${seconds}`;

export const shareLink = () => `${window.location.origin}/#bend=${encode(get().recipe)}`;

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

// The prerendered page is always the normal site; the bend lands right after.
export const useBend = () => useSyncExternalStore(subscribe, get, () => NORMAL);
