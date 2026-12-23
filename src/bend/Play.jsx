// The page as a game: four rounds, each one a different bend of the page.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createGame } from './game.js';
import { OPTIONS } from './recipe.js';
import { ROUNDS } from './rounds.js';
import { bend, challengeLink, startRound, stopGame } from './store.js';
import Prompt from './Prompt.jsx';
import Share from './Share.jsx';
import Slider from './Slider.jsx';

const KEYS = {
  ArrowLeft: 'left', a: 'left', A: 'left',
  ArrowRight: 'right', d: 'right', D: 'right',
  ArrowUp: 'jump', w: 'jump', W: 'jump', ' ': 'jump',
  ArrowDown: 'drop', s: 'drop', S: 'drop',
};

const FILM_LABELS = { boost: 'help', chase: 'chase', off: 'off' };

const RULES = ['gravity', 'speed', 'jump', 'player', 'films'];
const rulesOf = (recipe) => RULES.map((k) => recipe[k]).join();

const Play = ({ recipe, films, beat }) => {
  const canvas = useRef(null);
  const game = useRef(null);
  const rules = useRef(recipe);
  const [hud, setHud] = useState({ coins: 0, total: 0, time: 0, won: false, boosted: false });
  const [showRules, setShowRules] = useState(false);
  const [round, setRound] = useState(0);
  const [times, setTimes] = useState([]);
  // Changing the rules is part of the fun, but then the time is not a fair dare.
  const [tuned, setTuned] = useState(false);
  const official = useRef(null);
  const next = useRef(null);

  const last = round === ROUNDS.length - 1;
  const done = last && hud.won;
  const spent = times.reduce((a, b) => a + b, 0) + (hud.won ? hud.exact : hud.time);
  const total = Math.max(1, Math.ceil(spent));

  useLayoutEffect(() => {
    rules.current = recipe;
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
        if (e.type === 'keydown') stopGame();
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
    if (official.current === null) official.current = rulesOf(recipe);
    else if (official.current !== rulesOf(recipe)) setTuned(true);
    const id = requestAnimationFrame(() => game.current?.measure());
    return () => cancelAnimationFrame(id);
  }, [recipe]);

  const go = (to) => {
    official.current = null;
    setTimes(to === 0 ? [] : [...times, hud.exact]);
    if (to === 0) setTuned(false);
    setRound(to);
    setHud({ coins: 0, total: 0, time: 0, won: false, boosted: false });
    startRound(ROUNDS[to].bend);
    requestAnimationFrame(() => {
      game.current?.measure();
      game.current?.restart();
    });
  };

  // Enter goes on to the next round, but not by accident from a last jump.
  useEffect(() => {
    if (!hud.won) return undefined;
    const id = setTimeout(() => next.current?.focus({ preventScroll: true }), 700);
    return () => clearTimeout(id);
  }, [hud.won]);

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
        <p className="bend-round">Round {round + 1} of {ROUNDS.length}: {ROUNDS[round].name}</p>
        <div className="bend-hud">
          <span className="bend-score">
            {hud.coins}/{hud.total} · {total === 1 && !hud.time ? 0 : total}s{beat > 0 ? ` (beat ${beat}s)` : ''}{hud.boosted ? ' ⚡' : ''}
          </span>
          <button type="button" className="bend-button" aria-expanded={showRules} onClick={press(() => setShowRules(!showRules))}>Rules</button>
          <button type="button" className="bend-button" onClick={press(() => go(0))}>Restart</button>
          <button type="button" className="bend-button" onClick={stopGame}>Quit</button>
        </div>
        {!hud.won && round === 0 && <p className="bend-note bend-help">Arrows or WASD. Jump twice in the air. Down to drop.</p>}
        <div role="status">
          {hud.won && !done && <p>Every coin. The page is about to change.</p>}
          {done && (
            <p>
              You cleared the whole site in {total}s.
              {beat > 0 && !tuned && (total < beat ? ` That beats ${beat}s!` : ` ${beat}s still stands.`)}
              {tuned && ' With your own rules, so no dare this time.'}
            </p>
          )}
        </div>
        {hud.won && (
          <div className="bend-row">
            {!done && <button ref={next} type="button" className="bend-button is-main" onClick={() => go(round + 1)}>Next: {ROUNDS[round + 1].name}</button>}
            {done && !tuned && <Share main label="Dare a friend" url={() => challengeLink(Math.min(total, 9999))} />}
            {done && <button ref={next} type="button" className="bend-button" onClick={() => go(0)}>Play again</button>}
          </div>
        )}
        {showRules && (
          <div className="bend-rules">
            <Prompt recipe={recipe} inGame />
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
