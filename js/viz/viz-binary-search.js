(function(){
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var VIEW_W = 340;
  var VIEW_H = 140;
  var PAD_X = 10;
  var GAP = 6;
  var BASELINE = 130;
  var MAX_BAR_H = 110;

  /* ---------- frame generation ---------- */

  function makeBars(values, activeIndices, compareIndex, foundIndex){
    return values.map(function(value, i){
      var state = 'discarded';
      if (i === foundIndex) state = 'found';
      else if (i === compareIndex) state = 'comparing';
      else if (activeIndices.indexOf(i) !== -1) state = 'active';
      return { id: i, value: value, position: i, state: state };
    });
  }

  function rangeIndices(lo, hi){
    var indices = [];
    for (var i = lo; i <= hi; i++) indices.push(i);
    return indices;
  }

  function buildSearchFrames(values, target){
    var lo = 0, hi = values.length - 1;
    var frames = [];

    frames.push({ bars: makeBars(values, rangeIndices(lo, hi), -1, -1), holdMs: 550 });

    while (lo <= hi) {
      var mid = lo + Math.floor((hi - lo) / 2);
      var activeExcludingMid = rangeIndices(lo, hi).filter(function(i){ return i !== mid; });
      frames.push({ bars: makeBars(values, activeExcludingMid, mid, -1), holdMs: 550 });

      if (values[mid] === target) {
        frames.push({ bars: makeBars(values, activeExcludingMid, -1, mid), holdMs: 1200 });
        break;
      } else if (values[mid] < target) {
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }

      frames.push({ bars: makeBars(values, rangeIndices(lo, hi), -1, -1), holdMs: 750 });
    }

    frames[frames.length - 1].holdMs = 1200;
    return frames;
  }

  /* ---------- rendering ---------- */

  function stateColors(state){
    switch (state) {
      case 'comparing': return { fill: 'var(--paper-dark)', stroke: 'var(--rust)', width: 2.5, opacity: 1 };
      case 'discarded': return { fill: 'var(--paper-dark)', stroke: 'var(--ink)',  width: 1.5, opacity: 0.3 };
      case 'found':     return { fill: 'var(--mustard)',     stroke: 'var(--ink)',  width: 1.5, opacity: 1 };
      default:          return { fill: 'var(--paper-dark)',  stroke: 'var(--ink)',  width: 1.5, opacity: 1 };
    }
  }

  var rectCaches = new WeakMap();

  function renderFrame(svgEl, frame){
    var rects = rectCaches.get(svgEl);
    if (!rects) {
      while (svgEl.firstChild) svgEl.removeChild(svgEl.firstChild);
      rects = {};
      frame.bars.forEach(function(bar){
        var rect = document.createElementNS(SVG_NS, 'rect');
        svgEl.appendChild(rect);
        rects[bar.id] = rect;
      });
      rectCaches.set(svgEl, rects);
    }

    var n = frame.bars.length;
    var usableWidth = VIEW_W - PAD_X * 2 - GAP * (n - 1);
    var barWidth = usableWidth / n;
    var maxValue = Math.max.apply(null, frame.bars.map(function(bar){ return bar.value; }));

    frame.bars.forEach(function(bar){
      var rect = rects[bar.id];
      var x = PAD_X + bar.position * (barWidth + GAP);
      var h = (bar.value / maxValue) * MAX_BAR_H;
      var y = BASELINE - h;
      var colors = stateColors(bar.state);
      rect.setAttribute('x', x);
      rect.setAttribute('y', y);
      rect.setAttribute('width', barWidth);
      rect.setAttribute('height', h);
      rect.setAttribute('fill', colors.fill);
      rect.setAttribute('stroke', colors.stroke);
      rect.setAttribute('stroke-width', colors.width);
      rect.setAttribute('opacity', colors.opacity);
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
      var frames = buildSearchFrames([2, 5, 8, 12, 16, 23, 38], 16);
      var player = createPlayer(svgEl, frames);
      player.play();

      var replayBtn = document.getElementById('bs-viz-replay');
      if (replayBtn) {
        replayBtn.addEventListener('click', function(){ player.play(); });
      }
    }

    var howItWorksSvg = document.getElementById('bs-howitworks-svg');
    if (howItWorksSvg) {
      var found = buildSearchFrames([2, 5, 8, 12, 16, 23, 38], 16);
      var notFound = buildSearchFrames([2, 5, 8, 12, 16, 23, 38], 17);
      var stepFrames = [found[0], found[1], found[6], found[2], found[4], found[3], notFound[6]];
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
