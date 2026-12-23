import React, { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter as Router } from 'react-router-dom';
import './App.css';

import Pages from './Pages.jsx';
import posthog from 'posthog-js';
import { BEND } from './lib/flags.js';

// Loaded after the page itself, and only when the flag is on.
const BendBar = BEND ? lazy(() => import('./bend/BendBar.jsx')) : null;

function App() {
  // The bar is not in the prerendered HTML, so it waits until the page is attached.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  useEffect(() => {
    posthog.capture('random_event', { foo: 'bar', time: Date.now() });
  }, []);

  return (
    <Router>
      <Pages />
      {BEND && ready && (
        <Suspense fallback={null}>
          <BendBar />
        </Suspense>
      )}
    </Router>
  );
}

export default App;
