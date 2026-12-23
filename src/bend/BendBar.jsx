// The dock at the bottom of the page: a way in, then one box to type in and four
// small tabs. Also applies the current bend to the document.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import films from '../data/letterboxd.json';
import { add, BLOCKS, clean, EXTRAS, isBent, OPTIONS, PRESETS, remove, surprise } from './recipe.js';
import { bend, openLink, reset, setApart, shareLink, startGame, stopGame, undo, useBend } from './store.js';
import Play from './Play.jsx';
import Prompt from './Prompt.jsx';
import Share from './Share.jsx';
import Slider from './Slider.jsx';
import './Bend.css';

const posters = (Array.isArray(films) ? films : []).filter((f) => f.poster);

const ATTRIBUTES = ['theme', 'font', 'layout', 'motion', 'background'];

const useApply = (recipe, apart) => {
  useLayoutEffect(() => {
    const root = document.documentElement;
    ATTRIBUTES.forEach((a) => root.setAttribute(`data-${a}`, recipe[a]));
    root.toggleAttribute('data-accent', recipe.accent !== null);
    root.toggleAttribute('data-apart', apart);
    root.style.setProperty('--hue', recipe.accent ?? 0);
    root.style.setProperty('--size', recipe.size);
    const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
  }, [recipe, apart]);
};

const Choice = ({ label, name, value }) => (
  <fieldset className="bend-field">
    <legend>{label}</legend>
    <div className="bend-chips">
      {OPTIONS[name].map((o) => (
        <button key={o} type="button" className="bend-chip" aria-pressed={value === o} onClick={() => bend({ [name]: o })}>
          {o}
        </button>
      ))}
    </div>
  </fieldset>
);

// A preset replaces the look but keeps the things you made.
const wear = (recipe, look) =>
  bend(clean({ ...look, added: recipe.added, doodle: recipe.doodle, order: look.order || recipe.order, hidden: look.hidden || recipe.hidden }));

const Looks = ({ recipe }) => (
  <div className="bend-looks">
    {PRESETS.map((p) => (
      <button
        key={p.name}
        type="button"
        className="bend-look"
        data-theme={p.bend.theme || 'day'}
        aria-pressed={Boolean(p.bend.theme) && recipe.theme === p.bend.theme}
        onClick={() => wear(recipe, p.bend)}
      >
        <span aria-hidden="true">Aa</span>
        {p.name}
      </button>
    ))}
    <button type="button" className="bend-look" onClick={() => bend(surprise())}>
      <span aria-hidden="true">?!</span>
      Surprise me
    </button>
  </div>
);

const THINGS = {
  films: ['Film shelf', 'Everything Rajath watched lately'],
  duel: ['Film duel', 'Guess which one got more stars'],
  doodle: ['Doodle', 'Draw on the page, then stand on it'],
};

const Make = ({ recipe }) => (
  <div className="bend-things">
    {EXTRAS.map((id) => {
      const there = recipe.added.includes(id);
      const [name, what] = THINGS[id];
      return (
        <button
          key={id}
          type="button"
          className="bend-thing"
          aria-pressed={there}
          onClick={() => bend(there ? remove(recipe, id) : add(recipe, id))}
        >
          <strong>{there ? '✓' : '+'} {name}</strong>
          <span>{what}</span>
        </button>
      );
    })}
  </div>
);

const Move = ({ recipe }) => (
  <>
    <p className="bend-note">Drag a section by its handle, or use the arrows on it.</p>
    <div className="bend-chips">
      {BLOCKS.filter((b) => recipe.hidden.includes(b)).map((b) => (
        <button key={b} type="button" className="bend-chip" onClick={() => bend({ hidden: recipe.hidden.filter((h) => h !== b) })}>
          + {b[0].toUpperCase() + b.slice(1)}
        </button>
      ))}
    </div>
  </>
);

