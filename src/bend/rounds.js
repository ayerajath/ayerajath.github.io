// The game: each round is a bend of its own. Round one is the page as you left it.
export const ROUNDS = [
  { name: 'Your page', bend: {} },
  { name: 'The moon', bend: { theme: 'blueprint', background: 'grid', layout: 'zigzag', gravity: 0.4, films: 'boost' } },
  { name: 'The films want them back', bend: { theme: 'arcade', background: 'plain', layout: 'column', gravity: 1, films: 'chase' } },
  { name: 'Rush hour', bend: { theme: 'desktop', background: 'plain', layout: 'zigzag', gravity: 1.2, speed: 1.6, jump: 1.3, films: 'chase' } },
].map((r) => ({ ...r, bend: Object.freeze({ ...r.bend, motion: 'still' }) }));
