(function(){
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var VIEW_W = 340;
  var PAD_X = 10;
  var GAP = 6;
  var BASELINE = 130;
  var MAX_BAR_H = 110;
  var PLACEHOLDER_H = 6;

  /* ---------- frame generation ---------- */

  function cloneState(state){
    var copy = {};
    Object.keys(state).forEach(function(k){ copy[k] = state[k]; });
    return copy;
  }

  function buildDpFrames(n){
    var dp = {};
    var state = {};
    for (var i = 1; i <= n; i++) state[i] = 'unfilled';

    var frames = [];
    dp[1] = 1; dp[2] = 2;
    state[1] = 'filled'; state[2] = 'filled';
    frames.push({ state: cloneState(state), dp: Object.assign({}, dp), holdMs: 550 });

    for (var i2 = 3; i2 <= n; i2++) {
      var sourceState = cloneState(state);
      sourceState[i2 - 1] = 'source';
      sourceState[i2 - 2] = 'source';
      frames.push({ state: sourceState, dp: Object.assign({}, dp), holdMs: 550 });

      dp[i2] = dp[i2 - 1] + dp[i2 - 2];
      state[i2] = 'filled';
      frames.push({ state: cloneState(state), dp: Object.assign({}, dp), holdMs: 750 });
    }

    frames[frames.length - 1].holdMs = 1200;
    return frames;
  }

  /* ---------- rendering ---------- */

  function slotColors(s){
    if (s === 'source') return { fill: 'var(--paper-dark)', stroke: 'var(--rust)', width: 2.5 };
    if (s === 'filled') return { fill: 'var(--mustard)', stroke: 'var(--ink)', width: 1.5 };
    return { fill: 'var(--paper-dark)', stroke: 'var(--ink)', width: 1.5 };
  }

  var caches = new WeakMap();

  function renderFrame(svgEl, frame, n, maxValue){
    var cache = caches.get(svgEl);
    var usableWidth = VIEW_W - PAD_X * 2 - GAP * (n - 1);
    var barWidth = usableWidth / n;

    if (!cache) {
      while (svgEl.firstChild) svgEl.removeChild(svgEl.firstChild);
      var rects = {};
      for (var i = 1; i <= n; i++) {
        var rect = document.createElementNS(SVG_NS, 'rect');
        svgEl.appendChild(rect);
        rects[i] = rect;
      }
      cache = { rects: rects };
      caches.set(svgEl, cache);
    }

    for (var slot = 1; slot <= n; slot++) {
      var rect = cache.rects[slot];
      var s = frame.state[slot];
      var value = frame.dp[slot];
      var h = (s === 'unfilled' || value === undefined) ? PLACEHOLDER_H : (value / maxValue) * MAX_BAR_H;
      var x = PAD_X + (slot - 1) * (barWidth + GAP);
      var y = BASELINE - h;
      var colors = slotColors(s);
      rect.setAttribute('x', x);
      rect.setAttribute('y', y);
      rect.setAttribute('width', barWidth);
      rect.setAttribute('height', h);
      rect.setAttribute('fill', colors.fill);
      rect.setAttribute('stroke', colors.stroke);
      rect.setAttribute('stroke-width', colors.width);
    }
  }

  /* ---------- playback (single pass, replayable) ---------- */

  function createPlayer(svgEl, frames, n, maxValue){
    var pendingTimeout = null;

    function play(){
      if (pendingTimeout !== null) {
        clearTimeout(pendingTimeout);
        pendingTimeout = null;
      }
      var index = 0;
      function tick(){
        renderFrame(svgEl, frames[index], n, maxValue);
        var hold = frames[index].holdMs;
        index++;
        if (index >= frames.length) {
          pendingTimeout = null;
          return;
        }
        pendingTimeout = setTimeout(tick, hold);
      }
      tick();
    }

    return { play: play };
  }

  /* ---------- wiring ---------- */

  document.addEventListener('DOMContentLoaded', function(){
    var N = 6;
    var MAX_VALUE = 13;

    var svgEl = document.getElementById('bs-intuition-svg');
    if (svgEl) {
      var frames = buildDpFrames(N);
      var player = createPlayer(svgEl, frames, N, MAX_VALUE);
      player.play();

      var replayBtn = document.getElementById('bs-viz-replay');
      if (replayBtn) {
        replayBtn.addEventListener('click', function(){ player.play(); });
      }
    }

    var howItWorksSvg = document.getElementById('bs-howitworks-svg');
    if (howItWorksSvg) {
      var allFrames = buildDpFrames(N);
      var stepFrames = [
        allFrames[0], allFrames[0], allFrames[0], allFrames[0],
        allFrames[1], allFrames[2], allFrames[8], allFrames[7]
      ];
      var stepEls = document.querySelectorAll('#how-it-works [data-step]');

      function setActiveStep(step){
        stepEls.forEach(function(el){
          el.classList.toggle('active', el.getAttribute('data-step') === String(step));
        });
      }

      stepEls.forEach(function(el){
        el.addEventListener('click', function(){
          var step = parseInt(el.getAttribute('data-step'), 10);
          renderFrame(howItWorksSvg, stepFrames[step - 1], N, MAX_VALUE);
          setActiveStep(step);
        });
      });

      renderFrame(howItWorksSvg, stepFrames[0], N, MAX_VALUE);
      setActiveStep(1);
    }
  });
})();
