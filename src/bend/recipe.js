// A "bend" is a small recipe that reshapes the site: theme, layout, block order,
// effects and game rules. Recipes come from strangers (share links, and maybe an
// AI later), so everything goes through `clean`, which only lets through known
// words and numbers in range. No text or code from a recipe ever reaches the page.
export const OPTIONS = {
  theme: ['auto', 'day', 'night', 'terminal', 'desktop', 'newspaper', 'blueprint', 'arcade'],
  font: ['auto', 'sans', 'mono', 'serif', 'comic'],
  layout: ['column', 'grid', 'zigzag'],
  motion: ['still', 'float', 'wobble'],
  background: ['plain', 'grid', 'films'],
  films: ['boost', 'chase', 'off'],
};

export const RANGES = {
  size: [0.8, 1.3],
  gravity: [0.2, 2],
  speed: [0.5, 2],
  jump: [0.7, 2],
  player: [0.6, 2.5],
};

// Blocks visitors can add to the page (see Extras.jsx).
export const EXTRAS = ['films', 'duel', 'doodle'];

// Every block on either homepage (classic and worklog), plus the extras.
export const BLOCKS = ['today', 'now', 'systems', 'log', 'writing', 'elsewhere', ...EXTRAS];

// The doodle is a grid of on/off cells, packed four to a hex digit.
export const DOODLE = { cols: 24, rows: 8 };
const DRAWING = /* @__PURE__ */ new RegExp(`^[0-9a-f]{${(DOODLE.cols * DOODLE.rows) / 4}}$`);
export const EMPTY = /* @__PURE__ */ '0'.repeat((DOODLE.cols * DOODLE.rows) / 4);

export const cells = (doodle) =>
  [...(doodle || EMPTY)].flatMap((d) => [8, 4, 2, 1].map((bit) => (parseInt(d, 16) & bit) > 0));
export const pack = (on) => {
  let out = '';
  for (let i = 0; i < on.length; i += 4) {
    out += (on[i] * 8 + on[i + 1] * 4 + on[i + 2] * 2 + on[i + 3] * 1).toString(16);
  }
  return out;
};

export const DEFAULT = Object.freeze({
  theme: 'auto',
  accent: null, // hue 0-359, or null for the theme's own
  font: 'auto',
  layout: 'column',
  motion: 'still',
  background: 'plain',
  size: 1,
  order: Object.freeze([]), // blocks not listed keep their usual place, after these
  hidden: Object.freeze([]),
  added: Object.freeze([]), // extra blocks on the page
  doodle: '', // the drawing, as hex digits
  gravity: 1,
  speed: 1,
  jump: 1,
  player: 1,
  films: 'boost',
});

const isNum = (n) => typeof n === 'number' && Number.isFinite(n);
const blocks = (list) => (Array.isArray(list) ? [...new Set(list)].filter((b) => BLOCKS.includes(b)) : []);

export const clean = (raw) => {
  const from = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = { ...DEFAULT, order: blocks(from.order), hidden: blocks(from.hidden) };
  out.added = blocks(from.added).filter((b) => EXTRAS.includes(b));
  if (typeof from.doodle === 'string' && DRAWING.test(from.doodle) && from.doodle !== EMPTY) out.doodle = from.doodle;
  for (const [key, allowed] of Object.entries(OPTIONS)) {
    if (allowed.includes(from[key])) out[key] = from[key];
  }
  for (const [key, [min, max]] of Object.entries(RANGES)) {
    if (isNum(from[key])) out[key] = Math.round(Math.min(max, Math.max(min, from[key])) * 100) / 100;
  }
  if (isNum(from.accent)) out.accent = ((Math.round(from.accent) % 360) + 360) % 360;
  return out;
};

// Only what differs from the normal site: short links, readable recipes.
export const diff = (recipe) =>
  Object.fromEntries(
    Object.entries(clean(recipe)).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(DEFAULT[k]))
  );

// Put an extra at the top of the page, or take it off again.
export const add = (recipe, id) => ({
  added: [...new Set([...recipe.added, id])],
  hidden: recipe.hidden.filter((b) => b !== id),
  order: [id, ...recipe.order.filter((b) => b !== id)],
});
export const remove = (recipe, id) =>
  EXTRAS.includes(id) ? { added: recipe.added.filter((b) => b !== id) } : { hidden: [...recipe.hidden, id] };

export const isBent = (recipe) => Object.keys(diff(recipe)).length > 0;

export const encode = (recipe) =>
  btoa(JSON.stringify(diff(recipe))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// null when the text is not a recipe at all.
export const decode = (text) => {
  try {
    if (text.length > 2000) return null;
    const raw = JSON.parse(atob(text.replace(/-/g, '+').replace(/_/g, '/')));
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? clean(raw) : null;
  } catch {
    return null;
  }
};

export const PRESETS = [
  { name: 'Terminal', bend: { theme: 'terminal' } },
  { name: '90s desktop', bend: { theme: 'desktop' } },
  { name: 'Newspaper', bend: { theme: 'newspaper', layout: 'grid' } },
  { name: 'Blueprint', bend: { theme: 'blueprint', background: 'grid', layout: 'zigzag' } },
  { name: 'Arcade', bend: { theme: 'arcade', motion: 'float' } },
  { name: 'Film night', bend: { theme: 'night', background: 'films', accent: 45 } },
  { name: 'In a hurry', bend: { order: ['systems', 'today', 'elsewhere', 'writing'], hidden: ['log', 'now'] } },
];

const pick = (list) => list[Math.floor(Math.random() * list.length)];

export const surprise = () =>
  clean({
    theme: pick(OPTIONS.theme.slice(1)),
    accent: Math.random() < 0.5 ? Math.random() * 360 : null,
    font: pick(OPTIONS.font),
    layout: pick(OPTIONS.layout),
    motion: pick(OPTIONS.motion),
    background: pick(OPTIONS.background),
    added: [pick(EXTRAS)],
    order: [...BLOCKS].sort(() => Math.random() - 0.5),
    gravity: 0.3 + Math.random() * 1.2,
    films: pick(['boost', 'chase']),
  });
