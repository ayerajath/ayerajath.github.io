// The page as a platform level. Every line of text and every card is a ledge,
// every item has a coin, and recent films float around as power-ups or chasers.
// Positions are in page coordinates; the canvas covers the window and scrolls
// with the page. React only hears about the score.
const STEP = 1 / 120;
const GRAVITY = 1800;
const JUMP = 735;
const SPEED = 270;
const PLAYER = 30;
const COIN = 7;
const CHASERS = 3;
const DROPPED = 2; // coins lost to a chaser
const FILM = { w: 32, h: 48 };

const ITEMS = '[data-block] h2, .system, .log-row, .list-row, .now-row';
const TEXT = 'h1, h2, p, .list-row, .log-row, .now-row, .system, .hero-links a';
const BOXES = '.dot.is-on, .shelf img, .duel-film, .system, .hero-photo, .intro-photo';
const SKIP = '.pop-card, .bend-tools, .sr-only';

// One rect per visible line of text inside `el`.
const lines = (el) => {
  const out = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.data.trim() || node.parentElement.closest(SKIP)) continue;
    range.selectNodeContents(node);
    for (const r of range.getClientRects()) {
      if (r.width < 4) continue;
      const line = out.find((l) => Math.abs(l.y - r.top) < 6 && r.left - l.right < 24 && l.left - r.right < 24);
      if (line) {
        line.left = Math.min(line.left, r.left);
        line.right = Math.max(line.right, r.right);
      } else out.push({ left: r.left, right: r.right, y: r.top });
    }
  }
  return out;
};

