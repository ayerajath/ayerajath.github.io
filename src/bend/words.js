// Turns a typed phrase into a bend by matching words. This is not AI: it knows a
// fixed vocabulary and says so when nothing matches. A model could replace
// `interpret` later, as long as its answer still goes through `clean`.
import { add, BLOCKS, clean, EXTRAS, remove } from './recipe.js';

const HUES = { red: 25, orange: 50, yellow: 95, gold: 85, green: 145, teal: 185, blue: 250, purple: 300, pink: 350 };
const HOME = BLOCKS.filter((b) => !EXTRAS.includes(b));
const NAMES = { system: 'systems', project: 'systems', projects: 'systems', post: 'writing', posts: 'writing', blog: 'writing', contact: 'elsewhere', links: 'elsewhere', about: 'today' };
const BLOCK = `(${[...HOME, ...Object.keys(NAMES)].sort((a, b) => b.length - a.length).join('|')})`;
const block = (word) => NAMES[word] || word;
const HUE = Object.keys(HUES).join('|');

// Each rule: pattern, the change it makes. Several can match one phrase.
const RULES = [
  [/\b(terminal|hacker|matrix)\b/, () => ({ theme: 'terminal' })],
  [/\b(90s|nineties|windows|desktop|retro)\b/, () => ({ theme: 'desktop' })],
  [/\b(newspaper|paper|magazine)\b/, () => ({ theme: 'newspaper' })],
  [/\bblueprint\b/, () => ({ theme: 'blueprint' })],
  [/\b(arcade|neon|synthwave)\b/, () => ({ theme: 'arcade' })],
  [/\b(dark|night)\b/, () => ({ theme: 'night' })],
  [/\b(light mode|bright|day)\b/, () => ({ theme: 'day' })],
  [/\b(hurry|recruiter|hiring)\b/, () => ({ order: ['systems', 'today', 'elsewhere', 'writing'], hidden: ['log', 'now'] })],

  [new RegExp(`\\b(${HUE})\\b`), (r, m) => ({ accent: HUES[m[1]] })],
  [/\b(mono|monospace)\b/, () => ({ font: 'mono' })],
  [/\bsans\b/, () => ({ font: 'sans' })],
  [/(?<!sans[ -])\bserif\b/, () => ({ font: 'serif' })],
  [/\b(comic|silly font)\b/, () => ({ font: 'comic' })],
  [/\b(grid layout|two columns?|columns|side by side)\b/, () => ({ layout: 'grid' })],
  [/\b(zig ?zag|staircase)\b/, () => ({ layout: 'zigzag' })],
  [/\b(one|single) column\b/, () => ({ layout: 'column' })],
  [/\b(bigger|larger|zoom in)\b(?! (panda|player))/, (r) => ({ size: r.size + 0.15 })],
  [/\b(smaller|zoom out)\b(?! (panda|player))/, (r) => ({ size: r.size - 0.1 })],
  [/\b(float|floating|drift)\b/, () => ({ motion: 'float' })],
  [/\b(wobbly?|wobbling|drunk|jelly|shake)\b/, () => ({ motion: 'wobble' })],
  [/\b(still|calm|stop moving)\b/, () => ({ motion: 'still' })],
  [/\b(film|movie|poster)s? (background|night|wall)\b/, () => ({ background: 'films' })],
  [/\b(graph paper|grid background|grid lines)\b/, () => ({ background: 'grid' })],
  [/\bplain background\b/, () => ({ background: 'plain' })],

  [/\b(low gravity|moon|space)\b/, () => ({ gravity: 0.35 })],
  [/\b(high|heavy|more) gravity\b/, () => ({ gravity: 1.7 })],
  [/\bnormal gravity\b/, () => ({ gravity: 1 })],
  [/\b(faster|fast|speedy)\b/, (r) => ({ speed: r.speed + 0.4 })],
  [/\b(slower|slow|slow motion)\b/, (r) => ({ speed: r.speed - 0.3 })],
  [/\b(jump higher|high(er)? jumps?|bouncy)\b/, (r) => ({ jump: r.jump + 0.4 })],
  [/\b(giant|huge|big(ger)?) (panda|player)\b/, () => ({ player: 2.2 })],
  [/\b(tiny|small(er)?|little) (panda|player)\b/, () => ({ player: 0.6 })],
  [/\b(films?|movies?|posters?)\b.*\bchase|\bchased? (by|me)\b/, () => ({ films: 'chase' })],
  [/\b(no|remove|without) (films|movies|enemies)\b/, () => ({ films: 'off' })],
  [/\b(friendly|helpful|nice) (films|movies)\b/, () => ({ films: 'boost' })],

  // Make something new.
  [/\b(add|give me|make|show|build|put)\b.*\b(shelf|posters|(films?|movies?)(?!.*\b(chase|background|wall|night|duel|game|quiz)))\b/, (r) => add(r, 'films')],
  [/^(?!.*\b(hide|remove|delete)\b).*\b(duel|quiz|versus|which film|guess)\b/, (r) => add(r, 'duel')],
  [/^(?!.*\b(hide|remove|delete)\b).*\b(doodle|draw|drawing|sketch|paint|canvas)\b/, (r) => add(r, 'doodle')],
  [/\b(?:hide|remove|delete) (?:the |my )?(films|duel|doodle)\b/, (r, m) => remove({ ...r }, m[1])],

  [new RegExp(`\\b(?:hide|remove|without|no) (?:the |my )?${BLOCK}\\b`, 'g'), (r, m) => ({ hidden: [...r.hidden, block(m[1])] })],
  [new RegExp(`\\bshow (?:the |my )?${BLOCK}\\b`, 'g'), (r, m) => ({ hidden: r.hidden.filter((b) => b !== block(m[1])) })],
  [new RegExp(`\\b(?:only|just) (?:the |show )?${BLOCK}\\b`), (r, m) => ({ hidden: HOME.filter((b) => b !== block(m[1])), added: [] })],
  [/\bshow everything\b/, () => ({ hidden: [] })],
  [new RegExp(`\\b${BLOCK} (?:first|on top|at the top)\\b`), (r, m) => ({ order: [block(m[1]), ...(r.order.length ? r.order : BLOCKS).filter((b) => b !== block(m[1]))] })],
  [new RegExp(`\\b${BLOCK} (?:last|at the (?:bottom|end))\\b`), (r, m) => ({ order: [...(r.order.length ? r.order : BLOCKS).filter((b) => b !== block(m[1])), block(m[1])] })],
];

const ACTIONS = [
  [/^\s*undo\b/, 'undo'],
  [/^\s*(reset|normal|start over|go back to normal)\s*$/, 'reset'],
  [/\b(surprise|random)\b/, 'surprise'],
  [/\btake (it )?apart\b/, 'apart'],
];

// -> { recipe, action, play }: recipe is null when no rule matched.
export const interpret = (text, current) => {
  const said = text.toLowerCase().replace(/[’']/g, '').slice(0, 300);
  const action = ACTIONS.find(([re]) => re.test(said))?.[1] || null;
  if (action) return { recipe: null, action, play: false };

  let recipe = clean(current);
  let hit = false;
  for (const [re, change] of RULES) {
    const matches = re.global ? [...said.matchAll(re)] : [said.match(re)].filter(Boolean);
    for (const m of matches) {
      recipe = clean({ ...recipe, ...change(recipe, m) });
      hit = true;
    }
  }
  return { recipe: hit ? recipe : null, action: null, play: /\b(play|game)\b/.test(said) };
};
