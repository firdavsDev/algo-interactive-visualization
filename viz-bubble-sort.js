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

  function cloneBars(slots, overrides, sortedIds){
    return slots.map(function(bar){
      var state = 'default';
      if (sortedIds.indexOf(bar.id) !== -1) state = 'sorted';
      if (overrides && overrides[bar.id]) state = overrides[bar.id];
      return { id: bar.id, value: bar.value, position: bar.position, state: state };
    });
  }

  function buildBubbleSortFrames(values){
    var n = values.length;
    var slots = values.map(function(value, i){
      return { id: i, value: value, position: i, state: 'default' };
    });
    var frames = [];
    var sortedIds = [];

    for (var pass = 0; pass < n - 1; pass++) {
      for (var i = 0; i < n - 1 - pass; i++) {
        var compareOverrides = {};
        compareOverrides[slots[i].id] = 'comparing';
        compareOverrides[slots[i + 1].id] = 'comparing';
        frames.push({ bars: cloneBars(slots, compareOverrides, sortedIds), holdMs: 550 });

        if (slots[i].value > slots[i + 1].value) {
          var tmp = slots[i];
          slots[i] = slots[i + 1];
          slots[i + 1] = tmp;
          slots[i].position = i;
          slots[i + 1].position = i + 1;

          var swapOverrides = {};
          swapOverrides[slots[i].id] = 'swapping';
          swapOverrides[slots[i + 1].id] = 'swapping';
          frames.push({ bars: cloneBars(slots, swapOverrides, sortedIds), holdMs: 750 });
        }
      }
      sortedIds.push(slots[n - 1 - pass].id);
    }
    sortedIds.push(slots[0].id);

    frames.push({ bars: cloneBars(slots, null, sortedIds), holdMs: 1200 });
    return frames;
  }

  function hasState(frame, state){
    return frame.bars.some(function(bar){ return bar.state === state; });
  }

  function countState(frame, state){
    return frame.bars.filter(function(bar){ return bar.state === state; }).length;
  }

  function selectHowItWorksFrames(frames){
    var step1 = frames[0];
    var step2 = frames[frames.findIndex(function(f){ return hasState(f, 'swapping'); })];

    var firstSortedIndex = frames.findIndex(function(f){ return hasState(f, 'sorted'); });
    var step3 = frames[firstSortedIndex - 1];
    var step4 = frames[firstSortedIndex];

    var secondSortedIndex = firstSortedIndex;
    for (var i = firstSortedIndex; i < frames.length; i++) {
      if (countState(frames[i], 'sorted') >= 2) { secondSortedIndex = i; break; }
    }
    var step5 = frames[secondSortedIndex - 1];

    var step6 = frames[frames.length - 1];

    return [step1, step2, step3, step4, step5, step6];
  }

  /* ---------- rendering ---------- */

  function stateColors(state){
    switch (state) {
      case 'comparing': return { fill: 'var(--paper-dark)', stroke: 'var(--rust)', width: 2.5 };
      case 'swapping':  return { fill: 'var(--rust)',        stroke: 'var(--rust)', width: 1.5 };
      case 'sorted':    return { fill: 'var(--mustard)',     stroke: 'var(--ink)',  width: 1.5 };
      default:          return { fill: 'var(--paper-dark)',  stroke: 'var(--ink)',  width: 1.5 };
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

  /* ---------- complexity staircase ---------- */

  function buildComplexityFrames(){
    var counts = [6, 5, 4, 3, 2, 1];
    var frames = [];
    for (var k = 0; k < counts.length; k++) {
      var bars = counts.map(function(count, i){
        if (i <= k) return { id: i, value: count, position: i, state: 'sorted' };
        return { id: i, value: 0, position: i, state: 'default' };
      });
      frames.push({ bars: bars, holdMs: k === counts.length - 1 ? 1200 : 650 });
    }
    return frames;
  }

  /* ---------- wiring ---------- */

  document.addEventListener('DOMContentLoaded', function(){
    var svgEl = document.getElementById('bs-intuition-svg');
    if (!svgEl) return;

    var frames = buildBubbleSortFrames([5, 3, 8, 1, 7, 2, 6]);
    var player = createPlayer(svgEl, frames);
    player.play();

    var replayBtn = document.getElementById('bs-viz-replay');
    if (replayBtn) {
      replayBtn.addEventListener('click', function(){ player.play(); });
    }

    var howItWorksSvg = document.getElementById('bs-howitworks-svg');
    if (howItWorksSvg) {
      var howItWorksFrames = buildBubbleSortFrames([5, 3, 8, 1, 7, 2, 6]);
      var stepFrames = selectHowItWorksFrames(howItWorksFrames);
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

    var complexitySvg = document.getElementById('bs-complexity-svg');
    if (complexitySvg) {
      var complexityFrames = buildComplexityFrames();
      var complexityPlayer = createPlayer(complexitySvg, complexityFrames);
      complexityPlayer.play();

      var complexityReplayBtn = document.getElementById('bs-complexity-replay');
      if (complexityReplayBtn) {
        complexityReplayBtn.addEventListener('click', function(){ complexityPlayer.play(); });
      }
    }
  });
})();
