import React from 'react';
import { RANGES } from './recipe.js';
import { bend } from './store.js';

const Slider = ({ label, name, value, min, max, step = 0.05 }) => (
  <label className="bend-slider">
    <span>{label}</span>
    <input
      type="range"
      min={min ?? RANGES[name][0]}
      max={max ?? RANGES[name][1]}
      step={step}
      value={value}
      onChange={(e) => bend({ [name]: Number(e.target.value) }, name)}
      // Give the arrow keys back to the panda after a mouse drag.
      onPointerUp={(e) => e.currentTarget.blur()}
    />
  </label>
);

export default Slider;
