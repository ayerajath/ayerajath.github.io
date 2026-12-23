// Blocks a visitor can add: small apps made from the site's own data.
import React, { useMemo, useRef, useState } from 'react';
import data from '../data/letterboxd.json';
import { cells, DOODLE, EMPTY, pack } from './recipe.js';
import { bend, useBend } from './store.js';

const films = (Array.isArray(data) ? data : []).filter((f) => f.poster && f.rating);
const stars = (r) => '★'.repeat(Math.floor(r)) + (r % 1 ? '½' : '');
const ext = { target: '_blank', rel: 'noopener noreferrer' };

const Shelf = () => {
  const [best, setBest] = useState(false);
  const shown = best ? [...films].sort((a, b) => b.rating - a.rating) : films;
  return (
    <>
      <div className="extra-bar">
        <button type="button" className="bend-chip" aria-pressed={!best} onClick={() => setBest(false)}>Latest</button>
        <button type="button" className="bend-chip" aria-pressed={best} onClick={() => setBest(true)}>Best</button>
      </div>
      <ul className="shelf" tabIndex={0} aria-label="Films, scrolls sideways">
        {shown.map((f) => (
          <li key={f.url + f.watched}>
            <a href={f.url} {...ext}>
              <img src={f.poster} alt="" loading="lazy" />
              <span className="shelf-title">{f.title}</span>
              <span className="meta" aria-label={`${f.rating} out of 5`}>{stars(f.rating)}</span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
};

// Two films with different ratings, neither of them just shown.
const deal = (last = []) => {
  const pool = films.filter((f) => !last.includes(f));
  const a = pool[Math.floor(Math.random() * pool.length)];
  const rest = pool.filter((f) => f.rating !== a?.rating);
  const b = rest[Math.floor(Math.random() * rest.length)];
  return a && b ? [a, b] : null;
};

const Duel = () => {
  const [pair, setPair] = useState(() => deal());
  const [picked, setPicked] = useState(null);
  const [streak, setStreak] = useState(0);
  if (!pair) return <p className="prose">Not enough rated films for a duel yet.</p>;

  const winner = pair[0].rating > pair[1].rating ? pair[0] : pair[1];
  const right = picked === winner;
  const choose = (film) => {
    if (picked) return;
    setPicked(film);
    setStreak(film === winner ? streak + 1 : 0);
  };
  const next = () => {
    setPicked(null);
    setPair(deal(pair) || deal());
  };
  return (
    <>
      <p className="prose">Which one did Rajath rate higher?</p>
      <div className="duel">
        {pair.map((f) => (
          <button
            key={f.url}
            type="button"
            className="duel-film"
            aria-disabled={Boolean(picked)}
            data-result={picked ? (f === winner ? 'win' : 'lose') : undefined}
            onClick={() => choose(f)}
          >
            <img src={f.poster} alt="" />
            <span>{f.title}</span>
            <span className="meta">{picked ? stars(f.rating) : f.year}</span>
          </button>
        ))}
      </div>
      <div className="extra-bar">
        <p className="meta" role="status">
          {picked ? (right ? `Right. ${streak} in a row.` : 'Nope. Back to zero.') : `Streak: ${streak}`}
        </p>
        {picked && <button type="button" className="bend-button" onClick={next}>Next pair</button>}
      </div>
    </>
  );
};

const Doodle = () => {
  const { recipe } = useBend();
  const saved = useMemo(() => cells(recipe.doodle), [recipe.doodle]);
  const [draft, setDraft] = useState(null); // the stroke being drawn
  const [cursor, setCursor] = useState(null); // keyboard position
  const stroke = useRef(null);
  const board = useRef(null);
  const on = draft || saved;

  const at = (e) => {
    const r = board.current.getBoundingClientRect();
    const col = Math.floor(((e.clientX - r.left) / r.width) * DOODLE.cols);
    const row = Math.floor(((e.clientY - r.top) / r.height) * DOODLE.rows);
    const inside = col >= 0 && col < DOODLE.cols && row >= 0 && row < DOODLE.rows;
    return inside ? row * DOODLE.cols + col : -1;
  };
  const paint = (i) => {
    const s = stroke.current;
    if (!s || i < 0 || s.cells[i] === s.value) return;
    s.cells = s.cells.map((v, j) => (j === i ? s.value : v));
    setDraft(s.cells);
  };
  // One stroke is one undo step.
  const finish = () => {
    if (stroke.current) bend({ doodle: pack(stroke.current.cells) }, null, false);
    stroke.current = null;
    setDraft(null);
  };
  const onKey = (e) => {
    const { cols, rows } = DOODLE;
    const c = cursor ?? 0;
    const to = {
      ArrowLeft: c % cols ? c - 1 : c,
      ArrowRight: (c + 1) % cols ? c + 1 : c,
      ArrowUp: c >= cols ? c - cols : c,
      ArrowDown: c < cols * (rows - 1) ? c + cols : c,
    }[e.key];
    if (to !== undefined) setCursor(to);
    else if (e.key === ' ' || e.key === 'Enter') bend({ doodle: pack(saved.map((v, i) => (i === c ? !v : v))) }, null, false);
    else return;
    e.preventDefault();
  };

  return (
    <>
      <p className="prose">Draw something. In the game, it's ground you can stand on.</p>
      <div
        ref={board}
        className="doodle"
        role="application"
        tabIndex={0}
        aria-label={`Drawing grid, ${DOODLE.cols} by ${DOODLE.rows}. Arrow keys move, space draws.`}
        onKeyDown={onKey}
        onFocus={() => setCursor(cursor ?? 0)}
        onBlur={() => setCursor(null)}
        onPointerDown={(e) => {
          const i = at(e);
          if (i < 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          stroke.current = { value: !saved[i], cells: saved };
          paint(i);
        }}
        onPointerMove={(e) => paint(at(e))}
        onPointerUp={finish}
        onPointerCancel={finish}
      >
        {on.map((v, i) => (
          <span key={i} className={v ? 'dot is-on' : 'dot'} data-cursor={cursor === i || undefined} />
        ))}
      </div>
      <div className="extra-bar">
        <button type="button" className="bend-chip" disabled={!recipe.doodle} onClick={() => bend({ doodle: EMPTY }, null, false)}>Clear</button>
      </div>
    </>
  );
};

const KINDS = { films: Shelf, duel: Duel, doodle: Doodle };

const Extra = ({ id, title, tools }) => {
  const Kind = KINDS[id];
  return (
    <section className="block bend-extra" data-block={id} aria-labelledby={`h-${id}`}>
      {tools}
      <div className="block-head">
        <h2 id={`h-${id}`} className="block-title">{title}</h2>
      </div>
      <Kind />
    </section>
  );
};

export default Extra;
