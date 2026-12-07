/* =========================================================
   Glass pane over "Projects". Click it and it shatters in 3D.

   How it works
   - The pane is drawn once onto an offscreen canvas (tint, reflections,
     the lock and the label).
   - On click, a radial fracture is generated from the impact point:
     jittered rays outward, crossed by irregular rings. Each cell between
     two rays and two rings becomes a shard (some quads split again into
     triangles so the pieces don't look like a grid).
   - Each shard is pre-rendered into its own small canvas, so the
     animation only draws ~60 small images per frame.
   - Cracks race out from the impact for ~0.2s, then the shards burst
     out in 3D (CSS perspective): they fly toward you, tumble and fall.
   - Keyboard: Enter/Space breaks it from the centre, then focus moves
     to the section heading. Reduced motion: the pane simply fades.
   ========================================================= */
(function () {
  const pane = document.querySelector('.glass-pane');
  if (!pane) return;
  const canvas = pane.querySelector('canvas');
  const ctx = canvas.getContext && canvas.getContext('2d');
  const heading = document.getElementById('projects-heading');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!ctx) { pane.classList.add('use-fallback'); }

  let W = 0, H = 0, dpr = 1, source = null, broken = false;

  // Until the glass breaks, the section is only as tall as the pane and
  // nothing behind it shows (or can be tabbed to).
  const section = pane.parentElement;
  section.classList.add('is-locked');

  /* ---------- drawing the intact pane ---------- */
  // colours and fonts come from the active theme (see styles.css)
  function theme() {
    const cs = getComputedStyle(document.documentElement);
    const v = n => cs.getPropertyValue(n).trim();
    return {
      a: v('--glass-a') || '#eee', b: v('--glass-b') || '#fff', c: v('--glass-c') || '#eee',
      ink: v('--glass-ink') || '#111', muted: v('--glass-muted') || '#555', kicker: v('--glass-kicker') || '#555',
      display: v('--font-display') || 'serif', body: v('--font-body') || 'sans-serif', label: v('--font-label') || 'sans-serif',
      weight: v('--display-weight') || '700'
    };
  }

  function drawGlass(c, w, h) {
    const g = c.createLinearGradient(0, 0, w, h);
    const T = theme();
    g.addColorStop(0, T.a);
    g.addColorStop(0.5, T.b);
    g.addColorStop(1, T.c);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);

    // frosted grain
    const grain = c.createImageData(160, 160);
    for (let i = 0; i < grain.data.length; i += 4) {
      const v = Math.random() * 255;
      grain.data[i] = grain.data[i + 1] = grain.data[i + 2] = v;
      grain.data[i + 3] = 10;
    }
    const tile = document.createElement('canvas');
    tile.width = tile.height = 160;
    tile.getContext('2d').putImageData(grain, 0, 0);
    c.fillStyle = c.createPattern(tile, 'repeat');
    c.fillRect(0, 0, w, h);

    // two diagonal reflections
    c.save();
    const band = (x, width, a) => {
      const bg = c.createLinearGradient(x, 0, x + width, 0);
      bg.addColorStop(0, 'rgba(255,255,255,0)');
      bg.addColorStop(0.5, `rgba(255,255,255,${a})`);
      bg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = bg;
      c.beginPath();
      c.moveTo(x, 0); c.lineTo(x + width, 0);
      c.lineTo(x + width - h * 0.55, h); c.lineTo(x - h * 0.55, h);
      c.closePath(); c.fill();
    };
    band(w * 0.18, w * 0.16, 0.55);
    band(w * 0.38, w * 0.05, 0.45);
    band(w * 0.82, w * 0.09, 0.35);
    c.restore();

    // bevel: light top edge, soft shadow bottom edge
    c.fillStyle = 'rgba(255,255,255,0.9)';
    c.fillRect(0, 0, w, 2);
    const sh = c.createLinearGradient(0, h - 40, 0, h);
    sh.addColorStop(0, 'rgba(44,56,51,0)');
    sh.addColorStop(1, 'rgba(44,56,51,0.10)');
    c.fillStyle = sh;
    c.fillRect(0, h - 40, w, 40);

    // corner mounts
    const pad = Math.min(36, w * 0.05);
    [[pad, pad], [w - pad, pad], [pad, h - pad], [w - pad, h - pad]].forEach(([x, y]) => {
      c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2);
      c.fillStyle = 'rgba(255,255,255,0.85)'; c.fill();
      c.strokeStyle = 'rgba(21,21,21,0.18)'; c.lineWidth = 1; c.stroke();
      c.beginPath(); c.moveTo(x - 3.5, y); c.lineTo(x + 3.5, y);
      c.strokeStyle = 'rgba(21,21,21,0.35)'; c.stroke();
    });

    // label
    const cx = w / 2, cy = h / 2;
    const big = Math.max(40, Math.min(110, w * 0.085));
    c.fillStyle = T.ink;
    c.textAlign = 'center';
    c.textBaseline = 'middle';

    c.font = `${T.weight} ${big}px ${T.display}`;
    c.fillText('Show projects', cx, cy - big * 0.2, w * 0.9);
    c.font = `500 ${Math.max(15, big * 0.2)}px ${T.body}`;
    c.fillStyle = T.muted;
    c.fillText('Click anywhere to break the glass.', cx, cy + big * 0.62, w * 0.9);
    c.font = `700 ${12}px ${T.label}`;
    c.fillStyle = T.kicker;
    if ('letterSpacing' in c) c.letterSpacing = '3px';
    c.fillText('03 / PROJECTS', cx, cy + big * 1.25);
    if ('letterSpacing' in c) c.letterSpacing = '0px';
  }

  function sizeCanvas(h) {
    const r = pane.getBoundingClientRect();
    W = r.width; H = h || r.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function paintIntact() {
    if (broken || !ctx) return;
    sizeCanvas();
    source = document.createElement('canvas');
    source.width = canvas.width; source.height = canvas.height;
    const s = source.getContext('2d');
    s.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawGlass(s, W, H);
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(source, 0, 0, W, H);
  }

  /* ---------- fracture ---------- */
  function fracture(ix, iy) {
    const small = W < 700;
    const rays = small ? 13 : 19;
    const rings = small ? 5 : 6;
    const maxR = Math.hypot(Math.max(ix, W - ix), Math.max(iy, H - iy)) * 1.08;
    const base = Math.random() * Math.PI * 2;
    const step = (Math.PI * 2) / rays;

    const angles = [];
    for (let i = 0; i < rays; i++) angles.push(base + i * step + (Math.random() - 0.5) * step * 0.55);

    // pts[i][k]: point on ray i at ring k (ring 0 is the impact)
    const pts = angles.map(a => {
      const row = [[ix, iy]];
      for (let k = 1; k <= rings; k++) {
        const t = Math.pow(k / rings, 1.7);
        const r = k === rings ? maxR * 1.25 : maxR * t * (0.8 + Math.random() * 0.35);
        row.push([ix + Math.cos(a) * r, iy + Math.sin(a) * r]);
      }
      return row;
    });

    const shards = [];
    for (let i = 0; i < rays; i++) {
      const j = (i + 1) % rays;
      for (let k = 0; k < rings; k++) {
        if (k === 0) { shards.push([pts[i][0], pts[i][1], pts[j][1]]); continue; }
        const quad = [pts[i][k], pts[i][k + 1], pts[j][k + 1], pts[j][k]];
        if (Math.random() < 0.45) {
          shards.push([quad[0], quad[1], quad[2]], [quad[0], quad[2], quad[3]]);
        } else {
          shards.push(quad);
        }
      }
    }
    return { shards, maxR };
  }

  function prerender(poly) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    poly.forEach(([x, y]) => { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); });
    minX = Math.max(0, Math.floor(minX)); minY = Math.max(0, Math.floor(minY));
    maxX = Math.min(W, Math.ceil(maxX)); maxY = Math.min(H, Math.ceil(maxY));
    const bw = maxX - minX, bh = maxY - minY;
    if (bw < 2 || bh < 2) return null;

    const c = document.createElement('canvas');
    c.width = Math.ceil(bw * dpr); c.height = Math.ceil(bh * dpr);
    const x = c.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, -minX * dpr, -minY * dpr);
    x.beginPath();
    poly.forEach(([px, py], n) => (n ? x.lineTo(px, py) : x.moveTo(px, py)));
    x.closePath();
    x.save(); x.clip();
    x.drawImage(source, 0, 0, W, H);
    x.restore();
    // lit edge
    x.lineWidth = 1.4; x.strokeStyle = 'rgba(255,255,255,0.95)'; x.stroke();
    x.lineWidth = 0.6; x.strokeStyle = 'rgba(15,15,16,0.25)'; x.stroke();

    let cx = 0, cy = 0;
    poly.forEach(([px, py]) => { cx += px; cy += py; });
    cx /= poly.length; cy /= poly.length;
    return { canvas: c, x: minX, y: minY, w: bw, h: bh, cx, cy, poly };
  }

  // the tinted edge of the glass, same outline as the shard
  function edgeLayer(s, shade, alpha) {
    const c = document.createElement('canvas');
    c.width = s.canvas.width; c.height = s.canvas.height;
    const x = c.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, -s.x * dpr, -s.y * dpr);
    x.beginPath();
    s.poly.forEach(([px, py], n) => (n ? x.lineTo(px, py) : x.moveTo(px, py)));
    x.closePath();
    const g = x.createLinearGradient(s.x, s.y, s.x + s.w, s.y + s.h);
    const k = v => Math.round(v * shade);
    g.addColorStop(0, `rgba(${k(205)},${k(238)},${k(232)},${alpha})`);
    g.addColorStop(0.5, `rgba(${k(170)},${k(220)},${k(212)},${alpha})`);
    g.addColorStop(1, `rgba(${k(214)},${k(240)},${k(236)},${alpha})`);
    x.fillStyle = g; x.fill();
    x.lineWidth = 1.2; x.strokeStyle = 'rgba(255,255,255,0.7)'; x.stroke();
    return c;
  }

  /* ---------- what's behind the glass ----------
     As the shards fly, the Projects heading rises letter by letter out of a
     mask and the cards behind the pane float up into place, one after another. */
  function revealProjects() {
    const sec = pane.parentElement;
    const limit = pane.getBoundingClientRect().bottom + 40;
    const ease = 'cubic-bezier(.16,1,.3,1)';
    const h2 = heading && heading.querySelector('h2');
    if (h2 && !h2.querySelector('.ch') && h2.animate) {
      const text = h2.textContent;
      h2.setAttribute('aria-label', text);
      h2.innerHTML = '<span class="ch-mask" aria-hidden="true">' +
        [...text].map(ch => `<span class="ch">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('') + '</span>';
      h2.querySelectorAll('.ch').forEach((el, i) => el.animate(
        [{ transform: 'translateY(110%) rotate(6deg)' }, { transform: 'none' }],
        { duration: 1100, delay: 320 + i * 45, easing: ease, fill: 'backwards' }));
    }
    const items = [...sec.querySelectorAll('.section-kicker, .section-intro, .work')]
      .filter(el => !pane.contains(el) && el.getBoundingClientRect().top < limit);
    items.forEach((el, i) => el.animate && el.animate(
      [{ opacity: 0, transform: 'translateY(80px) scale(.95)', filter: 'blur(12px)' },
       { opacity: 1, transform: 'none', filter: 'blur(0)' }],
      { duration: 1200, delay: 380 + i * 150, easing: ease, fill: 'backwards' }));
  }

  /* ---------- sound: a short synthesised glass break ----------
     Made on the fly with Web Audio (no audio file): a sharp filtered-noise
     crack, then a scatter of tiny high "tinkles" as pieces land. Only plays
     because the visitor clicked; kept quiet. */
  function glassSound() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ac = new AC();
      const now = ac.currentTime;
      const master = ac.createGain();
      master.gain.value = 0.32;
      master.connect(ac.destination);

      // crack: white noise, high-passed, very fast decay
      const len = Math.floor(ac.sampleRate * 0.35);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 5);
      const noise = ac.createBufferSource();
      noise.buffer = buf;
      const hp = ac.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 2200;
      const ng = ac.createGain();
      ng.gain.setValueAtTime(0.9, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      noise.connect(hp).connect(ng).connect(master);
      noise.start(now);

      // low thump of the impact
      const th = ac.createOscillator(), tg = ac.createGain();
      th.type = 'sine';
      th.frequency.setValueAtTime(140, now);
      th.frequency.exponentialRampToValueAtTime(45, now + 0.12);
      tg.gain.setValueAtTime(0.5, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      th.connect(tg).connect(master);
      th.start(now); th.stop(now + 0.2);

      // tinkles: little glassy pings scattered over ~0.9s
      for (let i = 0; i < 16; i++) {
        const t = now + 0.04 + Math.pow(Math.random(), 1.6) * 0.9;
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine';
        o.frequency.value = 2600 + Math.random() * 4200;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.06 + Math.random() * 0.08, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08 + Math.random() * 0.18);
        o.connect(g).connect(master);
        o.start(t); o.stop(t + 0.3);
      }
      setTimeout(() => ac.close && ac.close(), 1800);
    } catch (e) { /* sound is optional */ }
  }

  /* ---------- break (3D) ----------
     1. Impact: a white flash, a shockwave ring and a jolt of the pane.
     2. Cracks race out from the impact on the flat canvas.
     3. Every shard becomes its own element inside a CSS 3D scene. For a
        split second they only lift off the surface (slow motion), then they
        burst: the ones nearest the impact fly toward you and tumble, the
        outer ones tip over and drop with gravity.
     4. Each shard is lit by the angle it faces you, so it flashes as it
        turns, and a spray of tiny glass dust sparkles out of the impact. */
  function shatter(ix, iy, fromKeyboard) {
    if (broken) return;
    broken = true;
    section.classList.remove('is-locked');
    pane.setAttribute('aria-hidden', 'true');
    pane.tabIndex = -1;
    const done = () => {
      pane.remove();
      if (fromKeyboard && heading) heading.focus({ preventScroll: false });
    };

    if (reduceMotion || !ctx || !source) {
      pane.classList.add('fade-out');
      setTimeout(done, 520);
      return;
    }

    glassSound();
    const { shards: polys, maxR } = fracture(ix, iy);
    const pieces = polys.map(prerender).filter(Boolean);

    // impact: jolt, flash and shockwave
    if (pane.animate) pane.animate([
      { transform: 'translate(0,0)' }, { transform: 'translate(-9px,6px)' },
      { transform: 'translate(7px,-5px)' }, { transform: 'translate(-4px,3px)' },
      { transform: 'translate(2px,-1px)' }, { transform: 'translate(0,0)' }
    ], { duration: 320, easing: 'ease-out' });
    const wave = document.createElement('span');
    wave.className = 'shock';
    wave.style.left = `${ix}px`; wave.style.top = `${iy}px`;
    pane.appendChild(wave);

    function drawCracks(p) {
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(source, 0, 0, W, H);
      ctx.save();
      ctx.lineJoin = 'round';
      pieces.forEach(s => {
        const dist = Math.hypot(s.cx - ix, s.cy - iy);
        if (dist > maxR * p) return;
        ctx.beginPath();
        s.poly.forEach(([px, py], n) => (n ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.closePath();
        ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.strokeStyle = 'rgba(15,15,16,0.22)'; ctx.lineWidth = 0.7; ctx.stroke();
      });
      ctx.restore();
      const glow = ctx.createRadialGradient(ix, iy, 0, ix, iy, 110);
      glow.addColorStop(0, `rgba(255,255,255,${1 - p * 0.3})`);
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(ix - 110, iy - 110, 220, 220);
    }

    const CRACK = 0.22;
    const t0 = performance.now();
    (function crack(now) {
      const p = Math.min(1, (now - t0) / 1000 / CRACK);
      drawCracks(1 - Math.pow(1 - p, 3));
      if (p < 1) requestAnimationFrame(crack); else explode();
    })(t0);

    function explode() {
      const stage = document.createElement('div');
      stage.className = 'shard-stage';
      stage.style.perspectiveOrigin = `${ix}px ${iy}px`;

      pieces.forEach(s => {
        // a shard is a little 3D slab: the glass face on top, and two
        // tinted layers behind it, so you see the thick green-blue edge of
        // real glass whenever a piece turns.
        const el = document.createElement('div');
        el.className = 'shard3d';
        el.style.cssText = `left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px;transform-origin:${s.cx - s.x}px ${s.cy - s.y}px`;
        const T = Math.max(4, Math.min(10, Math.sqrt(s.w * s.h) / 16));
        s.layers = [];
        [[-T, 0.95, 0.45], [-T * 0.5, 0.8, 0.8]].forEach(([z, shade, alpha]) => {
          const edge = edgeLayer(s, shade, alpha);
          edge.style.transform = `translateZ(${z.toFixed(1)}px)`;
          el.appendChild(edge); s.layers.push(edge);
        });
        s.canvas.style.transform = 'translateZ(0)';
        el.appendChild(s.canvas); s.layers.push(s.canvas);
        s.front = s.canvas;
        stage.appendChild(el);
        const dx = s.cx - ix, dy = s.cy - iy, dist = Math.hypot(dx, dy) || 1;
        const near = 1 - Math.min(1, dist / maxR);
        s.el = el;
        s.near = near;
        s.delay = (dist / maxR) * 0.22 + Math.random() * 0.05;
        s.lift = 18 + 60 * near + Math.random() * 20;            // first pop off the surface
        s.vx = (dx / dist) * (120 + 460 * near) + (Math.random() - 0.5) * 100;
        s.vy = (dy / dist) * (80 + 300 * near) - 200 * near - Math.random() * 100;
        s.vz = 200 + 1000 * near + Math.random() * 300;          // toward the viewer
        s.rx = (Math.random() - 0.5) * 700 * (0.35 + near);      // tumble, degrees per second
        s.ry = (Math.random() - 0.5) * 700 * (0.35 + near);
        s.rz = (Math.random() - 0.5) * 300;
      });

      // glass dust: tiny bright splinters from the impact
      const dust = [];
      const nDust = W < 700 ? 40 : 80;
      for (let i = 0; i < nDust; i++) {
        const el = document.createElement('i');
        el.className = 'dust';
        const sz = 3 + Math.random() * 9;
        el.style.cssText = `left:${ix}px;top:${iy}px;width:${sz}px;height:${sz * (0.5 + Math.random())}px`;
        stage.appendChild(el);
        const a = Math.random() * Math.PI * 2, sp = 300 + Math.random() * 900;
        dust.push({
          el, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8 - 250,
          vz: 300 + Math.random() * 1200, r: (Math.random() - 0.5) * 1400, life: 0.5 + Math.random() * 0.6
        });
      }

      pane.appendChild(stage);
      revealProjects();
      canvas.style.visibility = 'hidden';
      pane.style.pointerEvents = 'none';

      // slow motion for the first moment, then real speed
      const SLOW = 0.22, SLOW_RATE = 0.28;
      const warp = t => (t < SLOW ? t * SLOW_RATE : SLOW * SLOW_RATE + (t - SLOW));

      const G = 1450, ZDRAG = 520, t1 = performance.now();
      (function tick(now) {
        const real = (now - t1) / 1000;
        const t = warp(real);
        let alive = 0;
        pieces.forEach(s => {
          const lt = Math.max(0, t - s.delay * 0.5);
          // pop: shards first lift a little off the pane, then the burst takes over
          const pop = s.lift * Math.min(1, lt / 0.05);
          const x = s.vx * lt;
          const y = s.vy * lt + 0.5 * G * lt * lt;
          const z = Math.min(620, pop + s.vz * lt - 0.5 * ZDRAG * lt * lt);
          const rx = s.rx * lt, ry = s.ry * lt, rz = s.rz * lt;
          const a = Math.max(0, 1 - Math.max(0, lt - 0.95) / 0.7);
          if (a > 0) alive++;
          const face = Math.abs(Math.cos(rx * Math.PI / 180) * Math.cos(ry * Math.PI / 180));
          const glint = Math.pow(1 - face, 5) * 1.1;
          s.el.style.transform = `translate3d(${x}px,${y}px,${z}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)`;
          const op = (a * 0.92).toFixed(3);
          s.layers.forEach(l => { l.style.opacity = op; });
          s.front.style.filter = `brightness(${(0.78 + 0.28 * face + glint).toFixed(3)})`;
        });
        dust.forEach(p => {
          const k = Math.min(1, t / p.life);
          const x = p.vx * t, y = p.vy * t + 0.5 * G * t * t, z = p.vz * t;
          p.el.style.transform = `translate3d(${x}px,${y}px,${z}px) rotate(${p.r * t}deg)`;
          p.el.style.opacity = (1 - k).toFixed(3);
        });
        if (alive > 0 && real < 3.4) requestAnimationFrame(tick);
        else done();
      })(t1);
    }
  }

  /* ---------- events ---------- */
  pane.addEventListener('click', e => {
    const fromKeyboard = e.detail === 0;
    const r = pane.getBoundingClientRect();
    const x = fromKeyboard ? r.width / 2 : e.clientX - r.left;
    const y = fromKeyboard ? r.height / 2 : e.clientY - r.top;
    shatter(x, y, fromKeyboard);
  });

  // draw once fonts are ready so the label uses the real typefaces
  const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  if (ctx) {
    paintIntact();
    ready.then(paintIntact);
    let t;
    new ResizeObserver(() => { clearTimeout(t); t = setTimeout(paintIntact, 120); }).observe(pane);
  }

  // exposed for the case where someone deep-links into a project
  window.breakGlass = () => {
    const r = pane.getBoundingClientRect();
    shatter(r.width / 2, r.height / 2, false);
  };
})();
