(function(){
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var RADIUS = 12;

  var CYCLIC_POSITIONS = [
    { id: 0, x: 30,  y: 80 },
    { id: 1, x: 80,  y: 80 },
    { id: 2, x: 130, y: 80 },
    { id: 3, x: 200, y: 80 },
    { id: 4, x: 238, y: 28 },
    { id: 5, x: 300, y: 48 },
    { id: 6, x: 300, y: 112 },
    { id: 7, x: 238, y: 132 }
  ];
  var CYCLIC_EDGES = [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,3]];
  var CYCLIC_NEXT = [1,2,3,4,5,6,7,3];

  var STRAIGHT_POSITIONS = [
    { id: 0, x: 40,  y: 80 },
    { id: 1, x: 100, y: 80 },
    { id: 2, x: 160, y: 80 },
    { id: 3, x: 220, y: 80 },
    { id: 4, x: 280, y: 80 }
  ];
  var STRAIGHT_EDGES = [[0,1],[1,2],[2,3],[3,4]];
  var STRAIGHT_NEXT = [1,2,3,4,null];

  /* ---------- simulation ---------- */

  function simulateTortoiseHare(next, start){
    var steps = [];
    var slow = start, fast = start;
    steps.push({ slow: slow, fast: fast, meet: false });
    while (fast !== null && next[fast] !== null) {
      slow = next[slow];
      fast = next[next[fast]];
      var meet = slow === fast;
      steps.push({ slow: slow, fast: fast, meet: meet });
      if (meet) break;
    }
    return steps;
  }

  /* ---------- frame assembly ---------- */

  function assembleFrames(positions, edges, steps){
    return steps.map(function(step, i){
      var nodes = positions.map(function(p){
        var state = 'default';
        if (step.meet && p.id === step.slow) state = 'meet';
        else if (step.slow === step.fast && p.id === step.slow) state = 'slow';
        else if (p.id === step.slow) state = 'slow';
        else if (p.id === step.fast) state = 'fast';
        return { id: p.id, x: p.x, y: p.y, state: state };
      });
      var holdMs = (i === steps.length - 1) ? 1200 : 550;
      return { nodes: nodes, edges: edges, holdMs: holdMs };
    });
  }

  function buildCyclicFrames(){
    return assembleFrames(CYCLIC_POSITIONS, CYCLIC_EDGES, simulateTortoiseHare(CYCLIC_NEXT, 0));
  }

  function buildStraightFrames(){
    return assembleFrames(STRAIGHT_POSITIONS, STRAIGHT_EDGES, simulateTortoiseHare(STRAIGHT_NEXT, 0));
  }

  /* ---------- rendering ---------- */

  function nodeColors(state){
    switch (state) {
      case 'slow': return { fill: 'var(--paper-dark)', stroke: 'var(--rust)', width: 2.5, dash: 'none' };
      case 'fast': return { fill: 'var(--paper-dark)', stroke: 'var(--rust)', width: 2.5, dash: '3 2' };
      case 'meet': return { fill: 'var(--mustard)',     stroke: 'var(--ink)',  width: 1.5, dash: 'none' };
      default:     return { fill: 'var(--paper-dark)',  stroke: 'var(--ink)',  width: 1.5, dash: 'none' };
    }
  }

  var layoutCaches = new WeakMap();

  function layoutSignature(frame){
    var nodeIds = frame.nodes.map(function(n){ return n.id; }).join(',');
    var edgeKeys = frame.edges.map(function(e){ return e[0] + '-' + e[1]; }).join(',');
    return nodeIds + '|' + edgeKeys;
  }

  function renderFrame(svgEl, frame){
    var signature = layoutSignature(frame);
    var cache = layoutCaches.get(svgEl);

    if (!cache || cache.signature !== signature) {
      while (svgEl.firstChild) svgEl.removeChild(svgEl.firstChild);
      var positionById = {};
      frame.nodes.forEach(function(n){ positionById[n.id] = n; });

      frame.edges.forEach(function(e){
        var a = positionById[e[0]], b = positionById[e[1]];
        var line = document.createElementNS(SVG_NS, 'line');
        line.setAttribute('x1', a.x); line.setAttribute('y1', a.y);
        line.setAttribute('x2', b.x); line.setAttribute('y2', b.y);
        line.setAttribute('stroke', 'var(--ink)');
        line.setAttribute('stroke-width', 1.5);
        svgEl.appendChild(line);
      });

      var circles = {};
      frame.nodes.forEach(function(n){
        var circle = document.createElementNS(SVG_NS, 'circle');
        circle.setAttribute('cx', n.x);
        circle.setAttribute('cy', n.y);
        circle.setAttribute('r', RADIUS);
        svgEl.appendChild(circle);
        circles[n.id] = circle;
      });

      cache = { signature: signature, circles: circles };
      layoutCaches.set(svgEl, cache);
    }

    frame.nodes.forEach(function(n){
      var circle = cache.circles[n.id];
      var colors = nodeColors(n.state);
      circle.setAttribute('fill', colors.fill);
      circle.setAttribute('stroke', colors.stroke);
      circle.setAttribute('stroke-width', colors.width);
      circle.setAttribute('stroke-dasharray', colors.dash);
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
      var frames = buildCyclicFrames();
      var player = createPlayer(svgEl, frames);
      player.play();

      var replayBtn = document.getElementById('bs-viz-replay');
      if (replayBtn) {
        replayBtn.addEventListener('click', function(){ player.play(); });
      }
    }

    var howItWorksSvg = document.getElementById('bs-howitworks-svg');
    if (howItWorksSvg) {
      var cyclic = buildCyclicFrames();
      var straight = buildStraightFrames();
      var stepFrames = [
        cyclic[0], cyclic[1], cyclic[1], cyclic[1], cyclic[5], cyclic[2], straight[2]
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