const Tune = ({ recipe }) => (
  <>
    <Slider label="Color" name="accent" value={recipe.accent ?? 30} min={0} max={359} step={1} />
    <Slider label="Size" name="size" value={recipe.size} />
    <Choice label="Font" name="font" value={recipe.font} />
    <Choice label="Layout" name="layout" value={recipe.layout} />
    <Choice label="Motion" name="motion" value={recipe.motion} />
    <Choice label="Background" name="background" value={recipe.background} />
  </>
);

const TABS = { looks: ['Looks', Looks], make: ['Add', Make], move: ['Arrange', Move], tune: ['Tune', Tune] };

const Dock = ({ recipe, past, home, close }) => {
  const [tab, setTab] = useState('looks');
  const names = Object.keys(TABS).filter((t) => home || t === 'looks' || t === 'tune');
  const current = names.includes(tab) ? tab : 'looks';
  const Body = TABS[current][1];

  useEffect(() => {
    setApart(current === 'move');
    return () => setApart(false);
  }, [current]);

  return (
    <section className="bend-dock" aria-label="Bend this site">
      <div className="bend-head">
        <Prompt recipe={recipe} canPlay={home} autoFocus onArrange={() => setTab('move')} />
        <button type="button" className="bend-icon" aria-label="Close" onClick={close}>✕</button>
      </div>
      <div className="bend-tabs" role="group" aria-label="Ways to change it">
        {names.map((t) => (
          <button key={t} type="button" aria-pressed={t === current} onClick={() => setTab(t)}>{TABS[t][0]}</button>
        ))}
      </div>
      <div className="bend-body"><Body recipe={recipe} /></div>
      <div className="bend-row">
        {home && <button type="button" className="bend-button" onClick={startGame}>Play it</button>}
        <span className="bend-gap" />
        <button type="button" className="bend-button" disabled={!past.length} onClick={undo}>Undo</button>
        <button type="button" className="bend-button" disabled={!isBent(recipe)} onClick={reset}>Reset</button>
        {isBent(recipe) && <Share label="Share it" url={shareLink} />}
      </div>
    </section>
  );
};

const BendBar = () => {
  const { recipe, past, apart, playing, beat } = useBend();
  const [open, setOpen] = useState(false);
  const opener = useRef(null);
  const home = useLocation().pathname === '/';
  useApply(recipe, apart && home);

  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
  };

  useEffect(() => {
    window.addEventListener('hashchange', openLink);
    return () => window.removeEventListener('hashchange', openLink);
  }, []);

  // Leaving the homepage ends the game.
  useEffect(() => {
    if (!home) stopGame();
  }, [home]);

  // Show a block that was just added.
  const count = useRef(recipe.added.length);
  useEffect(() => {
    if (recipe.added.length > count.current && open && !playing) {
      const id = recipe.order.find((b) => recipe.added.includes(b));
      setTimeout(() => {
        const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        document.querySelector(`[data-block="${id}"]`)?.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
      }, 350);
    }
    count.current = recipe.added.length;
  }, [recipe, open, playing]);

  const inGame = playing && home;
  useEffect(() => {
    if (!open || inGame) return undefined;
    const onKey = (e) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, inGame]);

  return (
    <>
      {recipe.background === 'films' && (
        <div className="bend-wall" aria-hidden="true">
          {posters.map((f) => <img key={`${f.url}${f.watched}`} src={f.poster} alt="" />)}
        </div>
      )}
      {inGame && <Play recipe={recipe} films={posters.slice(0, 5)} beat={beat} />}
      {!inGame && open && <Dock recipe={recipe} past={past} home={home} close={close} />}
      {!inGame && !open && (
        <div className="bend-pill">
          {beat > 0 && home && <p className="bend-dare">Someone cleared this page in {beat}s. Your turn.</p>}
          <div className="bend-pill-row">
            {home && (
              <button type="button" className="bend-panda" onClick={startGame}>
                <img src="/panda-favicon.svg" alt="" width="34" height="34" />
                Play
              </button>
            )}
            <button ref={opener} type="button" onClick={() => setOpen(true)}>Bend this site</button>
            {isBent(recipe) && <button type="button" onClick={reset}>Back to normal</button>}
          </div>
        </div>
      )}
    </>
  );
};

export default BendBar;
