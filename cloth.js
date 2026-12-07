/* =========================================================
   Silk cloth for the hero.

   How it works
   - Physics: Verlet integration with distance constraints solved by
     repeated relaxation (Thomas Jakobsen, "Advanced Character Physics",
     2001). Positions only, no velocities stored, so it stays stable.
   - The top row is pinned slightly narrower than the cloth's natural
     width, so the fabric gathers into soft vertical folds on its own.
   - Rendering: one WebGL draw call. Normals are computed on the CPU each
     frame; the fragment shader adds a soft diffuse light, a narrow
     specular highlight and a lilac sheen at grazing angles, which is
     what makes it read as silk instead of paper.
   - Interaction: hovering pulls the fabric along with the pointer and
     lifts it slightly toward you; pressing and dragging grabs it.
   - Cost: ~1,100 particles, paused when the hero is off-screen or the
     tab is hidden. Reduced motion: one settled, still frame.
   ========================================================= */
(function () {
  const hero = document.querySelector('.hero');
  const canvas = hero && hero.querySelector('.cloth');
  if (!canvas) return;

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) { hero.classList.add('no-cloth'); return; }

  /* ---------- shaders ---------- */
  const VS = `
    attribute vec3 aPos; attribute vec3 aNor; attribute vec2 aUv;
    uniform vec2 uRes;
    varying vec3 vN; varying vec2 vUv;
    void main() {
      float persp = 1400.0 / (1400.0 - aPos.z);
      vec2 c = uRes * 0.5;
      vec2 p = c + (aPos.xy - c) * persp;
      vec2 clip = p / uRes * 2.0 - 1.0;
      gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
      vN = aNor; vUv = aUv;
    }`;
  const FS = `
    precision mediump float;
    varying vec3 vN; varying vec2 vUv;
    uniform float uAlpha;
    void main() {
      vec3 n = normalize(vN);
      vec3 lilac = vec3(0.925, 0.933, 0.945);
      vec3 blush = vec3(1.0, 1.0, 1.0);
      vec3 mint  = vec3(0.988, 0.910, 0.937);
      vec3 base = mix(lilac, blush, smoothstep(0.05, 0.65, vUv.x));
      base = mix(base, mint, smoothstep(0.55, 1.05, vUv.x * 0.65 + vUv.y * 0.55));

      vec3 L = normalize(vec3(-0.45, -0.55, 0.70));
      vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
      float diff = clamp(dot(n, L), 0.0, 1.0);
      float spec = pow(clamp(dot(n, H), 0.0, 1.0), 70.0);
      float sheen = pow(1.0 - clamp(n.z, 0.0, 1.0), 1.5);

      vec3 col = base * (0.83 + 0.19 * diff)
               + vec3(1.0) * spec * 0.32
               + vec3(0.90, 0.22, 0.48) * sheen * 0.06;
      col = max(col, base * 0.84);                       // never too dark behind text
      col *= 1.0 - smoothstep(0.975, 1.0, vUv.y) * 0.06;  // a hint of a hem
      gl_FragColor = vec4(col * uAlpha, uAlpha);
    }`;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link failed');
  } catch (err) {
    hero.classList.add('no-cloth');
    return;
  }
  gl.useProgram(prog);
  const loc = {
    pos: gl.getAttribLocation(prog, 'aPos'),
    nor: gl.getAttribLocation(prog, 'aNor'),
    uv: gl.getAttribLocation(prog, 'aUv'),
    res: gl.getUniformLocation(prog, 'uRes'),
    alpha: gl.getUniformLocation(prog, 'uAlpha')
  };
  const bufPos = gl.createBuffer(), bufNor = gl.createBuffer(), bufUv = gl.createBuffer(), bufIdx = gl.createBuffer();
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  /* ---------- simulation state ---------- */
  let W = 0, H = 0, COLS = 0, ROWS = 0, N = 0;
  let pos, prev, nor, pinned, cons, consRest, consStiff, indexCount = 0;
  const GRAVITY = 1400;     // px / s²
  const DAMPING = 0.986;
  const ITER = 5;
  const STEP = 1 / 60;

  function build() {
    const rect = hero.getBoundingClientRect();
    W = Math.max(320, rect.width);
    H = Math.max(400, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);

    const narrow = W < 760;
    COLS = narrow ? 24 : 42;
    ROWS = narrow ? 30 : 26;
    N = COLS * ROWS;

    const clothW = W * 1.08, clothH = H * 0.94;
    const x0 = -W * 0.04, y0 = -12;
    const dx = clothW / (COLS - 1), dy = clothH / (ROWS - 1);
    const cx = W / 2;

    pos = new Float32Array(N * 3);
    prev = new Float32Array(N * 3);
    nor = new Float32Array(N * 3);
    pinned = new Uint8Array(N);
    const uv = new Float32Array(N * 2);

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c;
        let x = x0 + c * dx;
        const y = y0 + r * dy;
        // a few seeded folds so the gathering starts in a pleasing rhythm
        const z = Math.sin((c / (COLS - 1)) * Math.PI * 6.0) * 14 * (r / (ROWS - 1));
        if (r === 0) { x = cx + (x - cx) * 0.92; pinned[i] = 1; }
        pos.set([x, y, z], i * 3);
        prev.set([x, y, z], i * 3);
        uv[i * 2] = c / (COLS - 1);
        uv[i * 2 + 1] = r / (ROWS - 1);
      }
    }

    // constraints: structural (1 apart) and bending (2 apart, softer)
    const list = [];
    const add = (a, b, rest, k) => list.push(a, b, rest, k);
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c;
        if (c < COLS - 1) add(i, i + 1, dx, 1);
        if (r < ROWS - 1) add(i, i + COLS, dy, 1);
        if (c < COLS - 2) add(i, i + 2, dx * 2, 0.35);
        if (r < ROWS - 2) add(i, i + COLS * 2, dy * 2, 0.35);
      }
    }
    const m = list.length / 4;
    cons = new Uint16Array(m * 2);
    consRest = new Float32Array(m);
    consStiff = new Float32Array(m);
    for (let k = 0; k < m; k++) {
      cons[k * 2] = list[k * 4];
      cons[k * 2 + 1] = list[k * 4 + 1];
      consRest[k] = list[k * 4 + 2];
      consStiff[k] = list[k * 4 + 3];
    }

    // triangles
    const idx = new Uint16Array((COLS - 1) * (ROWS - 1) * 6);
    let p = 0;
    for (let r = 0; r < ROWS - 1; r++) {
      for (let c = 0; c < COLS - 1; c++) {
        const a = r * COLS + c, b = a + 1, d = a + COLS, e = d + 1;
        idx[p++] = a; idx[p++] = d; idx[p++] = b;
        idx[p++] = b; idx[p++] = d; idx[p++] = e;
      }
    }
    indexCount = idx.length;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufIdx);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufUv);
    gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);

    // let it settle so it appears already hanging, not falling
    for (let s = 0; s < 150; s++) step(s * STEP, false);
  }

  /* ---------- pointer ---------- */
  const pointer = { x: 0, y: 0, vx: 0, vy: 0, active: false, lastMove: 0 };
  let grabbed = -1;

  function local(e) {
    const r = hero.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  function moveTo(x, y) {
    pointer.vx += (x - pointer.x);
    pointer.vy += (y - pointer.y);
    pointer.x = x; pointer.y = y;
    pointer.active = true;
    pointer.lastMove = performance.now();
  }
  function isUi(target) { return target.closest('a, button, input, textarea, label'); }

  if (!reduceMotion) {
    hero.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return; // touch handled below, so scrolling stays native
      const [x, y] = local(e);
      if (!pointer.active) { pointer.x = x; pointer.y = y; }
      moveTo(x, y);
    });
    hero.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') pointer.active = false; });
    hero.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || isUi(e.target)) return;
      const [x, y] = local(e);
      let best = -1, bestD = 70 * 70;
      for (let i = 0; i < N; i++) {
        if (pinned[i]) continue;
        const ddx = pos[i * 3] - x, ddy = pos[i * 3 + 1] - y, d = ddx * ddx + ddy * ddy;
        if (d < bestD) { bestD = d; best = i; }
      }
      if (best >= 0) {
        grabbed = best;
        hero.setPointerCapture(e.pointerId);
        hero.classList.add('is-grabbing');
        e.preventDefault();
      }
    });
    const release = () => { grabbed = -1; hero.classList.remove('is-grabbing'); };
    hero.addEventListener('pointerup', release);
    hero.addEventListener('pointercancel', release);

    // touch: a gentle ripple that follows the finger, without blocking scroll
    hero.addEventListener('touchstart', e => {
      const t = e.touches[0]; if (!t) return;
      const [x, y] = local(t);
      pointer.x = x; pointer.y = y; pointer.vx = 0; pointer.vy = 0;
      moveTo(x, y);
    }, { passive: true });
    hero.addEventListener('touchmove', e => {
      const t = e.touches[0]; if (!t) return;
      const [x, y] = local(t);
      moveTo(x, y);
    }, { passive: true });
    hero.addEventListener('touchend', () => { pointer.active = false; }, { passive: true });
  }

  /* ---------- physics step ---------- */
  function step(time, interactive) {
    const dt2 = STEP * STEP;
    const R = W < 760 ? 120 : 170;
    const R2 = R * R;
    const pvx = interactive ? pointer.vx : 0, pvy = interactive ? pointer.vy : 0;
    const influence = interactive && pointer.active && grabbed < 0;

    for (let i = 0; i < N; i++) {
      if (pinned[i]) continue;
      const ix = i * 3;
      const x = pos[ix], y = pos[ix + 1], z = pos[ix + 2];
      let vx = (x - prev[ix]) * DAMPING;
      let vy = (y - prev[ix + 1]) * DAMPING;
      let vz = (z - prev[ix + 2]) * DAMPING;
      prev[ix] = x; prev[ix + 1] = y; prev[ix + 2] = z;

      // idle breeze: tiny, so the silk never looks frozen
      const r = (i / COLS) | 0, c = i % COLS;
      const breeze = Math.sin(time * 0.9 + c * 0.33 + r * 0.12) * 26 * (r / ROWS);

      let nx = x + vx;
      let ny = y + vy + GRAVITY * dt2;
      let nz = z + vz + breeze * dt2;

      if (influence) {
        const ddx = x - pointer.x, ddy = y - pointer.y, d2 = ddx * ddx + ddy * ddy;
        if (d2 < R2) {
          const f = 1 - Math.sqrt(d2) / R;
          const f2 = f * f;
          nx += pvx * f2 * 0.16;   // drag the fabric along with the cursor
          ny += pvy * f2 * 0.16;
          nz += (46 - nz) * f2 * 0.06; // lift it softly toward you
        }
      }
      pos[ix] = nx; pos[ix + 1] = ny; pos[ix + 2] = Math.max(-110, Math.min(110, nz));
    }

    if (interactive && grabbed >= 0) {
      const g = grabbed * 3;
      pos[g] = pointer.x; pos[g + 1] = pointer.y; pos[g + 2] = 36;
      prev[g] = pos[g]; prev[g + 1] = pos[g + 1]; prev[g + 2] = pos[g + 2];
    }

    // relaxation
    const m = consRest.length;
    for (let it = 0; it < ITER; it++) {
      for (let k = 0; k < m; k++) {
        const a = cons[k * 2], b = cons[k * 2 + 1];
        const ia = a * 3, ib = b * 3;
        const dx = pos[ib] - pos[ia], dy = pos[ib + 1] - pos[ia + 1], dz = pos[ib + 2] - pos[ia + 2];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.0001;
        const diff = (d - consRest[k]) / d * consStiff[k];
        const pa = pinned[a] || a === grabbed, pb = pinned[b] || b === grabbed;
        if (pa && pb) continue;
        const wa = pa ? 0 : (pb ? 1 : 0.5), wb = pb ? 0 : (pa ? 1 : 0.5);
        pos[ia] += dx * diff * wa; pos[ia + 1] += dy * diff * wa; pos[ia + 2] += dz * diff * wa;
        pos[ib] -= dx * diff * wb; pos[ib + 1] -= dy * diff * wb; pos[ib + 2] -= dz * diff * wb;
      }
    }
    if (interactive) { pointer.vx *= 0.5; pointer.vy *= 0.5; }
  }

  /* ---------- render ---------- */
  function computeNormals() {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c;
        const l = r * COLS + Math.max(0, c - 1), rr = r * COLS + Math.min(COLS - 1, c + 1);
        const u = Math.max(0, r - 1) * COLS + c, d = Math.min(ROWS - 1, r + 1) * COLS + c;
        const tx = pos[rr * 3] - pos[l * 3], ty = pos[rr * 3 + 1] - pos[l * 3 + 1], tz = pos[rr * 3 + 2] - pos[l * 3 + 2];
        const sx = pos[d * 3] - pos[u * 3], sy = pos[d * 3 + 1] - pos[u * 3 + 1], sz = pos[d * 3 + 2] - pos[u * 3 + 2];
        let nx = ty * sz - tz * sy, ny = tz * sx - tx * sz, nz = tx * sy - ty * sx;
        const len = Math.hypot(nx, ny, nz) || 1;
        nor[i * 3] = nx / len; nor[i * 3 + 1] = ny / len; nor[i * 3 + 2] = nz / len;
      }
    }
  }

  let alpha = reduceMotion ? 1 : 0;
  function render() {
    computeNormals();
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(loc.res, W, H);
    gl.uniform1f(loc.alpha, alpha);

    gl.bindBuffer(gl.ARRAY_BUFFER, bufPos);
    gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(loc.pos);
    gl.vertexAttribPointer(loc.pos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, bufNor);
    gl.bufferData(gl.ARRAY_BUFFER, nor, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(loc.nor);
    gl.vertexAttribPointer(loc.nor, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, bufUv);
    gl.enableVertexAttribArray(loc.uv);
    gl.vertexAttribPointer(loc.uv, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufIdx);
    gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
  }

  /* ---------- loop ---------- */
  let visible = true, raf = 0, last = 0, acc = 0, simTime = 0;
  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 3) { simTime += STEP; step(simTime, true); acc -= STEP; steps++; }
    if (steps === 3) acc = 0;
    if (alpha < 1) alpha = Math.min(1, alpha + dt * 1.6);
    render();
    raf = requestAnimationFrame(frame);
  }
  function start() { if (!raf && !reduceMotion) { last = 0; raf = requestAnimationFrame(frame); } }

  build();
  render();

  if (!reduceMotion) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
    }).observe(hero);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
    start();
  }

  let resizeTimer;
  let lastWidth = hero.getBoundingClientRect().width;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const w = hero.getBoundingClientRect().width;
      // ignore the height-only resizes mobile browsers fire while scrolling
      if (Math.abs(w - lastWidth) < 2 && W > 0) return;
      lastWidth = w;
      build();
      render();
    }, 150);
  });

  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; hero.classList.add('no-cloth'); });
})();