export const createGame = ({ canvas, main, films, getRules, onChange }) => {
  const ctx = canvas.getContext('2d');
  const face = new Image();
  face.src = '/panda-favicon.svg';

  let ledges = [];
  let coins = [];
  let colors = {};
  let ground = 0;
  let width = 0;
  let height = 0;
  let camera = window.scrollY;
  let bits = [];
  let hud = '';
  const keys = { left: false, right: false };
  const player = { x: 0, y: 0, vx: 0, vy: 0, on: null, jumps: 0, facing: 1, safe: 0, boost: 0, squash: 0 };
  const run = { time: 0, started: false, won: false };

  const measure = () => {
    width = document.documentElement.clientWidth;
    height = window.innerHeight;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    const css = getComputedStyle(document.documentElement);
    for (const c of ['bg', 'text', 'muted', 'accent']) colors[c] = css.getPropertyValue(`--${c}`).trim();

    const top = window.scrollY;
    const page = main.getBoundingClientRect();
    ground = Math.max(page.bottom + top - 100, 200);

    ledges = [];
    for (const el of main.querySelectorAll(TEXT)) {
      for (const l of lines(el)) ledges.push({ left: l.left, right: l.right, y: l.y + top + 3 });
    }
    for (const el of main.querySelectorAll(BOXES)) {
      const r = el.getBoundingClientRect();
      ledges.push({ left: r.left, right: r.right, y: r.top + top });
    }
    ledges.push({ left: -1e4, right: 1e4, y: ground, floor: true });

    // Coins belong to elements, so a bend mid-game keeps the ones already taken.
    const old = new Map(coins.map((c) => [c.el, c.taken]));
    coins = [...main.querySelectorAll(ITEMS)].flatMap((el, i) => {
      const line = lines(el.querySelector('.log-text, .list-title, .system-name, dt') || el)[0];
      if (!line) return [];
      const along = [0.85, 0.3, 0.6, 0.1][i % 4];
      return [{ el, taken: old.get(el) || false, x: line.left + (line.right - line.left) * along, y: line.y + top - 14 }];
    });
    marks();
    player.on = null;
  };

  const marks = () => {
    main.querySelectorAll('[data-taken]').forEach((el) => el.removeAttribute('data-taken'));
    coins.forEach((c) => c.taken && c.el.setAttribute('data-taken', ''));
  };

  const spawn = () => {
    const photo = main.querySelector('.hero-photo, .intro-photo')?.getBoundingClientRect();
    Object.assign(player, {
      x: photo ? photo.left + photo.width / 2 : width / 2,
      y: photo ? photo.top + window.scrollY - 60 : 40,
      vx: 0, vy: 0, on: null, jumps: 0, safe: 1.5, boost: 0,
    });
  };

  const reels = films.map((film) => {
    const img = new Image();
    if (film.poster) img.src = film.poster;
    return { ...film, img, x: 0, y: 0, vx: 0, vy: 0, home: null, away: 0 };
  });
  const scatter = (reel, i) => {
    const side = i % 2 ? 1 : -1;
    const edge = Math.min(width / 2 - FILM.w, main.clientWidth / 2 + 40);
    reel.home = { x: width / 2 + side * edge, y: 260 + ((ground - 340) * (i + 0.5)) / reels.length };
    Object.assign(reel, { x: reel.home.x, y: reel.home.y, vx: 0, vy: 0 });
  };

  const burst = (x, y, color, n) => {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const v = 60 + Math.random() * 200;
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: 0.7, color });
    }
  };

  const report = () => {
    const now = {
      coins: coins.filter((c) => c.taken).length,
      total: coins.length,
      time: Math.floor(run.time),
      won: run.won,
      exact: run.time,
      boosted: player.boost > 0,
    };
    const key = JSON.stringify({ ...now, exact: 0 });
    if (key !== hud) onChange(now);
    hud = key;
  };

  const jump = () => {
    run.started = true;
    if (player.jumps >= 2) return;
    player.jumps += 1;
    player.on = null;
    player.squash = -0.25;
    player.vy = -JUMP * getRules().jump * (player.boost > 0 ? 1.25 : 1);
  };

  const hit = () => {
    player.safe = 2;
    player.vy = -420;
    player.on = null;
    burst(player.x, player.y - 15, colors.muted, 12);
    // The nearest coins fall out, so getting them back is a scramble, not a trek.
    const far = (c) => Math.hypot(c.x - player.x, c.y - player.y);
    if (!run.won) coins.filter((c) => c.taken).sort((a, b) => far(a) - far(b)).slice(0, DROPPED).forEach((c) => { c.taken = false; });
    marks();
    reels.forEach(scatter);
  };

  const moveFilms = (rules, size) => {
    if (rules.films === 'off') return;
    reels.forEach((reel, i) => {
      if (rules.films === 'chase' && i >= CHASERS) return;
      if (reel.away > 0) {
        reel.away -= STEP;
        return;
      }
      if (rules.films === 'chase') {
        // Better films chase harder. They wait until the first move.
        const pace = run.started && !run.won ? 70 + (reel.rating || 3) * 14 : 0;
        const dx = player.x - reel.x;
        const dy = player.y - size / 2 - reel.y;
        const far = Math.hypot(dx, dy) || 1;
        reel.vx += ((dx / far) * pace - reel.vx) * STEP * 1.5;
        reel.vy += ((dy / far) * pace - reel.vy) * STEP * 1.5;
        reel.x += reel.vx * STEP;
        reel.y += reel.vy * STEP;
      } else {
        reel.x += (reel.home.x - reel.x) * STEP * 2;
        reel.y += (reel.home.y + Math.sin(run.time * 1.5 + i * 2) * 14 - reel.y) * STEP * 3;
      }
      const touching =
        Math.abs(player.x - reel.x) < (size + FILM.w) / 2 - 4 && Math.abs(player.y - size / 2 - reel.y) < (size + FILM.h) / 2 - 4;
      if (!touching) return;
      if (rules.films === 'chase') {
        if (player.safe <= 0) hit();
      } else {
        player.boost = 3 + (reel.rating || 3);
        reel.away = 12;
        burst(reel.x, reel.y, colors.accent, 16);
      }
    });
  };

  const step = () => {
    const rules = getRules();
    const size = PLAYER * rules.player;
    if (run.started && !run.won) run.time += STEP;
    player.safe -= STEP;
    player.boost -= STEP;
    player.squash *= 0.93;

    const want = (keys.right - keys.left) * SPEED * rules.speed * (player.boost > 0 ? 1.3 : 1);
    if (want) {
      run.started = true;
      player.facing = Math.sign(want);
    }
    player.vx += (want - player.vx) * STEP * (player.on ? 14 : 8);
    player.x = Math.min(width - size / 2, Math.max(size / 2, player.x + player.vx * STEP));

    const feet = player.y;
    const over = (l) => player.x + size * 0.3 > l.left && player.x - size * 0.3 < l.right;
    if (player.on && !over(player.on)) {
      player.on = null;
      player.jumps = Math.max(player.jumps, 1);
    }
    if (!player.on) {
      player.vy = Math.min(player.vy + GRAVITY * rules.gravity * STEP, 1100);
      player.y += player.vy * STEP;
      if (player.vy >= 0) {
        // Ledges only catch you on the way down; jumping up passes through.
        const landed = ledges
          .filter((l) => (l.floor || (feet <= l.y && over(l))) && player.y >= l.y)
          .sort((a, b) => a.y - b.y)[0];
        if (landed) {
          player.squash = Math.min(0.3, player.vy / 2500);
          Object.assign(player, { y: landed.y, vy: 0, on: landed, jumps: 0 });
        }
      }
    }

    for (const c of coins) {
      if (c.taken || Math.hypot(c.x - player.x, c.y - (player.y - size / 2)) > size / 2 + COIN + 4) continue;
      c.taken = true;
      c.el.setAttribute('data-taken', '');
      burst(c.x, c.y, colors.accent, 8);
    }
    if (!run.won && coins.length && coins.every((c) => c.taken)) {
      run.won = true;
      for (let i = 0; i < 5; i += 1) burst(player.x + (i - 2) * 50, player.y - 60, i % 2 ? colors.text : colors.accent, 24);
    }
    moveFilms(rules, size);

    bits = bits.filter((b) => {
      b.life -= STEP;
      b.vy += 500 * STEP;
      b.x += b.vx * STEP;
      b.y += b.vy * STEP;
      return b.life > 0;
    });
  };

  const draw = () => {
    const rules = getRules();
    const size = PLAYER * rules.player;
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(0, -window.scrollY);

    ctx.strokeStyle = colors.muted;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 6]);
    ctx.beginPath();
    ctx.moveTo(0, ground);
    ctx.lineTo(width, ground);
    ctx.stroke();
    ctx.setLineDash([]);

    if (player.on && !player.on.floor) {
      ctx.fillStyle = colors.accent;
      ctx.fillRect(player.on.left, player.on.y, player.on.right - player.on.left, 2);
    }

    const spin = performance.now() / 300;
    coins.forEach((c, i) => {
      if (c.taken) return;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, Math.max(1.5, COIN * Math.abs(Math.cos(spin + i))), COIN, 0, 0, Math.PI * 2);
      ctx.fillStyle = colors.accent;
      ctx.fill();
      ctx.strokeStyle = colors.bg;
      ctx.stroke();
    });

    if (rules.films !== 'off') {
      for (const reel of rules.films === 'chase' ? reels.slice(0, CHASERS) : reels) {
        if (reel.away > 0) continue;
        const x = reel.x - FILM.w / 2;
        const y = reel.y - FILM.h / 2;
        ctx.fillStyle = colors.muted;
        ctx.fillRect(x, y, FILM.w, FILM.h);
        if (reel.img.complete && reel.img.naturalWidth) ctx.drawImage(reel.img, x, y, FILM.w, FILM.h);
        ctx.strokeStyle = rules.films === 'chase' ? colors.accent : colors.text;
        ctx.lineWidth = rules.films === 'chase' ? 2 : 1;
        ctx.strokeRect(x, y, FILM.w, FILM.h);
      }
    }

    for (const b of bits) {
      ctx.globalAlpha = Math.min(1, b.life * 2);
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x - 2, b.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;

    if (player.boost > 0) {
      ctx.beginPath();
      ctx.arc(player.x, player.y - size / 2, size * 0.75, 0, Math.PI * 2);
      ctx.strokeStyle = colors.accent;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // Blink while a hit cannot land again.
    ctx.globalAlpha = player.safe > 0 && Math.floor(player.safe * 10) % 2 ? 0.4 : 1;
    ctx.translate(player.x, player.y);
    ctx.rotate((player.vx / 1600) * (player.on ? 1 : 0.6));
    ctx.scale(player.facing * (1 + player.squash), 1 - player.squash);
    if (face.complete && face.naturalWidth) {
      // A rim, so the black ears show up on dark pages.
      ctx.strokeStyle = colors.muted;
      ctx.lineWidth = 2;
      for (const ear of [-0.273, 0.273]) {
        ctx.beginPath();
        ctx.arc(size * ear, -size * 0.81, size * 0.172, 0, Math.PI * 2);
        ctx.stroke();
      }
      // The face fills 64% of the icon's box; crop to it so feet meet the ledge.
      ctx.drawImage(face, 0.18 * face.naturalWidth, 0.2 * face.naturalHeight, 0.64 * face.naturalWidth, 0.66 * face.naturalHeight, -size / 2, -size, size, size);
    } else {
      ctx.fillStyle = colors.text;
      ctx.fillRect(-size / 2, -size, size, size);
    }
    ctx.restore();
  };

  let last = performance.now();
  let owed = 0;
  let frame;
  const loop = (now) => {
    owed += Math.min(0.05, (now - last) / 1000);
    last = now;
    for (; owed >= STEP; owed -= STEP) step();
    const limit = document.documentElement.scrollHeight - height;
    const goal = Math.max(0, Math.min(limit, player.y - height * 0.45));
    camera += (goal - camera) * 0.12;
    window.scrollTo(0, camera);
    draw();
    report();
    frame = requestAnimationFrame(loop);
  };

  const release = () => Object.assign(keys, { left: false, right: false });
  const watcher = new ResizeObserver(measure);

  const restart = () => {
    coins.forEach((c) => { c.taken = false; });
    marks();
    Object.assign(run, { time: 0, started: false, won: false });
    reels.forEach((r) => { r.away = 0; });
    reels.forEach(scatter);
    spawn();
  };

  measure();
  restart();
  watcher.observe(main);
  window.addEventListener('resize', measure);
  window.addEventListener('blur', release);
  frame = requestAnimationFrame(loop);

  return {
    measure,
    restart,
    jump,
    drop: () => {
      if (!player.on || player.on.floor) return;
      player.y += 1;
      player.on = null;
    },
    hold: (key, down) => { keys[key] = down; },
    destroy: () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('blur', release);
      main.querySelectorAll('[data-taken]').forEach((el) => el.removeAttribute('data-taken'));
    },
  };
};
