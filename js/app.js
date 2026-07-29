(function(){
  const NS = "http://www.w3.org/2000/svg";
  function el(tag, attrs){
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  function speedToDelay(v){ return 1100 - (v*190); } // 1..5 -> slower..faster

  function highlightCode(containerId, lines){
    const container = document.getElementById(containerId);
    if (!container) return;
    container.querySelectorAll('.cl').forEach(node => {
      const l = node.getAttribute('data-l');
      const baseL = l.replace('b','');
      node.classList.toggle('active', lines.includes(baseL));
    });
  }

  /* ---------- persistence: shared afg-lang/afg-theme contract with explain.js ---------- */
  const LANG_KEY = "afg-lang";
  const THEME_KEY = "afg-theme";
  const PROGRESS_KEY = "afg-progress";
  function readStorage(key){
    try { return window.localStorage.getItem(key); }
    catch (e) { return null; }
  }
  function writeStorage(key, value){
    try { window.localStorage.setItem(key, value); }
    catch (e) { /* localStorage unavailable (private mode, disabled, etc) — state just won't persist */ }
  }

  /* ---------- theme-aware canvas colors (canvas fillStyle can't resolve var()) ---------- */
  let themeRGBCache = null;
  function themeRGB(name, fallback){
    if (!themeRGBCache) themeRGBCache = {};
    if (!themeRGBCache[name]) {
      const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      themeRGBCache[name] = v || fallback;
    }
    return themeRGBCache[name];
  }
  function invalidateThemeRGB(){ themeRGBCache = null; }

  /* ---------- i18n: EN default, UZ toggle (unless afg-lang says otherwise). Tech/code vocabulary stays English in both. ---------- */
  let currentLang = readStorage(LANG_KEY) === 'uz' ? 'uz' : 'en';
  const langRefreshCallbacks = [];
  function t(key){ return (I18N[currentLang] && I18N[currentLang][key]) || I18N.en[key] || key; }

  function applyStaticTranslations(){
    document.documentElement.lang = currentLang;
    document.querySelectorAll('[data-i18n]').forEach(elm => {
      const key = elm.getAttribute('data-i18n');
      const val = t(key);
      if (elm.hasAttribute('data-i18n-html')) elm.innerHTML = val;
      else elm.textContent = val;
    });
    document.querySelectorAll('button[id$="-play"]').forEach(b => { b.textContent = t('btnPlay'); });
    document.querySelectorAll('button[id$="-step"]').forEach(b => { b.textContent = t('btnStep'); });
    document.querySelectorAll('button[id$="-reset"]').forEach(b => { b.textContent = t('btnReset'); });
    document.querySelectorAll('button[id$="-shuffle"]').forEach(b => { b.textContent = t('btnShuffle'); });
    document.querySelectorAll('.controls label').forEach(l => {
      if (l.firstChild && l.firstChild.nodeType === Node.TEXT_NODE) l.firstChild.textContent = t('lblSpeed') + ' ';
    });
  }

  /* ---------- shared sound engine (synthesized, no audio files, always on) ---------- */
  const SoundEngine = (function(){
    let ctx = null;
    function ensureCtx(){
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    function tone(freq, dur, type, gain, delay){
      try {
        const c = ensureCtx();
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = type || 'sine';
        osc.frequency.value = freq;
        osc.connect(g); g.connect(c.destination);
        const t0 = c.currentTime + (delay || 0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(gain || 0.06, t0 + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      } catch (e) { /* audio unsupported or blocked — visualization still works fine without it */ }
    }
    return {
      step(){ tone(520, 0.06, 'sine', 0.045); },
      discover(){ tone(360, 0.08, 'square', 0.04); },
      success(){ tone(660, 0.09, 'sine', 0.06); tone(880, 0.12, 'sine', 0.06, 0.09); },
      fail(){ tone(200, 0.2, 'sawtooth', 0.045); },
      done(){ [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.13, 'triangle', 0.055, i * 0.09)); },
    };
  })();

  (function wireLangToggle(){
    const btn = document.getElementById('lang-toggle');
    function refresh(){ btn.textContent = currentLang === 'uz' ? 'EN 🌐' : "UZ 🌐"; }
    btn.addEventListener('click', () => {
      currentLang = currentLang === 'uz' ? 'en' : 'uz';
      writeStorage(LANG_KEY, currentLang);
      applyStaticTranslations();
      refresh();
      langRefreshCallbacks.forEach(fn => { try { fn(); } catch(e) {} });
    });
    refresh();
  })();
  applyStaticTranslations();

  (function wireThemeToggle(){
    const btn = document.getElementById('theme-toggle');
    if (!btn) return;
    function refresh(){ btn.textContent = document.documentElement.dataset.theme === 'dark' ? '☀' : '☾'; }
    btn.addEventListener('click', () => {
      const dark = document.documentElement.dataset.theme === 'dark';
      if (dark) delete document.documentElement.dataset.theme;
      else document.documentElement.dataset.theme = 'dark';
      writeStorage(THEME_KEY, dark ? 'light' : 'dark');
      invalidateThemeRGB();
      refresh();
    });
    refresh();
  })();

  /* ============================================================
     HERO — mouse-tracking 0/1 field (palette-matched "algo rain")
     Confined to the hero, drawn in ink/mustard so it belongs to the
     field-guide look rather than a neon-green Matrix overlay.
     ============================================================ */
  (function heroRain(){
    const canvas = document.getElementById('hero-rain');
    const hero = document.getElementById('hero');
    if (!canvas || !hero) return;
    const ctx = canvas.getContext('2d');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    const CELL = 26;            // grid spacing
    let cols = 0, rows = 0;
    let glyphs = [];            // one glyph per grid cell
    let mouse = { x: -9999, y: -9999, active: false };

    function inkRGB(){ return themeRGB('--ink-rgb', '31,61,46'); }

    function build(){
      const rect = hero.getBoundingClientRect();
      W = rect.width; H = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = "13px 'JetBrains Mono', monospace";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      cols = Math.ceil(W / CELL) + 1;
      rows = Math.ceil(H / CELL) + 1;
      glyphs = [];
      for (let r = 0; r < rows; r++){
        for (let c = 0; c < cols; c++){
          glyphs.push({
            x: c * CELL + CELL / 2,
            y: r * CELL + CELL / 2,
            bit: Math.random() < 0.5 ? '0' : '1',
            // each cell flips on its own slow schedule
            flipAt: performance.now() + 1200 + Math.random() * 5000,
            // base opacity is low so text stays readable
            base: 0.05 + Math.random() * 0.06,
          });
        }
      }
    }

    function draw(now){
      ctx.clearRect(0, 0, W, H);
      const rgb = inkRGB();
      const R = 130;            // mouse influence radius
      for (let i = 0; i < glyphs.length; i++){
        const g = glyphs[i];
        if (now >= g.flipAt){
          g.bit = g.bit === '0' ? '1' : '0';
          g.flipAt = now + 1600 + Math.random() * 5200;
        }
        let alpha = g.base;
        let color = rgb;
        if (mouse.active){
          const dx = g.x - mouse.x, dy = g.y - mouse.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < R){
            const t = 1 - dist / R;            // 0..1, strongest at cursor
            alpha = g.base + t * 0.55;
            // near the cursor, warm toward mustard
            if (t > 0.45) color = themeRGB('--mustard-rgb', '201,154,46');
          }
        }
        ctx.fillStyle = `rgba(${color},${alpha.toFixed(3)})`;
        ctx.fillText(g.bit, g.x, g.y);
      }
    }

    let rafId = null;
    function loop(now){ draw(now); rafId = requestAnimationFrame(loop); }

    // pointer tracking (coords relative to hero box)
    hero.addEventListener('pointermove', (e) => {
      const rect = hero.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
      mouse.active = true;
    });
    hero.addEventListener('pointerleave', () => { mouse.active = false; mouse.x = mouse.y = -9999; });

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(build, 150);
    });

    build();
    if (reduceMotion){
      // static single frame, no animation, no flips
      draw(performance.now());
    } else {
      rafId = requestAnimationFrame(loop);
      // pause when hero scrolled out of view to save battery
      if ('IntersectionObserver' in window){
        const io = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            if (entry.isIntersecting && rafId === null){ rafId = requestAnimationFrame(loop); }
            else if (!entry.isIntersecting && rafId !== null){ cancelAnimationFrame(rafId); rafId = null; }
          });
        }, { threshold: 0 });
        io.observe(hero);
      }
    }
  })();

  /* ============================================================
     TOC — scroll-triggered stagger entrance for the specimen cards.
     ============================================================ */
  (function tocEntrance(){
    const grid = document.querySelector('.toc-grid');
    if (!grid) return;
    const cards = Array.from(grid.querySelectorAll('.toc-card'));
    if (!cards.length) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || !('IntersectionObserver' in window)) return;

    cards.forEach((card, i) => {
      card.classList.add('toc-anim');
      card.style.transitionDelay = (i * 90) + 'ms';
    });

    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        cards.forEach(card => card.classList.add('toc-anim-visible'));
        io.unobserve(grid);
      });
    }, { threshold: 0.2, rootMargin: '-10% 0px' });
    io.observe(grid);
  })();

  /* ============================================================
     TOC — "studied" badges + progress count from afg-progress
     (written by explain.js on each visited explanation page).
     ============================================================ */
  (function tocProgress(){
    const grid = document.querySelector('.toc-grid');
    if (!grid) return;
    let progress;
    try { progress = JSON.parse(readStorage(PROGRESS_KEY)) || {}; }
    catch (e) { progress = {}; }
    if (typeof progress !== 'object' || progress === null || Array.isArray(progress)) progress = {};

    const badges = [];
    let studied = 0;
    grid.querySelectorAll('.toc-card').forEach(card => {
      const link = card.querySelector('.toc-learn-more');
      const num = card.querySelector('.toc-num');
      const m = link && (link.getAttribute('href') || '').match(/algos\/([\w-]+)\.html$/);
      if (!m || !num || !progress[m[1]]) return;
      studied++;
      const badge = document.createElement('span');
      badge.className = 'toc-badge';
      num.insertAdjacentElement('afterend', badge);
      badges.push(badge);
    });

    const elProgress = document.getElementById('toc-progress');
    function refresh(){
      badges.forEach(b => { b.textContent = t('badgeStudied'); });
      if (!elProgress) return;
      elProgress.hidden = studied === 0;
      if (studied > 0) elProgress.textContent = t('studiedOf').replace('{n}', studied);
    }
    refresh();
    langRefreshCallbacks.push(refresh);
  })();

  /* ============================================================
     TOC — animated 00→09 count-up on the "CATALOGUED" label.
     ============================================================ */
  (function tocCounter(){
    const elCount = document.querySelector('[data-i18n="tocCount"]');
    const grid = document.querySelector('.toc-grid');
    if (!elCount || !grid) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || !('IntersectionObserver' in window)) return;

    const TARGET = 9;
    const DURATION = 900;
    let played = false;

    function setCount(n, suffix){
      elCount.textContent = String(n).padStart(2, '0') + ' ' + suffix;
    }

    function play(){
      if (played) return;
      played = true;
      const suffix = (elCount.textContent || '').replace(/^\d+\s*/, '');
      const start = performance.now();
      function frame(now){
        const t = Math.min(1, (now - start) / DURATION);
        setCount(Math.round(t * TARGET), suffix);
        if (t < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }

    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        play();
        io.unobserve(grid);
      });
    }, { threshold: 0.2, rootMargin: '-10% 0px' });
    io.observe(grid);
  })();

  /* ============================================================
     HERO — FIG. 0 live specimen: bubble sort on an endless loop.
     Shows visitors what the whole site does before they read a word.
     ============================================================ */
  (function heroSort(){
    const svg = document.getElementById('hero-viz');
    if (!svg) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const N = 7;
    let arr = shuffled();
    let i = 0, j = 0, done = false;
    let compare = null, swapping = null;

    function shuffled(){
      const a = Array.from({length:N}, (_, k) => k + 1);
      for (let k = a.length - 1; k > 0; k--){
        const m = Math.floor(Math.random() * (k + 1));
        [a[k], a[m]] = [a[m], a[k]];
      }
      // guard against an already-sorted shuffle (boring)
      if (a.every((v, idx) => idx === 0 || a[idx-1] <= v)) [a[0], a[1]] = [a[1], a[0]];
      return a;
    }

    function render(){
      const maxV = N;
      const padX = 24, padBottom = 34, chartH = 130, baseY = 150;
      const gap = (320 - padX*2) / N;
      const barW = gap * 0.6;
      let out = '';
      out += `<line x1="${padX-8}" y1="${baseY}" x2="${320-padX+8}" y2="${baseY}" stroke="var(--ink)" stroke-width="1"/>`;
      for (let k = 0; k < N; k++){
        const h = (arr[k] / maxV) * chartH;
        const x = padX + k*gap + (gap-barW)/2;
        const y = baseY - h;
        let fill = 'var(--paper-dark)';
        if (compare && (k === compare[0] || k === compare[1])) fill = 'var(--mustard)';
        if (swapping && (k === swapping[0] || k === swapping[1])) fill = 'var(--rust)';
        out += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" fill="${fill}" stroke="var(--ink)" stroke-width="1"/>`;
      }
      svg.innerHTML = out;
    }

    // one "logical step" of bubble sort per tick
    function step(){
      compare = null; swapping = null;
      if (done){
        // brief pause on the sorted state, then reshuffle
        render();
        setTimeout(() => { arr = shuffled(); i = 0; j = 0; done = false; }, 1100);
        done = 'holding';
        return;
      }
      if (done === 'holding') return;

      if (i < N - 1){
        if (j < N - 1 - i){
          compare = [j, j+1];
          if (arr[j] > arr[j+1]){
            [arr[j], arr[j+1]] = [arr[j+1], arr[j]];
            swapping = [j, j+1];
          }
          j++;
        } else { j = 0; i++; }
      } else {
        done = true;
      }
      render();
    }

    render();
    if (!reduceMotion){
      setInterval(step, 340);
    }
  })();

  /* ============================================================
     SPECIMEN 01 — BUBBLE SORT
     ============================================================ */
  (function bubbleSort(){
    const svg = document.getElementById('bs-svg');
    const stepline = document.getElementById('bs-stepline');
    const els = {
      comparisons: document.getElementById('bs-comparisons'),
      swaps: document.getElementById('bs-swaps'),
      pass: document.getElementById('bs-pass'),
      status: document.getElementById('bs-status'),
    };
    const playBtn = document.getElementById('bs-play');
    const stepBtn = document.getElementById('bs-step');
    const resetBtn = document.getElementById('bs-reset');
    const shuffleBtn = document.getElementById('bs-shuffle');
    const speedInput = document.getElementById('bs-speed');

    let baseArr = [58, 22, 91, 40, 15, 77, 33, 64];
    let gen, timer = null, playing = false;
    let stats = {comparisons:0, swaps:0, pass:0};

    function* sortSteps(arr){
      const a = arr.slice();
      const n = a.length;
      for (let i = 0; i < n - 1; i++){
        yield {type:'pass', pass:i+1, arr:a.slice(), sortedFrom:n-i};
        for (let j = 0; j < n - 1 - i; j++){
          yield {type:'compare', i:j, j:j+1, arr:a.slice(), sortedFrom:n-i};
          if (a[j] > a[j+1]){
            [a[j], a[j+1]] = [a[j+1], a[j]];
            yield {type:'swap', i:j, j:j+1, arr:a.slice(), sortedFrom:n-i};
          }
        }
      }
      yield {type:'done', arr:a.slice(), sortedFrom:0};
    }

    function render(state){
      svg.innerHTML = '';
      const arr = state.arr;
      const n = arr.length;
      const max = Math.max(...arr);
      const padX = 40, padBottom = 40, chartW = 760 - padX*2, chartH = 150;
      const barW = chartW / n * 0.6;
      const gap = chartW / n;
      const sortedFrom = state.sortedFrom === undefined ? n+1 : state.sortedFrom;

      // baseline
      svg.appendChild(el('line', {x1:padX-10, y1:200, x2:760-padX+10, y2:200, stroke:'var(--ink)', 'stroke-width':1}));

      arr.forEach((v, idx) => {
        const h = (v / max) * chartH;
        const x = padX + idx*gap + (gap-barW)/2;
        const y = 200 - h;
        let fill = 'var(--paper-dark)';
        let stroke = 'var(--ink)';
        if (idx >= sortedFrom) fill = 'var(--viz-done)';
        if (state.type === 'compare' || state.type === 'swap'){
          if (idx === state.i || idx === state.j) fill = state.type === 'swap' ? 'var(--rust)' : 'var(--mustard)';
        }
        const rect = el('rect', {x, y, width:barW, height:h, fill, stroke, 'stroke-width':1});
        svg.appendChild(rect);
        const label = el('text', {x:x+barW/2, y:216, 'text-anchor':'middle', class:'bar-label mono'});
        label.textContent = v;
        svg.appendChild(label);
        const idxLabel = el('text', {x:x+barW/2, y:230, 'text-anchor':'middle', class:'bar-label mono', opacity:0.5, 'font-size':'9'});
        idxLabel.textContent = idx;
        svg.appendChild(idxLabel);
      });

      if (state.type === 'compare' || state.type === 'swap'){
        const lbl = state.type === 'swap' ? `swap(${state.i}, ${state.j})` : `compare(${state.i}, ${state.j})`;
        const x = padX + ((state.i+state.j)/2)*gap + gap/2;
        const t = el('text', {x, y:20, 'text-anchor':'middle', class:'bar-label mono', fill:'var(--rust)'});
        t.textContent = lbl;
        svg.appendChild(t);
      }
    }

    function describe(state){
      if (currentLang === 'uz'){
        if (state.type === 'pass') return `${state.pass}-pass boshlandi — chapdan o'ngga yuriladi.`;
        if (state.type === 'compare') return `<b>${state.i}</b>-pozitsiya (${state.arr[state.i]}) bilan <b>${state.j}</b>-pozitsiya (${state.arr[state.j]}) solishtirilyapti.`;
        if (state.type === 'swap') return `Tartib buzilgan — ${state.i} va ${state.j} pozitsiyalar <b>swap</b> qilinyapti.`;
        if (state.type === 'done') return `<b>Saralandi.</b> Endi swap kerak emas.`;
        return '';
      }
      if (state.type === 'pass') return `Beginning pass ${state.pass} — walking left to right.`;
      if (state.type === 'compare') return `Comparing position <b>${state.i}</b> (${state.arr[state.i]}) with position <b>${state.j}</b> (${state.arr[state.j]}).`;
      if (state.type === 'swap') return `Out of order — <b>swapping</b> positions ${state.i} and ${state.j}.`;
      if (state.type === 'done') return `<b>Sorted.</b> No more swaps needed.`;
      return '';
    }

    const bsCodeLines = {pass:['3'], compare:['4','5'], swap:['6'], done:['7']};
    function applyState(state){
      render(state);
      highlightCode('bs-code', bsCodeLines[state.type] || []);
      if (state.type === 'swap') SoundEngine.discover();
      else if (state.type === 'compare') SoundEngine.step();
      else if (state.type === 'done') SoundEngine.done();
      stepline.innerHTML = describe(state);
      if (state.type === 'compare') stats.comparisons++;
      if (state.type === 'swap') stats.swaps++;
      if (state.type === 'pass') stats.pass = state.pass;
      els.comparisons.textContent = stats.comparisons;
      els.swaps.textContent = stats.swaps;
      els.pass.textContent = stats.pass;
      els.status.textContent = state.type === 'done' ? (currentLang === 'uz' ? "saralandi" : 'sorted') : (currentLang === 'uz' ? "ishlayapti" : 'running');
    }

    function resetGen(){
      gen = sortSteps(baseArr);
      stats = {comparisons:0, swaps:0, pass:0};
      els.comparisons.textContent = 0;
      els.swaps.textContent = 0;
      els.pass.textContent = 0;
      els.status.textContent = currentLang === 'uz' ? "bo'sh" : 'idle';
      render({arr:baseArr, sortedFrom:baseArr.length+1});
      highlightCode('bs-code', []);
      stepline.innerHTML = t('instrBubble');
      stopPlaying();
    }

    function stepOnce(){
      const r = gen.next();
      if (!r.done){
        applyState(r.value);
        return true;
      } else {
        stopPlaying();
        playBtn.disabled = true; stepBtn.disabled = true;
        return false;
      }
    }

    function stopPlaying(){
      playing = false;
      playBtn.textContent = t('btnPlay');
      if (timer) { clearInterval(timer); timer = null; }
    }

    playBtn.addEventListener('click', () => {
      if (playing){ stopPlaying(); return; }
      playing = true;
      playBtn.textContent = t('btnPause');
      timer = setInterval(() => { if (!stepOnce()) stopPlaying(); }, speedToDelay(+speedInput.value));
    });
    stepBtn.addEventListener('click', () => { stopPlaying(); stepOnce(); });
    resetBtn.addEventListener('click', () => { playBtn.disabled=false; stepBtn.disabled=false; resetGen(); });
    shuffleBtn.addEventListener('click', () => {
      baseArr = Array.from({length:8}, () => 8 + Math.floor(Math.random()*92));
      playBtn.disabled=false; stepBtn.disabled=false;
      resetGen();
    });
    speedInput.addEventListener('input', () => {
      if (playing){ clearInterval(timer); timer = setInterval(() => { if (!stepOnce()) stopPlaying(); }, speedToDelay(+speedInput.value)); }
    });

    langRefreshCallbacks.push(() => { playBtn.disabled=false; stepBtn.disabled=false; resetGen(); });
    resetGen();
  })();

  /* ============================================================
     SPECIMEN 02 — BINARY SEARCH
     ============================================================ */
  (function binarySearch(){
    const svg = document.getElementById('bin-svg');
    const stepline = document.getElementById('bin-stepline');
    const targetsWrap = document.getElementById('bin-targets');
    const els = { low:document.getElementById('bin-low'), mid:document.getElementById('bin-mid'), high:document.getElementById('bin-high'), steps:document.getElementById('bin-steps') };
    const playBtn = document.getElementById('bin-play');
    const stepBtn = document.getElementById('bin-step');
    const resetBtn = document.getElementById('bin-reset');
    const speedInput = document.getElementById('bin-speed');

    const arr = [4, 9, 15, 23, 34, 40, 52, 61, 70, 88];
    let target = 52;
    let gen, timer=null, playing=false, stepCount=0;

    function renderTargetButtons(){
      targetsWrap.innerHTML = '';
      arr.forEach(v => {
        const b = document.createElement('button');
        b.textContent = v;
        if (v === target) b.classList.add('active');
        b.addEventListener('click', () => { target = v; renderTargetButtons(); reset(); });
        targetsWrap.appendChild(b);
      });
    }

    function* searchSteps(){
      let lo = 0, hi = arr.length - 1;
      while (lo <= hi){
        const mid = Math.floor((lo+hi)/2);
        yield {lo, hi, mid, val:arr[mid], found:false, exhausted:false};
        if (arr[mid] === target){ yield {lo, hi, mid, val:arr[mid], found:true, exhausted:false}; return; }
        else if (arr[mid] < target) lo = mid + 1;
        else hi = mid - 1;
      }
      yield {lo, hi, mid:-1, found:false, exhausted:true};
    }

    function render(state){
      svg.innerHTML = '';
      const n = arr.length;
      const padX = 40, gap = (760 - padX*2)/n, barW = gap*0.62;
      svg.appendChild(el('line', {x1:padX-10, y1:110, x2:760-padX+10, y2:110, stroke:'var(--ink)', 'stroke-width':1}));

      arr.forEach((v, idx) => {
        const x = padX + idx*gap + (gap-barW)/2;
        let fill = 'var(--paper-dark)';
        let inRange = state && idx >= state.lo && idx <= state.hi;
        if (state && !state.exhausted && !inRange) fill = 'var(--viz-dim)';
        if (state && idx === state.mid) fill = state.found ? 'var(--viz-found)' : 'var(--mustard)';
        const rect = el('rect', {x, y:70, width:barW, height:40, fill, stroke:'var(--ink)', 'stroke-width':1});
        svg.appendChild(rect);
        const label = el('text', {x:x+barW/2, y:95, 'text-anchor':'middle', class:'bar-label mono', 'font-size':'13'});
        label.textContent = v;
        svg.appendChild(label);
        const idxLabel = el('text', {x:x+barW/2, y:128, 'text-anchor':'middle', class:'bar-label mono', opacity:0.5, 'font-size':'9'});
        idxLabel.textContent = idx;
        svg.appendChild(idxLabel);
      });

      if (state && !state.exhausted){
        ['lo','hi','mid'].forEach(key => {
          const idx = state[key];
          if (idx === undefined || idx < 0) return;
          const x = padX + idx*gap + gap/2;
          const y = key === 'mid' ? 45 : 150;
          const t = el('text', {x, y, 'text-anchor':'middle', class:'bar-label mono', fill: key==='mid' ? 'var(--rust)' : 'var(--ink-soft)', 'font-size':'11'});
          t.textContent = key;
          svg.appendChild(t);
          svg.appendChild(el('line', {x1:x, y1: key==='mid'? 52:143, x2:x, y2: key==='mid'? 68:112, class:'leader'}));
        });
      }

      const targetTxt = el('text', {x:380, y:20, 'text-anchor':'middle', class:'bar-label mono', 'font-size':'13'});
      targetTxt.textContent = `target = ${target}`;
      svg.appendChild(targetTxt);
    }

    function describe(state){
      if (currentLang === 'uz'){
        if (state.exhausted) return `Range bo'shab qoldi — <b>${target} array'da yo'q.</b>`;
        if (state.found) return `arr[${state.mid}] = ${state.val} — <b>${target} topildi!</b>`;
        if (state.val < target) return `arr[${state.mid}] = ${state.val} juda kichik — <b>o'ng yarmi</b>dan qidiring.`;
        return `arr[${state.mid}] = ${state.val} juda katta — <b>chap yarmi</b>dan qidiring.`;
      }
      if (state.exhausted) return `Range emptied — <b>${target} is not in the array.</b>`;
      if (state.found) return `arr[${state.mid}] = ${state.val} — <b>found ${target}!</b>`;
      if (state.val < target) return `arr[${state.mid}] = ${state.val} is too small — search <b>right half</b>.`;
      return `arr[${state.mid}] = ${state.val} is too big — search <b>left half</b>.`;
    }

    function bsearchCodeLines(s){
      if (s.exhausted) return ['3','11'];
      if (s.found) return ['4','5','6'];
      if (s.val < target) return ['4','5','7','8'];
      return ['4','5','9','10'];
    }

    function reset(){
      gen = searchSteps();
      stepCount = 0;
      els.low.textContent = 0; els.mid.textContent='–'; els.high.textContent = arr.length-1; els.steps.textContent = 0;
      render({lo:0, hi:arr.length-1, mid:-1});
      highlightCode('bin-code', ['2','3']);
      stepline.innerHTML = t('instrBinary');
      stopPlaying();
      playBtn.disabled = false; stepBtn.disabled = false;
    }

    function stepOnce(){
      const r = gen.next();
      if (!r.done){
        const s = r.value;
        render(s);
        highlightCode('bin-code', bsearchCodeLines(s));
        if (s.found) SoundEngine.success();
        else if (s.exhausted) SoundEngine.fail();
        else SoundEngine.step();
        stepline.innerHTML = describe(s);
        els.low.textContent = s.exhausted ? '–' : s.lo;
        els.high.textContent = s.exhausted ? '–' : s.hi;
        els.mid.textContent = s.mid >= 0 ? s.mid : '–';
        stepCount++;
        els.steps.textContent = stepCount;
        return true;
      } else { stopPlaying(); playBtn.disabled = true; stepBtn.disabled = true; return false; }
    }

    function stopPlaying(){ playing=false; playBtn.textContent=t('btnPlay'); if(timer){clearInterval(timer); timer=null;} }

    playBtn.addEventListener('click', () => {
      if (playing){ stopPlaying(); return; }
      playing = true; playBtn.textContent = t('btnPause');
      timer = setInterval(() => { if(!stepOnce()) stopPlaying(); }, speedToDelay(+speedInput.value));
    });
    stepBtn.addEventListener('click', () => { stopPlaying(); stepOnce(); });
    resetBtn.addEventListener('click', reset);
    speedInput.addEventListener('input', () => {
      if (playing){ clearInterval(timer); timer = setInterval(() => { if(!stepOnce()) stopPlaying(); }, speedToDelay(+speedInput.value)); }
    });

    renderTargetButtons();
    langRefreshCallbacks.push(() => { renderTargetButtons(); reset(); });
    reset();
  })();

  /* ============================================================
     SPECIMEN 03 — BREADTH-FIRST SEARCH
     ============================================================ */
  (function bfs(){
    const svg = document.getElementById('bfs-svg');
    const stepline = document.getElementById('bfs-stepline');
    const startsWrap = document.getElementById('bfs-starts');
    const els = { queue:document.getElementById('bfs-queue'), current:document.getElementById('bfs-current'), visited:document.getElementById('bfs-visited') };
    const playBtn = document.getElementById('bfs-play');
    const stepBtn = document.getElementById('bfs-step');
    const resetBtn = document.getElementById('bfs-reset');
    const speedInput = document.getElementById('bfs-speed');

    const nodes = {
      A: {x:110, y:160}, B: {x:250, y:70}, C: {x:250, y:250},
      D: {x:400, y:70},  E: {x:400, y:250}, F: {x:550, y:160},
      G: {x:670, y:70},
    };
    const edges = [['A','B'],['A','C'],['B','D'],['C','E'],['D','F'],['E','F'],['F','G'],['B','C']];
    const adj = {}; Object.keys(nodes).forEach(k => adj[k]=[]);
    edges.forEach(([a,b]) => { adj[a].push(b); adj[b].push(a); });

    let start = 'A';
    let gen, timer=null, playing=false;

    function renderStartButtons(){
      startsWrap.innerHTML = '';
      Object.keys(nodes).forEach(k => {
        const b = document.createElement('button');
        b.textContent = k;
        if (k === start) b.classList.add('active');
        b.addEventListener('click', () => { start = k; renderStartButtons(); reset(); });
        startsWrap.appendChild(b);
      });
    }

    function* bfsSteps(){
      const visited = new Set([start]);
      const queue = [start];
      yield {queue:queue.slice(), visited:new Set(visited), current:null, edge:null};
      while (queue.length){
        const cur = queue.shift();
        yield {queue:queue.slice(), visited:new Set(visited), current:cur, edge:null};
        for (const nb of adj[cur]){
          if (!visited.has(nb)){
            visited.add(nb);
            queue.push(nb);
            yield {queue:queue.slice(), visited:new Set(visited), current:cur, edge:[cur,nb]};
          }
        }
      }
      yield {queue:[], visited, current:null, edge:null, done:true};
    }

    function render(state){
      svg.innerHTML = '';
      // edges
      edges.forEach(([a,b]) => {
        const isActive = state.edge && ((state.edge[0]===a && state.edge[1]===b) || (state.edge[0]===b && state.edge[1]===a));
        svg.appendChild(el('line', {
          x1:nodes[a].x, y1:nodes[a].y, x2:nodes[b].x, y2:nodes[b].y,
          stroke: isActive ? 'var(--rust)' : 'var(--line-strong)',
          'stroke-width': isActive ? 3 : 1.3,
          opacity: isActive ? 1 : 0.55
        }));
      });
      // nodes
      Object.keys(nodes).forEach(k => {
        const {x,y} = nodes[k];
        let fill = 'var(--paper-dark)';
        if (state.visited.has(k)) fill = 'var(--viz-done)';
        if (state.current === k) fill = 'var(--mustard)';
        if (k === start) fill = state.current===k ? 'var(--mustard)' : 'var(--viz-start)';
        const c = el('circle', {cx:x, cy:y, r:22, fill, stroke:'var(--ink)', 'stroke-width':1.4});
        svg.appendChild(c);
        const t = el('text', {x, y:y+5, 'text-anchor':'middle', class:'bar-label mono', 'font-size':'14'});
        t.textContent = k;
        svg.appendChild(t);
      });
    }

    function describe(state){
      if (currentLang === 'uz'){
        if (state.done) return `Queue bo'shab qoldi — <b>hamma yetib bo'ladigan node'lar ko'rildi.</b>`;
        if (state.edge) return `<b>${state.edge[0]}</b>'dan <b>${state.edge[1]}</b> topildi — queue'ga qo'shildi.`;
        if (state.current) return `<b>${state.current}</b> ko'rilyapti — uning qo'shnilari tekshirilyapti.`;
        return `<b>${start}</b>'dan boshlandi.`;
      }
      if (state.done) return `Queue emptied — <b>every reachable node has been visited.</b>`;
      if (state.edge) return `Discovered <b>${state.edge[1]}</b> from <b>${state.edge[0]}</b> — added to the queue.`;
      if (state.current) return `Visiting <b>${state.current}</b> — checking its neighbors.`;
      return `Starting at <b>${start}</b>.`;
    }

    function bfsCodeLines(s){
      if (s.done) return ['10'];
      if (s.edge) return ['7','8','9'];
      if (s.current) return ['5','6'];
      return ['2','3'];
    }

    function reset(){
      gen = bfsSteps();
      render({queue:[start], visited:new Set([start]), current:null, edge:null});
      highlightCode('bfs-code', ['2','3']);
      stepline.innerHTML = t('instrBFS');
      els.queue.textContent = `[ ${start} ]`;
      els.current.textContent = '–';
      els.visited.textContent = 1;
      stopPlaying();
      playBtn.disabled = false; stepBtn.disabled = false;
    }

    function stepOnce(){
      const r = gen.next();
      if (!r.done){
        const s = r.value;
        render(s);
        highlightCode('bfs-code', bfsCodeLines(s));
        if (s.done) SoundEngine.done();
        else if (s.edge) SoundEngine.discover();
        else SoundEngine.step();
        stepline.innerHTML = describe(s);
        els.queue.textContent = s.queue.length ? `[ ${s.queue.join(', ')} ]` : '[ ]';
        els.current.textContent = s.current || '–';
        els.visited.textContent = s.visited.size;
        return true;
      } else { stopPlaying(); playBtn.disabled = true; stepBtn.disabled = true; return false; }
    }

    function stopPlaying(){ playing=false; playBtn.textContent=t('btnPlay'); if(timer){clearInterval(timer); timer=null;} }

    playBtn.addEventListener('click', () => {
      if (playing){ stopPlaying(); return; }
      playing = true; playBtn.textContent = t('btnPause');
      timer = setInterval(() => { if(!stepOnce()) stopPlaying(); }, speedToDelay(+speedInput.value));
    });
    stepBtn.addEventListener('click', () => { stopPlaying(); stepOnce(); });
    resetBtn.addEventListener('click', reset);
    speedInput.addEventListener('input', () => {
      if (playing){ clearInterval(timer); timer = setInterval(() => { if(!stepOnce()) stopPlaying(); }, speedToDelay(+speedInput.value)); }
    });

    renderStartButtons();
    langRefreshCallbacks.push(() => { renderStartButtons(); reset(); });
    reset();
  })();

  /* ============================================================
     SPECIMEN 09 — DEPTH-FIRST SEARCH
     Same graph as BFS, but a stack (LIFO) instead of a queue —
     so the traversal plunges deep before it fans out.
     ============================================================ */
  (function dfs(){
    const svg = document.getElementById('dfs-svg');
    const stepline = document.getElementById('dfs-stepline');
    const startsWrap = document.getElementById('dfs-starts');
    const els = { stack:document.getElementById('dfs-stack'), current:document.getElementById('dfs-current'), visited:document.getElementById('dfs-visited') };
    const playBtn = document.getElementById('dfs-play');
    const stepBtn = document.getElementById('dfs-step');
    const resetBtn = document.getElementById('dfs-reset');
    const speedInput = document.getElementById('dfs-speed');

    const nodes = {
      A: {x:110, y:160}, B: {x:250, y:70}, C: {x:250, y:250},
      D: {x:400, y:70},  E: {x:400, y:250}, F: {x:550, y:160},
      G: {x:670, y:70},
    };
    const edges = [['A','B'],['A','C'],['B','D'],['C','E'],['D','F'],['E','F'],['F','G'],['B','C']];
    const adj = {}; Object.keys(nodes).forEach(k => adj[k]=[]);
    edges.forEach(([a,b]) => { adj[a].push(b); adj[b].push(a); });

    let start = 'A';
    let gen, timer=null, playing=false;

    function renderStartButtons(){
      startsWrap.innerHTML = '';
      Object.keys(nodes).forEach(k => {
        const b = document.createElement('button');
        b.textContent = k;
        if (k === start) b.classList.add('active');
        b.addEventListener('click', () => { start = k; renderStartButtons(); reset(); });
        startsWrap.appendChild(b);
      });
    }

    function* dfsSteps(){
      const visited = new Set();
      const stack = [start];
      let cameFrom = { [start]: null };
      yield {stack:stack.slice(), visited:new Set(visited), current:null, edge:null, phase:'init'};
      while (stack.length){
        const cur = stack.pop();
        if (visited.has(cur)){
          yield {stack:stack.slice(), visited:new Set(visited), current:cur, edge:null, phase:'skip'};
          continue;
        }
        visited.add(cur);
        const edge = cameFrom[cur] ? [cameFrom[cur], cur] : null;
        yield {stack:stack.slice(), visited:new Set(visited), current:cur, edge, phase:'visit'};
        // push neighbors in reverse so the first neighbor is explored first
        const nbrs = adj[cur].slice().reverse();
        for (const nb of nbrs){
          if (!visited.has(nb)){
            stack.push(nb);
            cameFrom[nb] = cur;
          }
        }
      }
      yield {stack:[], visited, current:null, edge:null, phase:'done'};
    }

    function render(state){
      svg.innerHTML = '';
      edges.forEach(([a,b]) => {
        const isActive = state.edge && ((state.edge[0]===a && state.edge[1]===b) || (state.edge[0]===b && state.edge[1]===a));
        svg.appendChild(el('line', {
          x1:nodes[a].x, y1:nodes[a].y, x2:nodes[b].x, y2:nodes[b].y,
          stroke: isActive ? 'var(--rust)' : 'var(--line-strong)',
          'stroke-width': isActive ? 3 : 1.3,
          opacity: isActive ? 1 : 0.55
        }));
      });
      Object.keys(nodes).forEach(k => {
        const {x,y} = nodes[k];
        let fill = 'var(--paper-dark)';
        if (state.visited.has(k)) fill = 'var(--viz-done)';
        if (state.current === k) fill = 'var(--mustard)';
        if (k === start && state.current !== k && !state.visited.has(k)) fill = 'var(--viz-start)';
        const c = el('circle', {cx:x, cy:y, r:22, fill, stroke:'var(--ink)', 'stroke-width':1.4});
        svg.appendChild(c);
        const t2 = el('text', {x, y:y+5, 'text-anchor':'middle', class:'bar-label mono', 'font-size':'14'});
        t2.textContent = k;
        svg.appendChild(t2);
      });
    }

    function describe(state){
      if (currentLang === 'uz'){
        if (state.phase === 'done') return `Stack bo'shab qoldi — <b>hamma yetib bo'ladigan node'lar ko'rildi.</b>`;
        if (state.phase === 'skip') return `<b>${state.current}</b> allaqachon ko'rilgan — o'tkazib yuboriladi.`;
        if (state.edge) return `<b>${state.edge[0]}</b>'dan <b>${state.edge[1]}</b>'ga chuqurroq kirilyapti.`;
        if (state.current) return `<b>${state.current}</b> ko'rilyapti — qo'shnilari stack'ga qo'yiladi.`;
        return `<b>${start}</b>'dan boshlandi.`;
      }
      if (state.phase === 'done') return `Stack emptied — <b>every reachable node has been visited.</b>`;
      if (state.phase === 'skip') return `<b>${state.current}</b> already visited — skipping.`;
      if (state.edge) return `Going deeper — from <b>${state.edge[0]}</b> into <b>${state.edge[1]}</b>.`;
      if (state.current) return `Visiting <b>${state.current}</b> — pushing its neighbors onto the stack.`;
      return `Starting at <b>${start}</b>.`;
    }

    function dfsCodeLines(s){
      if (s.phase === 'done') return ['12'];
      if (s.phase === 'skip') return ['5','6','7'];
      if (s.phase === 'visit') return ['5','8','9','10','11'];
      return ['2','3'];
    }

    function reset(){
      gen = dfsSteps();
      render({stack:[start], visited:new Set(), current:null, edge:null, phase:'init'});
      highlightCode('dfs-code', ['2','3']);
      stepline.innerHTML = t('instrDFS');
      els.stack.textContent = `[ ${start} ]`;
      els.current.textContent = '–';
      els.visited.textContent = 0;
      stopPlaying();
      playBtn.disabled = false; stepBtn.disabled = false;
    }

    function stepOnce(){
      const r = gen.next();
      if (!r.done){
        const s = r.value;
        render(s);
        highlightCode('dfs-code', dfsCodeLines(s));
        if (s.phase === 'done') SoundEngine.done();
        else if (s.phase === 'skip') SoundEngine.step();
        else if (s.edge) SoundEngine.discover();
        else SoundEngine.step();
        stepline.innerHTML = describe(s);
        els.stack.textContent = s.stack.length ? `[ ${s.stack.join(', ')} ]` : '[ ]';
        els.current.textContent = s.current || '–';
        els.visited.textContent = s.visited.size;
        return true;
      } else { stopPlaying(); playBtn.disabled = true; stepBtn.disabled = true; return false; }
    }

    function stopPlaying(){ playing=false; playBtn.textContent=t('btnPlay'); if(timer){clearInterval(timer); timer=null;} }

    playBtn.addEventListener('click', () => {
      if (playing){ stopPlaying(); return; }
      playing = true; playBtn.textContent = t('btnPause');
      timer = setInterval(() => { if(!stepOnce()) stopPlaying(); }, speedToDelay(+speedInput.value));
    });
    stepBtn.addEventListener('click', () => { stopPlaying(); stepOnce(); });
    resetBtn.addEventListener('click', reset);
    speedInput.addEventListener('input', () => {
      if (playing){ clearInterval(timer); timer = setInterval(() => { if(!stepOnce()) stopPlaying(); }, speedToDelay(+speedInput.value)); }
    });

    renderStartButtons();
    langRefreshCallbacks.push(() => { renderStartButtons(); reset(); });
    reset();
  })();

  /* ============================================================
     SPECIMEN 04 — TWO POINTERS
     ============================================================ */
  (function twoPointers(){
    const svg = document.getElementById('tp-svg');
    const stepline = document.getElementById('tp-stepline');
    const targetsWrap = document.getElementById('tp-targets');
    const els = { left:document.getElementById('tp-left'), right:document.getElementById('tp-right'), sum:document.getElementById('tp-sum'), steps:document.getElementById('tp-steps') };
    const playBtn = document.getElementById('tp-play');
    const stepBtn = document.getElementById('tp-step');
    const resetBtn = document.getElementById('tp-reset');
    const speedInput = document.getElementById('tp-speed');

    const arr = [2, 7, 11, 15, 18, 24, 31, 42];
    let target = 29;
    let gen, timer=null, playing=false, stepCount=0;

    function renderTargetButtons(){
      targetsWrap.innerHTML = '';
      [17, 26, 29, 50].forEach(v => {
        const b = document.createElement('button');
        b.textContent = `target = ${v}`;
        if (v === target) b.classList.add('active');
        b.addEventListener('click', () => { target = v; renderTargetButtons(); reset(); });
        targetsWrap.appendChild(b);
      });
    }

    function* twoPointerSteps(){
      let l = 0, r = arr.length - 1;
      while (l < r){
        const s = arr[l] + arr[r];
        yield {l, r, sum:s, found: s === target, exhausted:false};
        if (s === target) return;
        else if (s < target) l++;
        else r--;
      }
      yield {l, r, sum:null, found:false, exhausted:true};
    }

    function render(state){
      svg.innerHTML = '';
      const n = arr.length;
      const padX = 40, gap = (760 - padX*2)/n, barW = gap*0.62;
      svg.appendChild(el('line', {x1:padX-10, y1:110, x2:760-padX+10, y2:110, stroke:'var(--ink)', 'stroke-width':1}));

      arr.forEach((v, idx) => {
        const x = padX + idx*gap + (gap-barW)/2;
        let fill = 'var(--paper-dark)';
        if (state && !state.exhausted && idx > state.l && idx < state.r) fill = 'var(--viz-dim)';
        if (state && (idx === state.l || idx === state.r)) fill = state.found ? 'var(--viz-found)' : 'var(--mustard)';
        svg.appendChild(el('rect', {x, y:70, width:barW, height:40, fill, stroke:'var(--ink)', 'stroke-width':1}));
        const label = el('text', {x:x+barW/2, y:95, 'text-anchor':'middle', class:'bar-label mono', 'font-size':'13'});
        label.textContent = v;
        svg.appendChild(label);
        const idxLabel = el('text', {x:x+barW/2, y:128, 'text-anchor':'middle', class:'bar-label mono', opacity:0.5, 'font-size':'9'});
        idxLabel.textContent = idx;
        svg.appendChild(idxLabel);
      });

      if (state && !state.exhausted){
        ['l','r'].forEach(key => {
          const idx = state[key];
          const x = padX + idx*gap + gap/2;
          const t = el('text', {x, y:150, 'text-anchor':'middle', class:'bar-label mono', fill:'var(--ink-soft)', 'font-size':'11'});
          t.textContent = key.toUpperCase();
          svg.appendChild(t);
          svg.appendChild(el('line', {x1:x, y1:143, x2:x, y2:112, class:'leader'}));
        });
      }

      const targetTxt = el('text', {x:380, y:20, 'text-anchor':'middle', class:'bar-label mono', 'font-size':'13'});
      targetTxt.textContent = state && !state.exhausted ? `arr[L] + arr[R] = ${arr[state.l]} + ${arr[state.r]} = ${state.sum}` : `target = ${target}`;
      svg.appendChild(targetTxt);
    }

    function describe(state){
      if (currentLang === 'uz'){
        if (state.exhausted) return `Pointer'lar kesishdi — <b>${target}'ga teng juftlik yo'q.</b>`;
        if (state.found) return `arr[L] + arr[R] = ${state.sum} — <b>topildi!</b>`;
        if (state.sum < target) return `Sum ${state.sum} juda kichik — <b>left</b> pointer'ni siljiting.`;
        return `Sum ${state.sum} juda katta — <b>right</b> pointer'ni siljiting.`;
      }
      if (state.exhausted) return `Pointers crossed — <b>no pair sums to ${target}.</b>`;
      if (state.found) return `arr[L] + arr[R] = ${state.sum} — <b>match found!</b>`;
      if (state.sum < target) return `Sum ${state.sum} is too small — move <b>left</b> pointer up.`;
      return `Sum ${state.sum} is too big — move <b>right</b> pointer down.`;
    }

    function tpCodeLines(s){
      if (s.exhausted) return ['3','11'];
      if (s.found) return ['4','5','6'];
      if (s.sum < target) return ['4','5','7','8'];
      return ['4','5','9','10'];
    }

    function reset(){
      gen = twoPointerSteps();
      stepCount = 0;
      els.left.textContent = 0; els.right.textContent = arr.length-1; els.sum.textContent = '–'; els.steps.textContent = 0;
      render({l:0, r:arr.length-1, sum:arr[0]+arr[arr.length-1], found:false, exhausted:false});
      highlightCode('tp-code', ['2','3']);
      stepline.innerHTML = t('instrTP');
      stopPlaying();
      playBtn.disabled = false; stepBtn.disabled = false;
    }

    function stepOnce(){
      const r = gen.next();
      if (!r.done){
        const s = r.value;
        render(s);
        highlightCode('tp-code', tpCodeLines(s));
        if (s.found) SoundEngine.success();
        else if (s.exhausted) SoundEngine.fail();
        else SoundEngine.step();
        stepline.innerHTML = describe(s);
        els.left.textContent = s.exhausted ? '–' : s.l;
        els.right.textContent = s.exhausted ? '–' : s.r;
        els.sum.textContent = s.exhausted ? '–' : s.sum;
        stepCount++;
        els.steps.textContent = stepCount;
        return true;
      } else { stopPlaying(); playBtn.disabled = true; stepBtn.disabled = true; return false; }
    }

    function stopPlaying(){ playing=false; playBtn.textContent=t('btnPlay'); if(timer){clearInterval(timer); timer=null;} }

    playBtn.addEventListener('click', () => {
      if (playing){ stopPlaying(); return; }
      playing = true; playBtn.textContent = t('btnPause');
      timer = setInterval(() => { if(!stepOnce()) stopPlaying(); }, speedToDelay(+speedInput.value));
    });
    stepBtn.addEventListener('click', () => { stopPlaying(); stepOnce(); });
    resetBtn.addEventListener('click', reset);
    speedInput.addEventListener('input', () => {
      if (playing){ clearInterval(timer); timer = setInterval(() => { if(!stepOnce()) stopPlaying(); }, speedToDelay(+speedInput.value)); }
    });

    renderTargetButtons();
    langRefreshCallbacks.push(() => { renderTargetButtons(); reset(); });
    reset();
  })();

  /* ============================================================
     SPECIMEN 05 — SLIDING WINDOW
     ============================================================ */
  (function slidingWindow(){
    const svg = document.getElementById('sw-svg');
    const stepline = document.getElementById('sw-stepline');
    const els = { window:document.getElementById('sw-window'), sum:document.getElementById('sw-sum'), max:document.getElementById('sw-max') };
    const playBtn = document.getElementById('sw-play');
    const stepBtn = document.getElementById('sw-step');
    const resetBtn = document.getElementById('sw-reset');
    const speedInput = document.getElementById('sw-speed');

    const arr = [4, 2, 1, 7, 8, 1, 2, 8, 1, 0];
    const k = 3;
    let gen, timer=null, playing=false, bestSeen=0;

    function* windowSteps(){
      let windowSum = 0;
      for (let i=0;i<k;i++) windowSum += arr[i];
      let maxSum = windowSum, maxStart = 0;
      yield {start:0, end:k-1, windowSum, maxSum, maxStart, phase:'init'};
      for (let i=k;i<arr.length;i++){
        windowSum += arr[i] - arr[i-k];
        const start = i-k+1;
        if (windowSum > maxSum){ maxSum = windowSum; maxStart = start; }
        yield {start, end:i, windowSum, maxSum, maxStart, phase:'slide'};
      }
      yield {start:maxStart, end:maxStart+k-1, windowSum:maxSum, maxSum, maxStart, phase:'done'};
    }

    function render(state){
      svg.innerHTML = '';
      const n = arr.length;
      const max = Math.max(...arr);
      const padX = 30, chartH = 130, gap = (760-padX*2)/n, barW = gap*0.62;
      svg.appendChild(el('line', {x1:padX-10, y1:170, x2:760-padX+10, y2:170, stroke:'var(--ink)', 'stroke-width':1}));

      const wx = padX + state.start*gap + (gap-barW)/2 - 6;
      const ww = (state.end - state.start + 1)*gap - (gap-barW) + 12;
      svg.appendChild(el('rect', {x:wx, y:20, width:ww, height:160, fill:'var(--mustard)', opacity:0.14, stroke:'var(--mustard)', 'stroke-width':1.5, 'stroke-dasharray':'4 3'}));

      arr.forEach((v, idx) => {
        const h = (v/max)*chartH;
        const x = padX + idx*gap + (gap-barW)/2;
        const y = 170-h;
        const inWindow = idx >= state.start && idx <= state.end;
        svg.appendChild(el('rect', {x, y, width:barW, height:h, fill: inWindow ? 'var(--mustard)' : 'var(--paper-dark)', stroke:'var(--ink)', 'stroke-width':1}));
        const label = el('text', {x:x+barW/2, y:186, 'text-anchor':'middle', class:'bar-label mono'});
        label.textContent = v;
        svg.appendChild(label);
      });

      const t = el('text', {x:380, y:10, 'text-anchor':'middle', class:'bar-label mono', 'font-size':'12'});
      t.textContent = `window [${state.start}..${state.end}]  sum = ${state.windowSum}`;
      svg.appendChild(t);
    }

    function describe(state){
      if (currentLang === 'uz'){
        if (state.phase === 'done') return `Eng yaxshi window: <b>[${state.maxStart}..${state.maxStart+k-1}]</b>, sum <b>${state.maxSum}</b>.`;
        if (state.phase === 'init') return `Boshlang'ich window — birinchi ${k} ta element — sum = ${state.windowSum}.`;
        return `O'ngga siljish: chiqib ketgan qiymat ayiriladi, kirgan qiymat qo'shiladi — sum = ${state.windowSum}.`;
      }
      if (state.phase === 'done') return `Best window: <b>[${state.maxStart}..${state.maxStart+k-1}]</b> with sum <b>${state.maxSum}</b>.`;
      if (state.phase === 'init') return `Starting window is the first ${k} elements — sum = ${state.windowSum}.`;
      return `Slide right: drop the leaving value, add the entering one — sum = ${state.windowSum}.`;
    }

    function swCodeLines(s){
      if (s.phase === 'done') return ['7'];
      if (s.phase === 'init') return ['2','3'];
      return ['4','5','6'];
    }

    function reset(){
      gen = windowSteps();
      const initSum = arr.slice(0,k).reduce((a,b)=>a+b,0);
      bestSeen = initSum;
      els.window.textContent = `[0..${k-1}]`; els.sum.textContent = initSum; els.max.textContent = initSum;
      render({start:0, end:k-1, windowSum:initSum, phase:'ready'});
      highlightCode('sw-code', ['2','3']);
      stepline.innerHTML = t('instrSW');
      stopPlaying();
      playBtn.disabled = false; stepBtn.disabled = false;
    }

    function stepOnce(){
      const r = gen.next();
      if (!r.done){
        const s = r.value;
        render(s);
        highlightCode('sw-code', swCodeLines(s));
        if (s.phase === 'done') SoundEngine.done();
        else if (s.maxSum > bestSeen) { SoundEngine.success(); bestSeen = s.maxSum; }
        else SoundEngine.step();
        stepline.innerHTML = describe(s);
        els.window.textContent = `[${s.start}..${s.end}]`;
        els.sum.textContent = s.windowSum;
        els.max.textContent = s.maxSum;
        return true;
      } else { stopPlaying(); playBtn.disabled = true; stepBtn.disabled = true; return false; }
    }

    function stopPlaying(){ playing=false; playBtn.textContent=t('btnPlay'); if(timer){clearInterval(timer); timer=null;} }

    playBtn.addEventListener('click', () => {
      if (playing){ stopPlaying(); return; }
      playing = true; playBtn.textContent = t('btnPause');
      timer = setInterval(() => { if(!stepOnce()) stopPlaying(); }, speedToDelay(+speedInput.value));
    });
    stepBtn.addEventListener('click', () => { stopPlaying(); stepOnce(); });
    resetBtn.addEventListener('click', reset);
    speedInput.addEventListener('input', () => {
      if (playing){ clearInterval(timer); timer = setInterval(() => { if(!stepOnce()) stopPlaying(); }, speedToDelay(+speedInput.value)); }
    });

    langRefreshCallbacks.push(reset);
    reset();
  })();

  /* ============================================================
     SPECIMEN 06 — FAST & SLOW POINTERS
     ============================================================ */
  (function fastSlow(){
    const svg = document.getElementById('fs-svg');
    const stepline = document.getElementById('fs-stepline');
    const els = { slow:document.getElementById('fs-slow'), fast:document.getElementById('fs-fast'), result:document.getElementById('fs-result') };
    const playBtn = document.getElementById('fs-play');
    const stepBtn = document.getElementById('fs-step');
    const resetBtn = document.getElementById('fs-reset');
    const speedInput = document.getElementById('fs-speed');

    const next = {0:1, 1:2, 2:3, 3:4, 4:5, 5:6, 6:2};
    const nodePos = {
      0:{x:60,y:130}, 1:{x:180,y:130}, 2:{x:300,y:130},
      3:{x:380,y:60}, 4:{x:480,y:60}, 5:{x:560,y:130}, 6:{x:480,y:200},
    };
    let gen, timer=null, playing=false;

    function* floydSteps(){
      let slow = 0, fast = 0;
      yield {slow, fast, meet:false};
      while (true){
        slow = next[slow];
        fast = next[next[fast]];
        yield {slow, fast, meet: slow === fast};
        if (slow === fast) return;
      }
    }

    function render(state){
      svg.innerHTML = '';
      const stemEdges = [[0,1],[1,2]];
      const loopEdges = [[2,3],[3,4],[4,5],[5,6]];
      stemEdges.concat(loopEdges).forEach(([a,b]) => {
        svg.appendChild(el('line', {x1:nodePos[a].x, y1:nodePos[a].y, x2:nodePos[b].x, y2:nodePos[b].y, stroke:'var(--ink)', 'stroke-width':1.4, opacity:0.6}));
      });
      const p6 = nodePos[6], p2 = nodePos[2];
      svg.appendChild(el('path', {d:`M ${p6.x} ${p6.y} Q 390 290 ${p2.x} ${p2.y}`, stroke:'var(--ink)', 'stroke-width':1.4, fill:'none', opacity:0.6}));

      Object.keys(nodePos).forEach(kStr => {
        const k = +kStr;
        const {x,y} = nodePos[k];
        let fill = 'var(--paper-dark)';
        if (state.slow === k && state.fast === k) fill = state.meet ? 'var(--viz-found)' : 'var(--mustard)';
        else if (state.slow === k) fill = 'var(--mustard)';
        else if (state.fast === k) fill = 'var(--viz-fast)';
        svg.appendChild(el('circle', {cx:x, cy:y, r:20, fill, stroke:'var(--ink)', 'stroke-width':1.4}));
        const t = el('text', {x, y:y+5, 'text-anchor':'middle', class:'bar-label mono', 'font-size':'12'});
        t.textContent = k;
        svg.appendChild(t);
      });

      if (state.slow !== state.fast){
        const sp = nodePos[state.slow], fp = nodePos[state.fast];
        const st = el('text', {x:sp.x, y:sp.y+38, 'text-anchor':'middle', class:'bar-label mono', fill:'var(--mustard)', 'font-size':'11'});
        st.textContent = 'S'; svg.appendChild(st);
        const ft = el('text', {x:fp.x, y:fp.y-28, 'text-anchor':'middle', class:'bar-label mono', fill:'var(--rust)', 'font-size':'11'});
        ft.textContent = 'F'; svg.appendChild(ft);
      } else {
        const p = nodePos[state.slow];
        const mt = el('text', {x:p.x, y:p.y-32, 'text-anchor':'middle', class:'bar-label mono', fill:'var(--rust)', 'font-size':'12'});
        mt.textContent = state.meet ? 'S = F — MEET' : 'S = F (start)';
        svg.appendChild(mt);
      }
    }

    function describe(state){
      if (currentLang === 'uz'){
        if (state.meet) return `Ikkala pointer <b>${state.slow}</b>-node'da uchrashdi — <b>cycle tasdiqlandi.</b>`;
        if (state.slow === state.fast) return `Ikkala pointer <b>${state.slow}</b>-node'dan birga boshlandi.`;
        return `slow <b>${state.slow}</b>-node'ga o'tdi, fast <b>${state.fast}</b>-node'ga sakradi.`;
      }
      if (state.meet) return `Both pointers land on node <b>${state.slow}</b> — <b>cycle confirmed.</b>`;
      if (state.slow === state.fast) return `Both pointers start together at node <b>${state.slow}</b>.`;
      return `slow moves to node <b>${state.slow}</b>, fast jumps to node <b>${state.fast}</b>.`;
    }

    function fsCodeLines(state){
      if (state.meet) return ['6','7'];
      if (state.slow === state.fast) return ['2','3'];
      return ['4','5'];
    }

    function reset(){
      gen = floydSteps();
      els.slow.textContent = 0; els.fast.textContent = 0; els.result.textContent = currentLang === 'uz' ? "ishlayapti" : 'running';
      render({slow:0, fast:0, meet:false});
      highlightCode('fs-code', ['2','3']);
      stepline.innerHTML = t('instrFS');
      stopPlaying();
      playBtn.disabled = false; stepBtn.disabled = false;
    }

    function stepOnce(){
      const r = gen.next();
      if (!r.done){
        const s = r.value;
        render(s);
        highlightCode('fs-code', fsCodeLines(s));
        if (s.meet) SoundEngine.success();
        else SoundEngine.step();
        stepline.innerHTML = describe(s);
        els.slow.textContent = s.slow; els.fast.textContent = s.fast;
        els.result.textContent = s.meet ? (currentLang === 'uz' ? "cycle topildi" : 'cycle detected') : (currentLang === 'uz' ? "ishlayapti" : 'running');
        return true;
      } else { stopPlaying(); playBtn.disabled = true; stepBtn.disabled = true; return false; }
    }

    function stopPlaying(){ playing=false; playBtn.textContent=t('btnPlay'); if(timer){clearInterval(timer); timer=null;} }

    playBtn.addEventListener('click', () => {
      if (playing){ stopPlaying(); return; }
      playing = true; playBtn.textContent = t('btnPause');
      timer = setInterval(() => { if(!stepOnce()) stopPlaying(); }, speedToDelay(+speedInput.value));
    });
    stepBtn.addEventListener('click', () => { stopPlaying(); stepOnce(); });
    resetBtn.addEventListener('click', reset);
    speedInput.addEventListener('input', () => {
      if (playing){ clearInterval(timer); timer = setInterval(() => { if(!stepOnce()) stopPlaying(); }, speedToDelay(+speedInput.value)); }
    });

    langRefreshCallbacks.push(reset);
    reset();
  })();

  /* ============================================================
     SPECIMEN 07 — PREFIX SUM + HASH MAP
     ============================================================ */
  (function prefixSum(){
    const svg = document.getElementById('ps-svg');
    const stepline = document.getElementById('ps-stepline');
    const els = { total:document.getElementById('ps-total'), need:document.getElementById('ps-need'), count:document.getElementById('ps-count') };
    const playBtn = document.getElementById('ps-play');
    const stepBtn = document.getElementById('ps-step');
    const resetBtn = document.getElementById('ps-reset');
    const speedInput = document.getElementById('ps-speed');

    const arr = [3, 4, 7, 2, -3, 1, 4, 2];
    const k = 7;
    let gen, timer=null, playing=false;

    function* prefixSteps(){
      let total = 0, count = 0;
      const seen = {0:1};
      yield {phase:'init', i:-1, total, count, need:null, foundCount:0};
      for (let i=0;i<arr.length;i++){
        total += arr[i];
        const need = total - k;
        const foundCount = seen[need] || 0;
        count += foundCount;
        yield {phase:'check', i, total, count, need, foundCount};
        seen[total] = (seen[total]||0) + 1;
        yield {phase:'record', i, total, count, need, foundCount};
      }
      yield {phase:'done', i:arr.length-1, total, count, need:null, foundCount:0};
    }

    function render(state){
      svg.innerHTML = '';
      const n = arr.length;
      const padX = 30, gap = (760-padX*2)/n, barW = gap*0.6;
      const baseline = 140, scale = 10;
      svg.appendChild(el('line', {x1:padX-10, y1:baseline, x2:760-padX+10, y2:baseline, stroke:'var(--ink)', 'stroke-width':1}));

      arr.forEach((v, idx) => {
        const x = padX + idx*gap + (gap-barW)/2;
        const h = Math.abs(v)*scale;
        const y = v >= 0 ? baseline-h : baseline;
        let fill = 'var(--paper-dark)';
        if (state.i === idx){
          fill = state.phase === 'record' ? 'var(--viz-done)' : (state.foundCount > 0 ? 'var(--viz-found)' : 'var(--mustard)');
        }
        svg.appendChild(el('rect', {x, y, width:barW, height:Math.max(h,2), fill, stroke:'var(--ink)', 'stroke-width':1}));
        const label = el('text', {x:x+barW/2, y: v>=0 ? y-6 : y+h+14, 'text-anchor':'middle', class:'bar-label mono', 'font-size':'12'});
        label.textContent = v;
        svg.appendChild(label);
      });

      const overlayText = el('text', {x:380, y:20, 'text-anchor':'middle', class:'bar-label mono', 'font-size':'12'});
      overlayText.textContent = state.phase === 'init'
        ? (currentLang === 'uz' ? "skanerlash boshlanmadi — seen = { 0: 1 }" : 'scanning not started — seen = { 0: 1 }')
        : `total=${state.total}  need=${state.need}  seen[need]=${state.foundCount}`;
      svg.appendChild(overlayText);
    }

    function describe(state){
      if (currentLang === 'uz'){
        if (state.phase === 'init') return "Running total 0'dan boshlanadi. seen = { 0: 1 }.";
        if (state.phase === 'check'){
          return state.foundCount > 0
            ? `total = ${state.total}, need ${state.need} — bu qiymat ilgari <b>${state.foundCount}</b> marta ko'rilgan. Mos keldi!`
            : `total = ${state.total}, need ${state.need} — hali ko'rilmagan.`;
        }
        if (state.phase === 'record') return `total = ${state.total} seen map'ga yozilyapti.`;
        return `Skanerlash tugadi — <b>${state.count}</b> ta subarray k'ga teng.`;
      }
      if (state.phase === 'init') return 'Running total starts at 0. seen = { 0: 1 }.';
      if (state.phase === 'check'){
        return state.foundCount > 0
          ? `total = ${state.total}, need ${state.need} — seen it <b>${state.foundCount}</b> time(s) before. Match!`
          : `total = ${state.total}, need ${state.need} — not seen yet.`;
      }
      if (state.phase === 'record') return `Recording total = ${state.total} in the seen map.`;
      return `Scan complete — <b>${state.count}</b> subarrays sum to k.`;
    }

    function psCodeLines(state){
      if (state.phase === 'init') return ['2','3'];
      if (state.phase === 'check') return ['5','6','7'];
      if (state.phase === 'record') return ['8'];
      return ['9'];
    }

    function reset(){
      gen = prefixSteps();
      els.total.textContent = 0; els.need.textContent = '–'; els.count.textContent = 0;
      render({phase:'init', i:-1, total:0, count:0, need:null, foundCount:0});
      highlightCode('ps-code', ['2','3']);
      stepline.innerHTML = 'Press <b>Play</b> or <b>Step</b> to scan the array.';
      stopPlaying();
      playBtn.disabled = false; stepBtn.disabled = false;
    }

    function stepOnce(){
      const r = gen.next();
      if (!r.done){
        const s = r.value;
        render(s);
        highlightCode('ps-code', psCodeLines(s));
        if (s.phase === 'done') SoundEngine.done();
        else if (s.phase === 'check' && s.foundCount > 0) SoundEngine.success();
        else if (s.phase === 'check') SoundEngine.step();
        stepline.innerHTML = describe(s);
        els.total.textContent = s.total;
        els.need.textContent = s.need === null ? '–' : s.need;
        els.count.textContent = s.count;
        return true;
      } else { stopPlaying(); playBtn.disabled = true; stepBtn.disabled = true; return false; }
    }

    function stopPlaying(){ playing=false; playBtn.textContent=t('btnPlay'); if(timer){clearInterval(timer); timer=null;} }

    playBtn.addEventListener('click', () => {
      if (playing){ stopPlaying(); return; }
      playing = true; playBtn.textContent = t('btnPause');
      timer = setInterval(() => { if(!stepOnce()) stopPlaying(); }, speedToDelay(+speedInput.value));
    });
    stepBtn.addEventListener('click', () => { stopPlaying(); stepOnce(); });
    resetBtn.addEventListener('click', reset);
    speedInput.addEventListener('input', () => {
      if (playing){ clearInterval(timer); timer = setInterval(() => { if(!stepOnce()) stopPlaying(); }, speedToDelay(+speedInput.value)); }
    });

    langRefreshCallbacks.push(reset);
    reset();
  })();

  /* ============================================================
     SPECIMEN 08 — 1D DYNAMIC PROGRAMMING
     ============================================================ */
  (function dp1d(){
    const svg = document.getElementById('dp-svg');
    const stepline = document.getElementById('dp-stepline');
    const els = { i:document.getElementById('dp-i'), formula:document.getElementById('dp-formula'), answer:document.getElementById('dp-answer') };
    const playBtn = document.getElementById('dp-play');
    const stepBtn = document.getElementById('dp-step');
    const resetBtn = document.getElementById('dp-reset');
    const speedInput = document.getElementById('dp-speed');

    const n = 8;
    let gen, timer=null, playing=false;

    function* dpSteps(){
      const dp = new Array(n+1).fill(null);
      dp[1] = 1; dp[2] = 2;
      yield {dp:dp.slice(), i:2, phase:'base'};
      for (let i=3;i<=n;i++){
        dp[i] = dp[i-1] + dp[i-2];
        yield {dp:dp.slice(), i, phase:'fill'};
      }
      yield {dp:dp.slice(), i:n, phase:'done'};
    }

    function render(state){
      svg.innerHTML = '';
      const padX = 40, gap = (760-padX*2)/n, cellW = gap*0.78, cellY = 90, cellH = 60;
      for (let i=1;i<=n;i++){
        const x = padX + (i-1)*gap + (gap-cellW)/2;
        let fill = 'var(--paper-dark)';
        if (state.dp[i] != null) fill = 'var(--viz-done)';
        if (state.i === i && state.phase !== 'done') fill = 'var(--mustard)';
        if (state.i === i && state.phase === 'done') fill = 'var(--viz-found)';
        svg.appendChild(el('rect', {x, y:cellY, width:cellW, height:cellH, fill, stroke:'var(--ink)', 'stroke-width':1}));
        const val = el('text', {x:x+cellW/2, y:cellY+38, 'text-anchor':'middle', class:'bar-label mono', 'font-size':'16'});
        val.textContent = state.dp[i] != null ? state.dp[i] : '·';
        svg.appendChild(val);
        const idxLabel = el('text', {x:x+cellW/2, y:cellY+cellH+16, 'text-anchor':'middle', class:'bar-label mono', opacity:0.55, 'font-size':'10'});
        idxLabel.textContent = `dp[${i}]`;
        svg.appendChild(idxLabel);
      }
      if (state.phase === 'fill'){
        [state.i-1, state.i-2].forEach(src => {
          const xSrc = padX + (src-1)*gap + gap/2;
          const xDst = padX + (state.i-1)*gap + gap/2;
          svg.appendChild(el('line', {x1:xSrc, y1:cellY-6, x2:xDst, y2:cellY-6, class:'leader'}));
        });
        const t = el('text', {x:380, y:30, 'text-anchor':'middle', class:'bar-label mono', 'font-size':'12'});
        t.textContent = `dp[${state.i}] = dp[${state.i-1}] + dp[${state.i-2}] = ${state.dp[state.i-1]} + ${state.dp[state.i-2]} = ${state.dp[state.i]}`;
        svg.appendChild(t);
      }
    }

    function describe(state){
      if (currentLang === 'uz'){
        if (state.phase === 'base') return `Bazaviy holatlar: dp[1] = 1, dp[2] = 2.`;
        if (state.phase === 'fill') return `dp[${state.i}] = dp[${state.i-1}] + dp[${state.i-2}] = <b>${state.dp[state.i]}</b>.`;
        return `Jadval to'ldi — ${n} ta zinapoyaga <b>${state.dp[n]}</b> xil yo'l bilan chiqish mumkin.`;
      }
      if (state.phase === 'base') return `Base cases: dp[1] = 1, dp[2] = 2.`;
      if (state.phase === 'fill') return `dp[${state.i}] = dp[${state.i-1}] + dp[${state.i-2}] = <b>${state.dp[state.i]}</b>.`;
      return `Table complete — <b>${state.dp[n]}</b> distinct ways to climb ${n} stairs.`;
    }

    function dpCodeLines(state){
      if (state.phase === 'base') return ['4','5'];
      if (state.phase === 'fill') return ['6','7'];
      return ['8'];
    }

    function reset(){
      gen = dpSteps();
      els.i.textContent = '–'; els.formula.textContent = '–'; els.answer.textContent = '–';
      render({dp:new Array(n+1).fill(null), i:-1, phase:'ready'});
      highlightCode('dp-code', ['1']);
      stepline.innerHTML = t('instrDP');
      stopPlaying();
      playBtn.disabled = false; stepBtn.disabled = false;
    }

    function stepOnce(){
      const r = gen.next();
      if (!r.done){
        const s = r.value;
        render(s);
        highlightCode('dp-code', dpCodeLines(s));
        if (s.phase === 'done') SoundEngine.done();
        else SoundEngine.step();
        stepline.innerHTML = describe(s);
        els.i.textContent = s.i;
        els.formula.textContent = s.phase === 'fill' ? `${s.dp[s.i-1]} + ${s.dp[s.i-2]} = ${s.dp[s.i]}` : '–';
        els.answer.textContent = s.phase === 'done' ? s.dp[n] : '–';
        return true;
      } else { stopPlaying(); playBtn.disabled = true; stepBtn.disabled = true; return false; }
    }

    function stopPlaying(){ playing=false; playBtn.textContent=t('btnPlay'); if(timer){clearInterval(timer); timer=null;} }

    playBtn.addEventListener('click', () => {
      if (playing){ stopPlaying(); return; }
      playing = true; playBtn.textContent = t('btnPause');
      timer = setInterval(() => { if(!stepOnce()) stopPlaying(); }, speedToDelay(+speedInput.value));
    });
    stepBtn.addEventListener('click', () => { stopPlaying(); stepOnce(); });
    resetBtn.addEventListener('click', reset);
    speedInput.addEventListener('input', () => {
      if (playing){ clearInterval(timer); timer = setInterval(() => { if(!stepOnce()) stopPlaying(); }, speedToDelay(+speedInput.value)); }
    });

    langRefreshCallbacks.push(reset);
    reset();
  })();

})();
