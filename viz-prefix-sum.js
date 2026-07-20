(function(){
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var VIEW_W = 340;
  var PAD_X = 10;
  var GAP = 6;
  var BASELINE = 130;
  var MAX_BAR_H = 110;
  var TOP_Y = 10;

  /* ---------- frame generation ---------- */

  function buildPrefixSumFrames(values, k){
    var n = values.length;
    var bars = values.map(function(v, i){ return { id: i, state: 'default' }; });
    var frames = [];
    var boxes = [];

    frames.push({ bars: cloneBars(bars), boxes: boxes.slice(), holdMs: 550 });

    var seen = { 0: [-1] };
    var total = 0;

    for (var i = 0; i < n; i++) {
      bars.forEach(function(b){ b.state = 'default'; });
      bars[i].state = 'current';
      frames.push({ bars: cloneBars(bars), boxes: boxes.slice(), holdMs: 550 });

      total += values[i];
      var need = total - k;
      if (seen[need]) {
        seen[need].forEach(function(j){ boxes.push([j + 1, i]); });
      }
      if (!seen[total]) seen[total] = [];
      seen[total].push(i);

      frames.push({ bars: cloneBars(bars), boxes: boxes.slice(), holdMs: 750 });
    }

    frames[frames.length - 1].holdMs = 1200;
    return frames;
  }

  function cloneBars(bars){
    return bars.map(function(b){ return { id: b.id, state: b.state }; });
  }

  /* ---------- rendering ---------- */

  function barColors(state){
    if (state === 'current') return { fill: 'var(--paper-dark)', stroke: 'var(--rust)', width: 2.5 };
    return { fill: 'var(--paper-dark)', stroke: 'var(--ink)', width: 1.5 };
  }

  var caches = new WeakMap();

  function renderFrame(svgEl, frame, values){
    var cache = caches.get(svgEl);
    var n = frame.bars.length;
    var usableWidth = VIEW_W - PAD_X * 2 - GAP * (n - 1);
    var barWidth = usableWidth / n;
    var maxAbs = Math.max.apply(null, values.map(function(v){ return Math.abs(v); }));

    if (!cache) {
      while (svgEl.firstChild) svgEl.removeChild(svgEl.firstChild);
      var rects = {};
      frame.bars.forEach(function(bar){
        var rect = document.createElementNS(SVG_NS, 'rect');
        svgEl.appendChild(rect);
        rects[bar.id] = rect;
      });
      cache = { rects: rects };
      caches.set(svgEl, cache);
    }

    frame.bars.forEach(function(bar){
      var rect = cache.rects[bar.id];
      var value = values[bar.id];
      var x = PAD_X + bar.id * (barWidth + GAP);
      var h = (Math.abs(value) / maxAbs) * MAX_BAR_H;
      var y = value >= 0 ? BASELINE - h : BASELINE;
      var colors = barColors(bar.state);
      rect.setAttribute('x', x);
      rect.setAttribute('y', y);
      rect.setAttribute('width', barWidth);
      rect.setAttribute('height', h);
      rect.setAttribute('fill', colors.fill);
      rect.setAttribute('stroke', colors.stroke);
      rect.setAttribute('stroke-width', colors.width);
    });

    if (cache.boxRects) {
      cache.boxRects.forEach(function(r){ svgEl.removeChild(r); });
    }
    cache.boxRects = frame.boxes.map(function(box){
      var x1 = PAD_X + box[0] * (barWidth + GAP);
      var x2 = PAD_X + box[1] * (barWidth + GAP) + barWidth;
      var rect = document.createElementNS(SVG_NS, 'rect');
      rect.setAttribute('x', x1);
      rect.setAttribute('y', TOP_Y);
      rect.setAttribute('width', x2 - x1);
      rect.setAttribute('height', BASELINE - TOP_Y);
      rect.setAttribute('fill', 'var(--mustard)');
      rect.setAttribute('fill-opacity', 0.18);
      rect.setAttribute('stroke', 'var(--mustard)');
      rect.setAttribute('stroke-dasharray', '4 3');
      svgEl.appendChild(rect);
      return rect;
    });
  }

  /* ---------- playback (single pass, replayable) ---------- */

  function createPlayer(svgEl, frames, values){
    var pendingTimeout = null;

    function play(){
      if (pendingTimeout !== null) {
        clearTimeout(pendingTimeout);
        pendingTimeout = null;
      }
      var index = 0;
      function tick(){
        renderFrame(svgEl, frames[index], values);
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
    var VALUES = [1, 2, 3, -3, 2];
    var K = 3;

    var svgEl = document.getElementById('bs-intuition-svg');
    if (svgEl) {
      var frames = buildPrefixSumFrames(VALUES, K);
      var player = createPlayer(svgEl, frames, VALUES);
      player.play();

      var replayBtn = document.getElementById('bs-viz-replay');
      if (replayBtn) {
        replayBtn.addEventListener('click', function(){ player.play(); });
      }
    }

    var howItWorksSvg = document.getElementById('bs-howitworks-svg');
    if (howItWorksSvg) {
      var allFrames = buildPrefixSumFrames(VALUES, K);
      var stepFrames = [
        allFrames[0], allFrames[0], allFrames[1], allFrames[1],
        allFrames[2], allFrames[4], allFrames[8], allFrames[10]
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
          renderFrame(howItWorksSvg, stepFrames[step - 1], VALUES);
          setActiveStep(step);
        });
      });

      renderFrame(howItWorksSvg, stepFrames[0], VALUES);
      setActiveStep(1);
    }
  });
})();
