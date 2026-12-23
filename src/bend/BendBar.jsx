// The controls for bending the site: a button that opens a panel, and the score
// and rules while playing. Also applies the current bend to the document.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import films from '../data/letterboxd.json';
import { BLOCKS, clean, diff, isBent, OPTIONS, PRESETS, surprise } from './recipe.js';
import { interpret } from './words.js';
import { bend, openLink, reset, setApart, setPlaying, shareLink, undo, useBend } from './store.js';
import Play from './Play.jsx';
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

const Prompt = ({ recipe, canPlay, autoFocus }) => {
  const [text, setText] = useState('');
  const [reply, setReply] = useState('');
  const input = useRef(null);

  useEffect(() => {
    // On touch screens focus would pop up the keyboard over the panel.
    if (autoFocus && window.matchMedia('(pointer: fine)').matches) input.current.focus({ preventScroll: true });
  }, [autoFocus]);

  const submit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    const { recipe: next, action, play } = interpret(text, recipe);
    if (action === 'undo') undo();
    if (action === 'reset') reset();
    if (action === 'surprise') bend(surprise());
    if (action === 'apart' && canPlay) setApart(true);
    if (next) bend(next);
    const start = play && canPlay;
    if (start) setPlaying(true);
    if (next || action || start) {
      setText('');
      setReply('Done.');
      if (!autoFocus) input.current.blur();
    } else {
      setReply("I don't know that one yet. I match a small set of words: try a theme, a color, “hide log” or “low gravity”.");
    }
  };

  return (
    <form className="bend-prompt" onSubmit={submit}>
      <input
        ref={input}
        value={text}
        maxLength={300}
        onChange={(e) => setText(e.target.value)}
        placeholder="terminal, low gravity, writing first…"
        aria-label="Describe a change"
        autoComplete="off"
      />
      <button type="submit" className="bend-button">Bend</button>
      <p className="bend-reply" role="status">{reply}</p>
    </form>
  );
};

const Share = () => {
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = shareLink();
    try {
      await navigator.clipboard.writeText(url);
      setLink('');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setLink(url); // No clipboard access: show it to copy by hand.
    }
  };
  return (
    <>
      <button type="button" className="bend-button" onClick={share}>{copied ? 'Link copied' : 'Copy link'}</button>
      {link && <input className="bend-link" readOnly value={link} aria-label="Link to this version" onFocus={(e) => e.target.select()} />}
    </>
  );
};

const title = (id) => id[0].toUpperCase() + id.slice(1);

const Panel = ({ recipe, past, apart, home, close }) => (
  <section className="bend-panel" aria-label="Bend this site">
    <div className="bend-head">
      <h2>Bend this site</h2>
      <button type="button" className="bend-icon" aria-label="Close" onClick={close}>✕</button>
    </div>
    <p className="bend-note">Make it yours. Only you see your version, unless you share the link.</p>
    <Prompt recipe={recipe} canPlay={home} autoFocus />

    <div className="bend-chips">
      {PRESETS.map((p) => (
        <button key={p.name} type="button" className="bend-chip" onClick={() => bend(clean(p.bend))}>{p.name}</button>
      ))}
      <button type="button" className="bend-chip" onClick={() => bend(surprise())}>Surprise me</button>
    </div>

    <div className="bend-row">
      {home && <button type="button" className="bend-button is-main" onClick={() => setPlaying(true)}>Play this page</button>}
      {home && (
        <button type="button" className="bend-button" aria-pressed={apart} onClick={() => setApart(!apart)}>
          {apart ? 'Done arranging' : 'Take it apart'}
        </button>
      )}
      <Share />
      <button type="button" className="bend-button" disabled={!past.length} onClick={undo}>Undo</button>
      <button type="button" className="bend-button" disabled={!isBent(recipe)} onClick={reset}>Reset</button>
    </div>

    {recipe.hidden.length > 0 && (
      <div className="bend-chips">
        {BLOCKS.filter((b) => recipe.hidden.includes(b)).map((b) => (
          <button key={b} type="button" className="bend-chip" onClick={() => bend({ hidden: recipe.hidden.filter((h) => h !== b) })}>
            Show {title(b)}
          </button>
        ))}
      </div>
    )}

    <details>
      <summary>All the knobs</summary>
      <Choice label="Theme" name="theme" value={recipe.theme} />
      <Slider label="Color" name="accent" value={recipe.accent ?? 30} min={0} max={359} step={1} />
      <Slider label="Size" name="size" value={recipe.size} />
      <Choice label="Font" name="font" value={recipe.font} />
      <Choice label="Layout" name="layout" value={recipe.layout} />
      <Choice label="Motion" name="motion" value={recipe.motion} />
      <Choice label="Background" name="background" value={recipe.background} />
    </details>
    <details>
      <summary>The recipe</summary>
      <pre className="bend-recipe">{JSON.stringify(diff(recipe), null, 2)}</pre>
    </details>
  </section>
);

const BendBar = () => {
  const { recipe, past, apart, playing } = useBend();
  const [open, setOpen] = useState(false);
  const opener = useRef(null);
  const home = useLocation().pathname === '/';
  useApply(recipe, apart && home);

  const close = () => {
    setOpen(false);
    setApart(false);
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
  };

  useEffect(() => {
    window.addEventListener('hashchange', openLink);
    return () => window.removeEventListener('hashchange', openLink);
  }, []);

  // Leaving the homepage ends the game and the arranging.
  useEffect(() => {
    if (!home) setPlaying(false);
  }, [home]);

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
      {inGame && (
        <Play recipe={recipe} films={posters.slice(0, 5)} onQuit={() => setPlaying(false)}>
          <Prompt recipe={recipe} canPlay={false} />
        </Play>
      )}
      {!inGame && open && <Panel recipe={recipe} past={past} apart={apart} home={home} close={close} />}
      {!inGame && !open && (
        <div className="bend-pill">
          <button ref={opener} type="button" className="bend-button" onClick={() => setOpen(true)}>Bend this site</button>
          {isBent(recipe) && <button type="button" className="bend-button" onClick={reset}>Back to normal</button>}
        </div>
      )}
    </>
  );
};

export default BendBar;
