(function(){
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var RADIUS = 14;

  var NODES = [
    { id: 0, x: 40,  y: 80 },
    { id: 1, x: 140, y: 30 },
    { id: 2, x: 140, y: 80 },
    { id: 3, x: 140, y: 130 },
    { id: 4, x: 250, y: 50 },
    { id: 5, x: 250, y: 110 },
    { id: 6, x: 310, y: 130 }
  ];
  var EDGES = [[0,1],[0,2],[0,3],[1,4],[2,4],[2,5],[3,5],[3,6]];

  function edgeKey(a, b){ return a < b ? a + '-' + b : b + '-' + a; }

  function buildAdjacency(){
    var adj = {};
    NODES.forEach(function(n){ adj[n.id] = []; });
    EDGES.forEach(function(e){
      adj[e[0]].push(e[1]);
      adj[e[1]].push(e[0]);
    });
    return adj;
  }

  /* ---------- frame generation ---------- */

  function snapshot(nodeStates, edgeStates, override){
    var nStates = {};
    Object.keys(nodeStates).forEach(function(k){ nStates[k] = nodeStates[k]; });
    if (override) {
      Object.keys(override).forEach(function(k){ nStates[k] = override[k]; });
    }
    var eStates = {};
    Object.keys(edgeStates).forEach(function(k){ eStates[k] = edgeStates[k]; });
    return { nodeStates: nStates, edgeStates: eStates };
  }

  function buildDfsFrames(){
    var adj = buildAdjacency();
    var nodeStates = {};
    var edgeStates = {};
    NODES.forEach(function(n){ nodeStates[n.id] = 'default'; });
    EDGES.forEach(function(e){ edgeStates[edgeKey(e[0], e[1])] = 'default'; });

    var frames = [];
    var initial = snapshot(nodeStates, edgeStates);
    frames.push({ nodeStates: initial.nodeStates, edgeStates: initial.edgeStates, holdMs: 550 });

    var visited = {};
    var stack = [0];
    var prevFrontier = null;

    while (stack.length > 0) {
      var popped = stack.pop();

      if (visited[popped]) {
        var override = {};
        override[popped] = 'skipped';
        var skipSnap = snapshot(nodeStates, edgeStates, override);
        frames.push({ nodeStates: skipSnap.nodeStates, edgeStates: skipSnap.edgeStates, holdMs: 700 });
        continue;
      }

      visited[popped] = true;
      if (prevFrontier !== null && nodeStates[prevFrontier] === 'frontier') {
        nodeStates[prevFrontier] = 'visited';
      }
      nodeStates[popped] = 'frontier';
      prevFrontier = popped;

      var frontierSnap = snapshot(nodeStates, edgeStates);
      frames.push({ nodeStates: frontierSnap.nodeStates, edgeStates: frontierSnap.edgeStates, holdMs: 550 });

      adj[popped].forEach(function(neighbor){
        if (!visited[neighbor]) {
          stack.push(neighbor);
          edgeStates[edgeKey(popped, neighbor)] = 'traversed';
        }
      });

      var expandSnap = snapshot(nodeStates, edgeStates);
      frames.push({ nodeStates: expandSnap.nodeStates, edgeStates: expandSnap.edgeStates, holdMs: 750 });
    }

    if (prevFrontier !== null) nodeStates[prevFrontier] = 'visited';
    var final = snapshot(nodeStates, edgeStates);
    frames.push({ nodeStates: final.nodeStates, edgeStates: final.edgeStates, holdMs: 1200 });

    return frames;
  }

  /* ---------- rendering ---------- */

  function nodeColors(state){
    switch (state) {
      case 'visited':  return { fill: 'var(--mustard)', stroke: 'var(--ink)',  width: 1.5, dash: 'none' };
      case 'frontier': return { fill: 'var(--mustard)', stroke: 'var(--rust)', width: 2.5, dash: 'none' };
      case 'skipped':  return { fill: 'var(--mustard)', stroke: 'var(--rust)', width: 2.5, dash: '3 2' };
      default:         return { fill: 'var(--paper-dark)', stroke: 'var(--ink)', width: 1.5, dash: 'none' };
    }
  }

  function edgeColors(state){
    if (state === 'traversed') return { stroke: 'var(--rust)', width: 2.5 };
    return { stroke: 'var(--ink)', width: 1.5 };
  }

  var elementCaches = new WeakMap();

  function renderFrame(svgEl, frame){
    var els = elementCaches.get(svgEl);
    if (!els) {
      while (svgEl.firstChild) svgEl.removeChild(svgEl.firstChild);
      els = { edges: {}, nodes: {} };
      EDGES.forEach(function(e){
        var a = NODES[e[0]], b = NODES[e[1]];
        var line = document.createElementNS(SVG_NS, 'line');
        line.setAttribute('x1', a.x); line.setAttribute('y1', a.y);
        line.setAttribute('x2', b.x); line.setAttribute('y2', b.y);
        svgEl.appendChild(line);
        els.edges[edgeKey(e[0], e[1])] = line;
      });
      NODES.forEach(function(n){
        var circle = document.createElementNS(SVG_NS, 'circle');
        circle.setAttribute('cx', n.x);
        circle.setAttribute('cy', n.y);
        circle.setAttribute('r', RADIUS);
        svgEl.appendChild(circle);
        els.nodes[n.id] = circle;
      });
      elementCaches.set(svgEl, els);
    }

    Object.keys(frame.edgeStates).forEach(function(key){
      var colors = edgeColors(frame.edgeStates[key]);
      var line = els.edges[key];
      line.setAttribute('stroke', colors.stroke);
      line.setAttribute('stroke-width', colors.width);
    });

    Object.keys(frame.nodeStates).forEach(function(key){
      var colors = nodeColors(frame.nodeStates[key]);
      var circle = els.nodes[key];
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
      var frames = buildDfsFrames();
      var player = createPlayer(svgEl, frames);
      player.play();

      var replayBtn = document.getElementById('bs-viz-replay');
      if (replayBtn) {
        replayBtn.addEventListener('click', function(){ player.play(); });
      }
    }

    var howItWorksSvg = document.getElementById('bs-howitworks-svg');
    if (howItWorksSvg) {
      var allFrames = buildDfsFrames();
      var stepFrames = [
        allFrames[0],
        allFrames[1],
        allFrames[15],
        allFrames[1],
        allFrames[2],
        allFrames[3],
        allFrames[6],
        allFrames[17]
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
