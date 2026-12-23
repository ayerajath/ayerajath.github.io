// Type a change. The examples in the empty box are how people learn what works.
import React, { useEffect, useRef, useState } from 'react';
import { surprise } from './recipe.js';
import { interpret } from './words.js';
import { bend, reset, startGame, undo } from './store.js';

const EXAMPLES = ['make it a 90s desktop', 'add a film duel', 'writing first, hide now', 'let me draw something', 'play with low gravity', 'newspaper, but pink'];
const GAME_EXAMPLES = ['giant panda', 'moon gravity', 'make the films chase me'];

const Prompt = ({ recipe, inGame = false, canPlay = false, autoFocus = false, onArrange }) => {
  const [text, setText] = useState('');
  const [reply, setReply] = useState('');
  const [turn, setTurn] = useState(0);
  const input = useRef(null);
  const examples = inGame ? GAME_EXAMPLES : EXAMPLES;

  useEffect(() => {
    // On touch screens focus would pop up the keyboard over the page.
    if (autoFocus && window.matchMedia('(pointer: fine)').matches) input.current.focus({ preventScroll: true });
  }, [autoFocus]);

  useEffect(() => {
    const id = setInterval(() => setTurn((t) => t + 1), 3500);
    return () => clearInterval(id);
  }, []);

  const submit = (e) => {
    e.preventDefault();
    // An empty box runs the example it is showing.
    const said = text.trim() || examples[turn % examples.length];
    const { recipe: next, action, play } = interpret(said, recipe);
    if (action === 'undo') undo();
    if (action === 'reset') reset();
    if (action === 'surprise') bend(surprise());
    if (action === 'apart') onArrange?.();
    if (next) bend(next);
    const start = play && canPlay;
    if (next || action || start) {
      setText('');
      setReply('');
      if (inGame) input.current.blur();
      if (start) startGame();
    } else {
      setReply("I only know some words so far. Try a look, a color, “add a doodle” or “low gravity”.");
    }
  };

  return (
    <form className="bend-prompt" onSubmit={submit}>
      <input
        ref={input}
        value={text}
        maxLength={300}
        onChange={(e) => setText(e.target.value)}
        placeholder={examples[turn % examples.length]}
        aria-label="Describe a change"
        autoComplete="off"
      />
      <button type="submit" className="bend-button is-main">Bend</button>
      <p className="bend-reply" role="status">{reply}</p>
    </form>
  );
};

export default Prompt;
