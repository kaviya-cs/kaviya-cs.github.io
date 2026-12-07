/* =========================================================
   Page behaviour: navigation, reveals, project rendering,
   case studies, certificates, contact popup.
   Content lives in data.js.
   ========================================================= */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isLocal = location.protocol === 'file:' || ['localhost', '127.0.0.1', ''].includes(location.hostname);
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SITE = window.SITE || { projects: [], more: [], certs: [], moments: [] };

  const isTodo = s => typeof s === 'string' && s.trim().startsWith('TODO');
  const isLink = s => typeof s === 'string' && /^https?:\/\//.test(s);
  // TODO text shows as a yellow note locally and disappears on the live site
  const txt = s => (isTodo(s) ? (isLocal ? `<span class="todo">${esc(s)}</span>` : '') : esc(s));
  const keep = s => !isTodo(s) || isLocal;

  function loadImage(src) {
    return new Promise(resolve => {
      if (!src) return resolve(null);
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  /* ---------- header + nav (original behaviour) ---------- */
  const header = $('.site-header');
  const navToggle = $('.nav-toggle');
  const navLinks = $('.nav-links');
  addEventListener('scroll', () => header.classList.toggle('scrolled', scrollY > 20), { passive: true });
  navToggle.addEventListener('click', () => {
    const open = navLinks.classList.toggle('open');
    navToggle.classList.toggle('active', open);
    navToggle.setAttribute('aria-expanded', String(open));
  });
  $$('a', navLinks).forEach(link => link.addEventListener('click', () => {
    navLinks.classList.remove('open');
    navToggle.classList.remove('active');
    navToggle.setAttribute('aria-expanded', 'false');
  }));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && navLinks.classList.contains('open')) navToggle.click();
  });

  // highlight the section you're in
  const navMap = new Map($$('a[href^="#"]', navLinks).map(a => [a.getAttribute('href').slice(1), a]));

  /* ---------- reveal on scroll (original behaviour) ---------- */
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('visible'); revealObserver.unobserve(entry.target); }
    });
  }, { threshold: 0.12 });
  function watchReveals(root = document) { $$('.reveal:not(.visible)', root).forEach(el => revealObserver.observe(el)); }

  /* ---------- hero: typed headline ---------- */
  const typed = $('[data-typed]');
  if (typed) {
    const parts = [...typed.children];                 // plain span, then serif span
    const full = parts.map(el => el.textContent);
    if (!reduceMotion) {
      parts.forEach(el => { el.textContent = ''; });
      typed.classList.add('is-typing');
      let part = 0, ch = 0;
      const tick = () => {
        if (part >= parts.length) { typed.classList.remove('is-typing'); typed.classList.add('is-done'); return; }
        parts[part].textContent = full[part].slice(0, ++ch);
        if (ch >= full[part].length) { part++; ch = 0; }
        setTimeout(tick, 45 + Math.random() * 55);
      };
      setTimeout(tick, 500);
    }
  }

  /* ---------- selected work ---------- */
  const TONES = ['#3a1d2a', '#26262b', '#2f1a24', '#1f2a24', '#2a2230'];
  const workList = $('[data-work]');
  const pad = n => String(n).padStart(2, '0');

  SITE.projects.forEach((p, i) => {
    const li = document.createElement('li');
    li.className = `work reveal${i >= 2 ? ' compact' : ''}`;
    li.style.setProperty('--tone', TONES[i % TONES.length]);
    const links = [
      isLink(p.github) ? `<a class="text-link" href="${esc(p.github)}" target="_blank" rel="noopener">GitHub ↗</a>` : '',
      isLink(p.live) ? `<a class="text-link" href="${esc(p.live)}" target="_blank" rel="noopener">Live demo ↗</a>` : '',
      isLink(p.video) ? `<a class="text-link" href="${esc(p.video)}" target="_blank" rel="noopener">Watch demo ↗</a>` : ''
    ].join('');
    li.innerHTML = `
      <div class="work-media"><span class="work-mark" aria-hidden="true">${esc(p.title)}</span></div>
      <div class="work-body">
        <div class="work-meta"><span><span class="num">${pad(i + 1)}</span> · ${esc(p.kind)}</span><span>${esc(p.year)}</span></div>
        <h3>${esc(p.title)}</h3>
        <p class="work-line">${esc(p.oneLiner)}</p>
        <p class="work-problem">${txt(p.problem)}</p>
        <ul class="work-tags">${p.stack.filter(keep).map(s => `<li>${txt(s)}</li>`).join('')}</ul>
        <div class="work-actions">
          <button type="button" class="open-case" data-case="${i}">Read the case study <span aria-hidden="true">→</span></button>
          ${links}
        </div>
      </div>`;
    workList.appendChild(li);
    loadImage(p.images && p.images[0]).then(img => {
      if (!img) return;
      img.alt = `${p.title} screenshot`;
      const media = $('.work-media', li);
      media.innerHTML = '';
      media.appendChild(img);
    });
  });

  /* ---------- more projects ---------- */
  const moreList = $('[data-more]');
  SITE.more.forEach(m => {
    const li = document.createElement('li');
    li.innerHTML = `
      <details>
        <summary><strong>${esc(m.title)}</strong><small>${esc(m.stack)} · ${esc(m.year)}</small><i aria-hidden="true">+</i></summary>
        <p>${esc(m.text)} ${isLink(m.link) ? `<a class="text-link" href="${esc(m.link)}" target="_blank" rel="noopener">View ↗</a>` : ''}</p>
      </details>`;
    moreList.appendChild(li);
  });

  /* ---------- case study ---------- */
  const caseDialog = $('.case');
  const caseContent = $('.case-content');
  let lastTrigger = null;

  async function openCase(i) {
    const p = SITE.projects[i];
    if (!p) return;
    const next = SITE.projects[(i + 1) % SITE.projects.length];
    const did = p.did.filter(keep);
    const decisions = p.decisions.filter(([t]) => keep(t));
    const links = [
      isLink(p.github) ? `<a class="btn btn-primary" href="${esc(p.github)}" target="_blank" rel="noopener">View code ↗</a>` : (isTodo(p.github) && isLocal ? txt(p.github) : ''),
      isLink(p.live) ? `<a class="btn btn-secondary" href="${esc(p.live)}" target="_blank" rel="noopener">Live demo ↗</a>` : (isTodo(p.live) && isLocal ? txt(p.live) : ''),
      isLink(p.video) ? `<a class="btn btn-primary" href="${esc(p.video)}" target="_blank" rel="noopener">Watch demo on YouTube ↗</a>` : ''
    ].filter(Boolean).join('');

    caseContent.innerHTML = `
      <p class="section-kicker">${pad(i + 1)} / ${esc(p.kind)}</p>
      <h2 id="case-title">${esc(p.title)}</h2>
      <p class="case-line">${esc(p.oneLiner)}</p>
      <div class="case-hero"><span class="work-mark" aria-hidden="true">${esc(p.title)}</span></div>

      ${keep(p.problem) ? `<div class="case-grid"><h3>The problem</h3><p>${txt(p.problem)}</p></div>` : ''}
      <div class="case-grid"><h3>What it does</h3><p>${txt(p.what)}</p></div>
      ${did.length ? `<div class="case-grid"><h3>What I did</h3><div><ul>${did.map(d => `<li>${txt(d)}</li>`).join('')}</ul>${keep(p.team) ? `<p style="margin-top:1rem;color:var(--muted)">${txt(p.team)}</p>` : ''}</div></div>` : ''}
      ${decisions.length ? `<div class="case-grid"><h3>Decisions I made</h3><div class="decisions">${decisions.map(([t, why]) => `<div class="decision"><strong>${txt(t)}</strong><p>${esc(why)}</p></div>`).join('')}</div></div>` : ''}
      <div class="case-grid"><h3>Built with</h3><div class="tag-list">${p.stack.filter(keep).map(s => `<span>${txt(s)}</span>`).join('')}</div></div>
      ${links ? `<div class="case-grid"><h3>Links</h3><div class="case-links">${links}</div></div>` : ''}
      <div class="case-grid case-shots-row" hidden><h3>Screenshots</h3><div class="case-shots"></div></div>

      <div class="case-next">
        <span style="color:var(--muted)">Next project</span>
        <button type="button" data-next="${(i + 1) % SITE.projects.length}">${esc(next.title)} →</button>
      </div>`;

    if (!caseDialog.open) caseDialog.showModal();
    $('.case-inner').scrollTop = 0;
    $('.case-close').focus();
    history.replaceState(null, '', `#work/${p.id}`);

    // images, if any exist
    const imgs = (await Promise.all((p.images || []).map(loadImage))).filter(Boolean);
    if (imgs.length && caseDialog.open) {
      const hero = $('.case-hero', caseContent);
      hero.innerHTML = '';
      imgs[0].alt = `${p.title} screenshot`;
      hero.appendChild(imgs[0].cloneNode());
      if (imgs.length > 1) {
        const row = $('.case-shots-row', caseContent);
        const shots = $('.case-shots', caseContent);
        imgs.slice(1).forEach((img, n) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.setAttribute('aria-label', `Open screenshot ${n + 2} of ${p.title}`);
          const c = img.cloneNode();
          c.alt = '';
          b.appendChild(c);
          b.addEventListener('click', () => openViewer(img.src, `${p.title}`));
          shots.appendChild(b);
        });
        row.hidden = false;
      }
    }
  }

  workList.addEventListener('click', e => {
    const b = e.target.closest('[data-case]');
    if (!b) return;
    lastTrigger = b;
    openCase(Number(b.dataset.case));
  });
  caseContent.addEventListener('click', e => {
    const b = e.target.closest('[data-next]');
    if (b) openCase(Number(b.dataset.next));
  });
  $('.case-close').addEventListener('click', () => caseDialog.close());
  caseDialog.addEventListener('close', () => {
    history.replaceState(null, '', '#projects');
    if (lastTrigger) lastTrigger.focus();
  });

  // deep link: #work/flexiwise opens that case study
  const deep = location.hash.match(/^#work\/(.+)$/);
  if (deep) {
    const i = SITE.projects.findIndex(p => p.id === deep[1]);
    if (i >= 0) { if (window.breakGlass) window.breakGlass(); openCase(i); }
  }

  /* ---------- image viewer ---------- */
  const viewer = $('.viewer');
  function openViewer(src, caption) {
    $('img', viewer).src = src;
    $('img', viewer).alt = caption;
    $('.viewer-caption', viewer).textContent = caption;
    viewer.showModal();
  }
  $('.viewer-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });

  /* ---------- certificates ---------- */
  const certRow = $('[data-certs]');
  SITE.certs.forEach(c => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cert';
    b.disabled = true; // becomes clickable only if the certificate image exists
    b.setAttribute('aria-label', `${c.title}, ${c.note}`);
    b.innerHTML = `
      <div class="cert-paper"><div class="cert-blank"><div><i></i><b>${esc(c.title)}</b></div></div></div>
      <span class="cert-title">${esc(c.title)}</span>
      <span class="cert-note">${esc(c.note)}</span>`;
    certRow.appendChild(b);
    loadImage(c.img).then(img => {
      if (!img) return;
      img.alt = '';
      const paper = $('.cert-paper', b);
      paper.innerHTML = '';
      paper.appendChild(img);
      b.disabled = false;
      b.setAttribute('aria-label', `View certificate: ${c.title}`);
      b.addEventListener('click', () => openViewer(c.img, `${c.title} · ${c.note}`));
    });
  });

  /* ---------- contact ---------- */
  const toastEl = $('.toast');
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2000);
  }
  $$('.copy-btn[data-copy]').forEach(b => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); toast('Email copied'); b.textContent = 'Copied'; setTimeout(() => (b.textContent = 'Copy'), 1800); }
    catch { location.href = `mailto:${b.dataset.copy}`; }
  }));

  // show the resume row only when resume.pdf is actually deployed
  if (location.protocol !== 'file:') {
    fetch('resume.pdf', { method: 'HEAD' }).then(r => { if (r.ok) $('[data-resume]').hidden = false; }).catch(() => {});
  }

  $('#year').textContent = new Date().getFullYear();

  /* ---------- start ---------- */
  const sectionObserver = new IntersectionObserver(entries => {
    entries.forEach(e => {
      const a = navMap.get(e.target.id);
      if (a && e.isIntersecting) { navMap.forEach(l => l.classList.remove('active')); a.classList.add('active'); }
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  navMap.forEach((_, id) => { const el = document.getElementById(id); if (el) sectionObserver.observe(el); });

  if (reduceMotion) $$('.reveal').forEach(el => el.classList.add('visible'));
  else watchReveals();

  /* ---------- contact popup ("Let's talk.") ----------
     Contact, Let's connect, Start a conversation and the email link all open
     it. Sending opens the visitor's own email app with a draft already
     written, so nothing is stored anywhere. */
  const talk = $('.talk');
  if (talk && talk.showModal) {
    const form = $('.talk-form', talk);
    const err = $('.talk-error', talk);
    let lastFocus = null;
    const open = e => {
      e.preventDefault();
      lastFocus = document.activeElement;
      talk.showModal();
      talk.classList.remove('closing');
      setTimeout(() => $('#talk-name').focus(), 60);
    };
    const close = () => {
      talk.classList.add('closing');
      setTimeout(() => { talk.close(); talk.classList.remove('closing'); lastFocus && lastFocus.focus && lastFocus.focus(); }, 260);
    };
    $$('[data-talk]').forEach(a => a.addEventListener('click', open));
    $('.talk-close', talk).addEventListener('click', close);
    talk.addEventListener('click', e => { if (e.target === talk) close(); });
    talk.addEventListener('cancel', e => { e.preventDefault(); close(); });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const name = form.name.value.trim(), email = form.email.value.trim(), msg = form.message.value.trim();
      if (!name || !email || !msg) { err.hidden = false; return; }
      err.hidden = true;
      const subject = `Hello from ${name}`;
      const body = `${msg}\n\n${name}\n${email}`;
      location.href = `mailto:caviar15roe@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    });
    $('.talk-chip', talk).addEventListener('click', async () => {
      try { await navigator.clipboard.writeText('caviar15roe@gmail.com'); toast('Email copied'); }
      catch { location.href = 'mailto:caviar15roe@gmail.com'; }
    });
  }
})();
