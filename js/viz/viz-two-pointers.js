(function(){
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var VIEW_W = 340;
  var PAD_X = 10;
  var GAP = 6;
  var BASELINE = 130;
  var MAX_BAR_H = 110;

  /* ---------- frame generation ---------- */

  function makeBars(values, activeIndices, compareIndices, foundIndices){
    return values.map(function(value, i){
      var state = 'discarded';
      if (foundIndices.indexOf(i) !== -1) state = 'found';
      else if (compareIndices.indexOf(i) !== -1) state = 'comparing';
      else if (activeIndices.indexOf(i) !== -1) state = 'active';
      return { id: i, value: value, position: i, state: state };
    });
  }

  function rangeIndices(lo, hi){
    var indices = [];
    for (var i = lo; i <= hi; i++) indices.push(i);
    return indices;
  }

  function buildTwoPointerFrames(values, target){
    var left = 0, right = values.length - 1;
    var frames = [];

    frames.push({ bars: makeBars(values, rangeIndices(left, right), [], []), holdMs: 550 });

    while (left < right) {
      var activeExcluding = rangeIndices(left, right).filter(function(i){ return i !== left && i !== right; });
      frames.push({ bars: makeBars(values, activeExcluding, [left, right], []), holdMs: 550 });

      var sum = values[left] + values[right];
      if (sum === target) {
        frames.push({ bars: makeBars(values, activeExcluding, [], [left, right]), holdMs: 1200 });
        break;
      } else if (sum < target) {
        left += 1;
      } else {
        right -= 1;
      }

      frames.push({ bars: makeBars(values, rangeIndices(left, right), [], []), holdMs: 750 });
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
      var frames = buildTwoPointerFrames([1, 3, 5, 7, 9, 11, 14], 16);
      var player = createPlayer(svgEl, frames);
      player.play();

      var replayBtn = document.getElementById('bs-viz-replay');
      if (replayBtn) {
        replayBtn.addEventListener('click', function(){ player.play(); });
      }
    }

    var howItWorksSvg = document.getElementById('bs-howitworks-svg');
    if (howItWorksSvg) {
      var found = buildTwoPointerFrames([1, 3, 5, 7, 9, 11, 14], 16);
      var notFound = buildTwoPointerFrames([1, 3, 5, 7, 9, 11, 14], 2);
      var stepFrames = [
        found[0], found[1], found[8], found[2], found[4], found[5], notFound[notFound.length - 1]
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
