// Puts the homepage blocks in the order the visitor's bend asks for, and in
// "take apart" mode gives each one a handle and buttons to move or hide it.
import React, { Children, cloneElement, lazy, Suspense } from 'react';
import { BEND } from '../lib/flags.js';
import { EXTRAS, remove } from './recipe.js';
import { bend, useBend } from './store.js';

const Extra = BEND ? lazy(() => import('./Extras.jsx')) : null;
const EXTRA_TITLES = { films: 'Film shelf', duel: 'Film duel', doodle: 'Doodle' };

const shown = () => [...document.querySelectorAll('[data-block]')];

// Dragging moves the block with the pointer; it lands beside the nearest block.
const startDrag = (e, id, move) => {
  e.preventDefault();
  const handle = e.currentTarget;
  const el = handle.closest('[data-block]');
  const from = { x: e.clientX, y: e.clientY + window.scrollY };
  handle.setPointerCapture(e.pointerId);
  el.setAttribute('data-dragging', '');

  let target = null;
  const clearMark = () => document.querySelectorAll('[data-drop]').forEach((n) => n.removeAttribute('data-drop'));

  const onMove = (ev) => {
    el.style.translate = `${ev.clientX - from.x}px ${ev.clientY + window.scrollY - from.y}px`;
    if (ev.clientY < 60) window.scrollBy(0, -12);
    if (ev.clientY > window.innerHeight - 60) window.scrollBy(0, 12);
    clearMark();
    target = null;
    let best = Infinity;
    for (const other of shown()) {
      if (other === el) continue;
      const r = other.getBoundingClientRect();
      const dx = Math.max(r.left - ev.clientX, 0, ev.clientX - r.right);
      const dy = Math.max(r.top - ev.clientY, 0, ev.clientY - r.bottom);
      const away = dx * dx + dy * dy;
      if (away < best) {
        best = away;
        target = { el: other, id: other.dataset.block, after: ev.clientY > r.top + r.height / 2 };
      }
    }
    target?.el.setAttribute('data-drop', target.after ? 'after' : 'before');
  };
  const finish = (ev) => {
    handle.removeEventListener('pointermove', onMove);
    handle.removeEventListener('pointerup', finish);
    handle.removeEventListener('pointercancel', finish);
    el.style.translate = '';
    el.removeAttribute('data-dragging');
    clearMark();
    if (ev.type === 'pointerup' && target) move(id, target.id, target.after);
  };
  handle.addEventListener('pointermove', onMove);
  handle.addEventListener('pointerup', finish);
  handle.addEventListener('pointercancel', finish);
};

const Tools = ({ id, name, ids, recipe, move }) => {
  const at = ids.indexOf(id);
  return (
    <div className="bend-tools" role="group" aria-label={`Arrange ${name}`}>
      {/* Pointer only: the arrow buttons do the same for keyboards. */}
      <span className="bend-handle" aria-hidden="true" onPointerDown={(e) => startDrag(e, id, move)}>⠿ {name}</span>
      <button type="button" aria-label={`Move ${name} up`} disabled={at === 0} onClick={() => move(id, ids[at - 1], false)}>↑</button>
      <button type="button" aria-label={`Move ${name} down`} disabled={at === ids.length - 1} onClick={() => move(id, ids[at + 1], true)}>↓</button>
      <button type="button" aria-label={`Hide ${name}`} onClick={() => bend(remove(recipe, id))}>✕</button>
    </div>
  );
};

const Bendable = ({ children }) => {
  const { recipe, apart } = useBend();

  // Children.toArray prefixes keys with ".$"; the original key is the block id.
  const own = Children.toArray(children).map((child) => ({ child, id: child.key.replace(/^\.\$/, '') }));
  const extras = EXTRAS.filter((id) => recipe.added.includes(id)).map((id) => ({
    id,
    child: <Extra key={id} title={EXTRA_TITLES[id]} />,
  }));
  const all = [...own, ...extras];
  const rank = ({ id }) => (recipe.order.includes(id) ? recipe.order.indexOf(id) : recipe.order.length);
  const sorted = [...all].sort((a, b) => rank(a) - rank(b));
  const visible = sorted.filter(({ id }) => !recipe.hidden.includes(id));
  const ids = visible.map(({ id }) => id);

  const move = (id, beside, after) => {
    const order = sorted.map((b) => b.id).filter((b) => b !== id);
    order.splice(order.indexOf(beside) + (after ? 1 : 0), 0, id);
    bend({ order });
  };

  const page = visible.map(({ child, id }) =>
    cloneElement(child, {
      id,
      tools: apart ? <Tools id={id} name={child.props.title} ids={ids} recipe={recipe} move={move} /> : null,
    })
  );
  // Each extra waits on its own, so adding one never blanks the page.
  return page.map((block) =>
    block.type === Extra ? <Suspense key={block.key} fallback={null}>{block}</Suspense> : block
  );
};

const AsIs = ({ children }) => children;

export default BEND ? Bendable : AsIs;
