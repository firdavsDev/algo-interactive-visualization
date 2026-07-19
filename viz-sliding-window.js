(function(){
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var VIEW_W = 340;
  var VIEW_H = 140;
  var PAD_X = 10;
  var GAP = 6;
  var BASELINE = 130;
  var MAX_BAR_H = 110;
  var TOP_Y = 10;

  /* ---------- frame generation ---------- */

  function cloneBarStates(bars){
    return bars.map(function(b){ return { id: b.id, value: b.value, state: b.state }; });
  }

  function buildSlidingWindowFrames(values, k){
    var n = values.length;
    var bars = values.map(function(value, i){ return { id: i, value: value, state: 'default' }; });
    var frames = [];

    frames.push({ bars: cloneBarStates(bars), windowBox: null, holdMs: 550 });
    frames.push({ bars: cloneBarStates(bars), windowBox: { start: 0, end: k - 1 }, holdMs: 550 });

    var best = 0;
    for (var j = 0; j < k; j++) best += values[j];
    var bestStart = 0, bestEnd = k - 1;
    for (var j = 0; j < k; j++) bars[j].state = 'best';
    frames.push({ bars: cloneBarStates(bars), windowBox: { start: 0, end: k - 1 }, holdMs: 750 });

    var sum = best;
    for (var i = k; i < n; i++) {
      frames.push({ bars: cloneBarStates(bars), windowBox: { start: i - k + 1, end: i }, holdMs: 550 });

      sum = sum - values[i - k] + values[i];
      if (sum > best) {
        best = sum;
        for (var j2 = bestStart; j2 <= bestEnd; j2++) bars[j2].state = 'default';
        bestStart = i - k + 1;
        bestEnd = i;
        for (var j3 = bestStart; j3 <= bestEnd; j3++) bars[j3].state = 'best';
      }

      frames.push({ bars: cloneBarStates(bars), windowBox: { start: i - k + 1, end: i }, holdMs: 750 });
    }

    frames[frames.length - 1].holdMs = 1200;
    return frames;
  }

  /* ---------- rendering ---------- */

  function barColors(state){
    if (state === 'best') return { fill: 'var(--mustard)', stroke: 'var(--ink)' };
    return { fill: 'var(--paper-dark)', stroke: 'var(--ink)' };
  }

  var caches = new WeakMap();

  function renderFrame(svgEl, frame){
    var cache = caches.get(svgEl);
    var n = frame.bars.length;
    var usableWidth = VIEW_W - PAD_X * 2 - GAP * (n - 1);
    var barWidth = usableWidth / n;
    var maxValue = Math.max.apply(null, frame.bars.map(function(b){ return b.value; }));

    if (!cache) {
      while (svgEl.firstChild) svgEl.removeChild(svgEl.firstChild);
      var windowRect = document.createElementNS(SVG_NS, 'rect');
      windowRect.setAttribute('y', TOP_Y);
      windowRect.setAttribute('height', BASELINE - TOP_Y);
      windowRect.setAttribute('fill', 'var(--rust)');
      windowRect.setAttribute('fill-opacity', 0.14);
      windowRect.setAttribute('stroke', 'var(--rust)');
      windowRect.setAttribute('stroke-dasharray', '4 3');
      svgEl.appendChild(windowRect);

      var rects = {};
      frame.bars.forEach(function(bar){
        var rect = document.createElementNS(SVG_NS, 'rect');
        svgEl.appendChild(rect);
        rects[bar.id] = rect;
      });
      cache = { windowRect: windowRect, rects: rects };
      caches.set(svgEl, cache);
    }

    if (frame.windowBox) {
      var x1 = PAD_X + frame.windowBox.start * (barWidth + GAP);
      var x2 = PAD_X + frame.windowBox.end * (barWidth + GAP) + barWidth;
      cache.windowRect.setAttribute('x', x1);
      cache.windowRect.setAttribute('width', x2 - x1);
      cache.windowRect.setAttribute('opacity', 1);
    } else {
      cache.windowRect.setAttribute('opacity', 0);
    }

    frame.bars.forEach(function(bar){
      var rect = cache.rects[bar.id];
      var x = PAD_X + bar.id * (barWidth + GAP);
      var h = (bar.value / maxValue) * MAX_BAR_H;
      var y = BASELINE - h;
      var colors = barColors(bar.state);
      rect.setAttribute('x', x);
      rect.setAttribute('y', y);
      rect.setAttribute('width', barWidth);
      rect.setAttribute('height', h);
      rect.setAttribute('fill', colors.fill);
      rect.setAttribute('stroke', colors.stroke);
      rect.setAttribute('stroke-width', 1.5);
    });
  }

  /* ---------- playback (single pass, replayable) ---------- */

  function createPlayer(svgEl, frames){
    var pendingTimeout = null;

    function play(){
      if (pendingTimeout !== null) {
        clearTimeout(pendingTimeout);
        pendingTimeout = null;
      }
      var index = 0;
      function tick(){
        renderFrame(svgEl, frames[index]);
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
    var svgEl = document.getElementById('bs-intuition-svg');
    if (svgEl) {
      var frames = buildSlidingWindowFrames([2, 4, 7, 1, 5, 9, 3, 6], 3);
      var player = createPlayer(svgEl, frames);
      player.play();

      var replayBtn = document.getElementById('bs-viz-replay');
      if (replayBtn) {
        replayBtn.addEventListener('click', function(){ player.play(); });
      }
    }

    var howItWorksSvg = document.getElementById('bs-howitworks-svg');
    if (howItWorksSvg) {
      var allFrames = buildSlidingWindowFrames([2, 4, 7, 1, 5, 9, 3, 6], 3);
      var stepFrames = [
        allFrames[0], allFrames[1], allFrames[2], allFrames[3],
        allFrames[8], allFrames[9], allFrames[12]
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
          renderFrame(howItWorksSvg, stepFrames[step - 1]);
          setActiveStep(step);
        });
      });

      renderFrame(howItWorksSvg, stepFrames[0]);
      setActiveStep(1);
    }
  });
})();
