// The page as a game: canvas, keys, touch buttons, score and live rules.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createGame } from './game.js';
import { OPTIONS } from './recipe.js';
import { bend } from './store.js';
import Slider from './Slider.jsx';

const KEYS = {
  ArrowLeft: 'left', a: 'left', A: 'left',
  ArrowRight: 'right', d: 'right', D: 'right',
  ArrowUp: 'jump', w: 'jump', W: 'jump', ' ': 'jump',
  ArrowDown: 'drop', s: 'drop', S: 'drop',
};

const FILM_LABELS = { boost: 'help', chase: 'chase', off: 'off' };

const Play = ({ recipe, films, onQuit, children }) => {
  const canvas = useRef(null);
  const game = useRef(null);
  const rules = useRef(recipe);
  const quit = useRef(onQuit);
  const [hud, setHud] = useState({ coins: 0, total: 0, time: 0, won: false, boosted: false });
  const [showRules, setShowRules] = useState(false);

  useLayoutEffect(() => {
    rules.current = recipe;
    quit.current = onQuit;
  });

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-playing', '');
    document.activeElement?.blur();
    game.current = createGame({
      canvas: canvas.current,
      main: document.querySelector('main'),
      films,
      getRules: () => rules.current,
      onChange: setHud,
    });

    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (e.type === 'keydown') quit.current();
        return;
      }
      const act = KEYS[e.key];
      if (!act || e.ctrlKey || e.metaKey || e.altKey) return;
      const down = e.type === 'keydown';
      if (e.target.matches?.('input')) return;
      // Space on a focused button presses it, as usual.
      if (e.key === ' ' && e.target.matches?.('button, a, summary')) return;
      e.preventDefault();
      if (act === 'left' || act === 'right') game.current.hold(act, down);
      else if (down && !e.repeat) game.current[act]();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      game.current.destroy();
      root.removeAttribute('data-playing');
    };
    // The game reads rule changes through the ref; it starts once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A bend can move everything; find the ledges again once it has settled.
  useEffect(() => {
    const id = requestAnimationFrame(() => game.current?.measure());
    return () => cancelAnimationFrame(id);
  }, [recipe]);

  const hold = (key) => ({
    onPointerDown: (e) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      game.current.hold(key, true);
    },
    onPointerUp: () => game.current.hold(key, false),
    onPointerCancel: () => game.current.hold(key, false),
  });
  const tap = (act) => ({
    onPointerDown: (e) => {
      e.preventDefault();
      game.current[act]();
    },
  });
  const press = (fn) => (e) => {
    e.currentTarget.blur();
    fn();
  };

  return (
    <>
      <canvas ref={canvas} className="bend-canvas" aria-hidden="true" />
      <section className="bend-play" aria-label="Game">
        <div className="bend-hud">
          <span className="bend-score">
            {hud.coins}/{hud.total} coins · {hud.time}s{hud.boosted ? ' · boosted' : ''}
          </span>
          <button type="button" className="bend-button" aria-expanded={showRules} onClick={press(() => setShowRules(!showRules))}>Rules</button>
          <button type="button" className="bend-button" onClick={press(() => game.current.restart())}>Restart</button>
          <button type="button" className="bend-button" onClick={onQuit}>Quit</button>
        </div>
        <p className={`bend-note bend-help ${hud.won ? 'is-won' : ''}`} role="status">
          {hud.won
            ? `You collected the whole page in ${hud.time} seconds. Change the rules and go again.`
            : 'Collect every coin. Arrows or WASD to move, jump twice in the air, down to drop.'}
        </p>
        {showRules && (
          <div className="bend-rules">
            {children}
            <Slider label="Gravity" name="gravity" value={recipe.gravity} />
            <Slider label="Speed" name="speed" value={recipe.speed} />
            <Slider label="Jump" name="jump" value={recipe.jump} />
            <Slider label="Panda" name="player" value={recipe.player} />
            <fieldset className="bend-field">
              <legend>Films I watched</legend>
              <div className="bend-chips">
                {OPTIONS.films.map((o) => (
                  <button key={o} type="button" className="bend-chip" aria-pressed={recipe.films === o} onClick={press(() => bend({ films: o }))}>
                    {FILM_LABELS[o]}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        )}
      </section>
      <div className="bend-pad" aria-hidden="true">
        <span {...hold('left')}>←</span>
        <span {...hold('right')}>→</span>
        <span {...tap('drop')}>↓</span>
        <span {...tap('jump')}>↑</span>
      </div>
    </>
  );
};

export default Play;
