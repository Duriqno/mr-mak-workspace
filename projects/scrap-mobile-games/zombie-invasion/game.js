/* Zombie Invasion — idle graveyard + procedural hex travel map + labs. Vanilla JS, DOM-based, touch first. */
(function () {
  'use strict';

  var POP_MS = 5000;                 // one zombie per grave every 5s
  var state = {
    souls: 20,
    horde: 0,
    plots: [],                       // {owned, progress 0..1}
    send: 0,
    boost: { teeth: 0, speed: 0 },   // lab upgrade levels (reset each run)
    tokens: 0,                       // Brain Tokens (permanent, prestige currency)
    earned: 0,                       // souls earned this run (drives token gain)
    eternal: { teeth: 0, rot: 0, souls: 0, grave: 0 }, // permanent upgrade levels
    places: [
      { name: "Grandma's House", defense: 3, reward: 15, unlocked: true, roast: "Grandma fought back. With a slipper." },
      { name: 'Corner Store', defense: 8, reward: 35, unlocked: true, roast: "The clerk was already one of them." },
      { name: 'School Cafeteria', defense: 15, reward: 70, unlocked: true, roast: "The lunch lady never stood a chance." },
      { name: 'Shopping Mall', defense: 30, reward: 160, unlocked: false, roast: "The food court echoes with moans." },
      { name: 'Airport', defense: 60, reward: 400, unlocked: false, roast: "TSA confiscated the brains. All of them." },
      { name: 'The Moon Base', defense: 120, reward: 1000, unlocked: false, roast: "One small step for a zombie." }
    ]
  };
  for (var i = 0; i < 9; i++) state.plots.push({ owned: false, progress: 0 });

  // procedural travel map: places are POIs scattered on a generated hex map
  state.seed = 1337;
  state.runs = 0;
  state.target = null;               // index into state.places currently targeted
  state.auto = false;                // auto scout mode
  state.battle = null;               // active battle page {poi, lanes, alloc}
  state.map = null;                  // {hexes, base, pos}
  state.places.forEach(function (pl, i) { pl.conquered = false; pl.unlocked = i < 3; pl.hex = null; });

  var $ = function (id) { return document.getElementById(id); };
  var soulsEl = $('souls'), hordeEl = $('horde'), tokensEl = $('tokens'), plotsEl = $('plots'),
      sendEl = $('sendCount'), logEl = $('log');

  var START_SLOTS = 3;
  var SLOTS_PER_CONQUEST = 2;   // every X conquered places unlocks a new grave slot

  function conqueredCount() {
    return state.places.filter(function (pl) { return pl.conquered; }).length;
  }
  function unlockedSlots() {
    return Math.min(state.plots.length, START_SLOTS + Math.floor(conqueredCount() / SLOTS_PER_CONQUEST));
  }

  function plotCost() {
    var owned = state.plots.filter(function (p) { return p.owned; }).length;
    return 10 + owned * 8;
  }

  function popInterval() {
    var base = POP_MS * Math.pow(0.9, state.eternal.rot);
    return Math.max(1000, base - state.boost.speed * 500);
  }
  function raidPower(n) { return n * (1 + state.boost.teeth + state.eternal.teeth); }

  function tokensOnReset() { return Math.floor(Math.sqrt(state.earned / 100)); }

  var boostDefs = [
    { key: 'teeth', name: 'Sharper Teeth', base: 30, step: 30,
      desc: function () { return 'each zombie counts as ' + (state.boost.teeth + 1) + ' in a raid'; } },
    { key: 'speed', name: 'Graveyard Frenzy', base: 20, step: 25,
      desc: function () { return 'graves pop every ' + (popInterval() / 1000) + 's (base 5s, min 1s)'; } }
  ];
  function boostCost(d) { return d.base + d.step * state.boost[d.key]; }

  // ---- procedural hex map ----
  var MAP_R = 4;                     // radius: 61 hexes
  var HEX_W = 36;                    // must match .hex width in CSS
  var GLYPH = { plains: '·', forest: '♣', rock: '▲', road: '═', river: '≈', bridge: '♦' };
  var DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hexKey(q, r) { return q + ',' + r; }
  function hexDist(a, b) {
    return (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;
  }
  function terrainCost(t) {
    if (t === 'road') return 0;      // roads are free
    if (t === 'bridge' || t === 'plains') return 1;
    if (t === 'forest') return 2;
    return Infinity;                 // rock, river, unconquered poi
  }
  function isPassable(h) {
    if (h.terrain === 'rock' || h.terrain === 'river') return false;
    if (h.terrain === 'poi') return state.places[h.poi].conquered;
    return true;
  }
  function poiCode(name) {
    var w = name.replace(/[^A-Za-z ]/g, '').split(' ')[0] || '?';
    return w.slice(0, 3).toUpperCase();
  }
  function adjacentTo(hex) {
    var p = state.map.pos;
    return DIRS.some(function (d) { return p.q + d[0] === hex.q && p.r + d[1] === hex.r; });
  }

  function genMap() {
    for (var attempt = 0; attempt < 80; attempt++) {
      var rnd = mulberry32(state.seed * 1000 + attempt);
      var hexes = {};
      var q, r;
      for (q = -MAP_R; q <= MAP_R; q++) {
        for (r = Math.max(-MAP_R, -q - MAP_R); r <= Math.min(MAP_R, -q + MAP_R); r++) {
          var roll = rnd();
          hexes[hexKey(q, r)] = {
            q: q, r: r, scouted: false, revealed: false,
            terrain: roll < 0.68 ? 'plains' : roll < 0.88 ? 'forest' : 'rock'
          };
        }
      }
      var base = { q: 0, r: 0 };
      hexes[hexKey(0, 0)].terrain = 'plains';
      // a river line with 2-3 bridges
      var rc = Math.floor(rnd() * (2 * MAP_R - 1)) - MAP_R + 1;
      var bridgeRows = [];
      for (r = -MAP_R; r <= MAP_R; r++) {
        var rh = hexes[hexKey(rc, r)];
        if (rh) { rh.terrain = 'river'; bridgeRows.push(r); }
      }
      var nBridges = 2 + Math.floor(rnd() * 2);
      for (var bi = 0; bi < nBridges && bridgeRows.length; bi++) {
        var br = bridgeRows.splice(Math.floor(rnd() * bridgeRows.length), 1)[0];
        hexes[hexKey(rc, br)].terrain = 'bridge';
      }
      var placed = [];
      var ok = true;
      state.places.forEach(function (pl, i) {
        var minD = Math.min(MAP_R, 2 + Math.floor(i / 2));   // distance bands 2,2,3,3,4,4
        for (var t = 0; t < 400; t++) {
          var q2 = Math.floor(rnd() * (2 * MAP_R + 1)) - MAP_R;
          var r2 = Math.floor(rnd() * (2 * MAP_R + 1)) - MAP_R;
          if (Math.abs(q2) > MAP_R || Math.abs(r2) > MAP_R || Math.abs(q2 + r2) > MAP_R) continue;
          var h = hexes[hexKey(q2, r2)];
          if (h.terrain !== 'plains' || hexDist(base, h) < minD) continue;
          if (placed.some(function (p) { return hexDist(p, h) < 2; })) continue;
          h.terrain = 'poi'; h.poi = i;
          pl.hex = { q: q2, r: r2 };
          placed.push(h);
          return;
        }
        ok = false;
      });
      if (!ok) continue;
      // carve free roads from the graveyard to every place (BFS, rivers only crossable at bridges)
      var allReach = true;
      state.places.forEach(function (pl) {
        if (!pl.hex) { allReach = false; return; }
        var path = bfsPath(hexes, base, pl.hex);
        if (!path) { allReach = false; return; }
        path.forEach(function (h) {
          if (h.terrain === 'plains' || h.terrain === 'forest') h.terrain = 'road';
        });
      });
      if (!allReach) continue;
      // every POI needs at least one reachable neighbor (POIs block movement)
      var reach = {};
      var queue = [base];
      reach[hexKey(0, 0)] = true;
      while (queue.length) {
        var cur = queue.shift();
        for (var i = 0; i < 6; i++) {
          var n = hexes[hexKey(cur.q + DIRS[i][0], cur.r + DIRS[i][1])];
          if (n && n.terrain !== 'rock' && n.terrain !== 'river' && n.terrain !== 'poi' && !reach[hexKey(n.q, n.r)]) {
            reach[hexKey(n.q, n.r)] = true; queue.push(n);
          }
        }
      }
      var allReach2 = state.places.every(function (pl) {
        return pl.hex && DIRS.some(function (d) {
          var n = hexes[hexKey(pl.hex.q + d[0], pl.hex.r + d[1])];
          return n && reach[hexKey(n.q, n.r)];
        });
      });
      if (!allReach2) continue;
      state.map = { hexes: hexes, base: base, pos: { q: 0, r: 0 } };
      revealAround(base);
      return;
    }
    // fallback: flat plains map with POIs on the outer ring
    var hexes2 = {};
    var ring = [];
    for (var q3 = -MAP_R; q3 <= MAP_R; q3++) {
      for (var r3 = Math.max(-MAP_R, -q3 - MAP_R); r3 <= Math.min(MAP_R, -q3 + MAP_R); r3++) {
        var h = { q: q3, r: r3, terrain: 'plains', scouted: false, revealed: false };
        hexes2[hexKey(q3, r3)] = h;
        if (hexDist({ q: 0, r: 0 }, h) === MAP_R) ring.push(h);
      }
    }
    state.places.forEach(function (pl, i) {
      var hp = ring[i % ring.length];
      hp.terrain = 'poi'; hp.poi = i;
      pl.hex = { q: hp.q, r: hp.r };
    });
    state.map = { hexes: hexes2, base: { q: 0, r: 0 }, pos: { q: 0, r: 0 } };
    revealAround({ q: 0, r: 0 });
  }

  // BFS path on terrain; rock/river/poi block, except the goal itself
  function bfsPath(hexes, from, to) {
    var start = hexKey(from.q, from.r), goal = hexKey(to.q, to.r);
    var prev = {}; prev[start] = null;
    var queue = [from];
    while (queue.length) {
      var cur = queue.shift();
      var ck = hexKey(cur.q, cur.r);
      if (ck === goal) break;
      for (var i = 0; i < 6; i++) {
        var n = hexes[hexKey(cur.q + DIRS[i][0], cur.r + DIRS[i][1])];
        if (!n) continue;
        var nk = hexKey(n.q, n.r);
        if (prev[nk] !== undefined) continue;
        if (nk !== goal && (n.terrain === 'rock' || n.terrain === 'river' || n.terrain === 'poi')) continue;
        prev[nk] = ck; queue.push(n);
      }
    }
    if (prev[goal] === undefined) return null;
    var path = [], k = goal;
    while (k) { path.unshift(hexes[k]); k = prev[k]; }
    return path;
  }

  // fog of war: arriving on a hex reveals it and its neighbors
  function revealAround(hex) {
    var m = state.map;
    m.hexes[hexKey(hex.q, hex.r)].revealed = true;
    DIRS.forEach(function (d) {
      var n = m.hexes[hexKey(hex.q + d[0], hex.r + d[1])];
      if (n) n.revealed = true;
    });
  }

  // Dijkstra from one hex over the tiny grid; conquered POIs are passable at cost 0
  function dijkstra(from) {
    var hexes = state.map.hexes;
    var start = hexKey(from.q, from.r);
    var dist = {}, prev = {};
    dist[start] = 0;
    var queue = [from];
    while (queue.length) {
      queue.sort(function (a, b) { return dist[hexKey(a.q, a.r)] - dist[hexKey(b.q, b.r)]; });
      var cur = queue.shift();
      var ck = hexKey(cur.q, cur.r);
      for (var i = 0; i < 6; i++) {
        var n = hexes[hexKey(cur.q + DIRS[i][0], cur.r + DIRS[i][1])];
        if (!n || !isPassable(n)) continue;
        var c = dist[ck] + (n.terrain === 'poi' ? 0 : terrainCost(n.terrain));
        var nk = hexKey(n.q, n.r);
        if (dist[nk] === undefined || c < dist[nk]) {
          dist[nk] = c; prev[nk] = ck; queue.push(n);
        }
      }
    }
    return { dist: dist, prev: prev, start: start };
  }

  function findPath(from, to) {
    var res = dijkstra(from);
    var goal = hexKey(to.q, to.r);
    if (res.dist[goal] === undefined) return null;
    var path = [to], k = goal;
    while (k !== res.start) {
      var p = res.prev[k].split(',');
      path.unshift({ q: +p[0], r: +p[1] });
      k = res.prev[k];
    }
    return { cost: res.dist[goal], path: path };
  }

  function renderHeader() {
    soulsEl.textContent = state.souls;
    hordeEl.textContent = state.horde;
    tokensEl.textContent = state.tokens;
  }

  function renderPlots() {
    plotsEl.innerHTML = '';
    var cost = plotCost();
    var slots = unlockedSlots();
    var need = SLOTS_PER_CONQUEST - (conqueredCount() % SLOTS_PER_CONQUEST);
    state.plots.forEach(function (p, idx) {
      var d = document.createElement('div');
      var open = !p.owned && idx < slots;
      var cant = open && state.souls < cost;
      d.className = 'plot' + (p.owned ? ' owned' : open ? ' open' : ' locked') + (cant ? ' cant' : '');
      var grave = document.createElement('div'); grave.className = 'grave'; d.appendChild(grave);
      var bar = document.createElement('div'); bar.className = 'bar';
      var fill = document.createElement('div'); fill.style.width = (p.owned ? p.progress * 100 : 0) + '%';
      bar.appendChild(fill); d.appendChild(bar);
      var t = document.createElement('small');
      if (p.owned) {
        t.style.color = 'var(--dim)';
        t.textContent = 'pops a zombie every ' + popInterval() / 1000 + 's';
      } else if (open) {
        // the whole block is the buy button
        t.className = 'buylabel';
        t.textContent = 'Tap to buy · ' + cost + ' souls';
        d.onclick = function () {
          if (state.souls < cost) return;
          state.souls -= cost; p.owned = true; p.progress = 0;
          renderAll();
        };
      } else {
        t.style.color = 'var(--dim)';
        t.textContent = 'Conquer ' + need + ' more to unlock';
      }
      d.appendChild(t);
      plotsEl.appendChild(d);
    });
  }

  function renderMap() {
    var el = $('map');
    el.innerHTML = '';
    var m = state.map;
    for (var r = -MAP_R; r <= MAP_R; r++) {
      var row = document.createElement('div');
      var odd = (((r % 2) + 2) % 2) === 1;
      row.className = 'hexrow' + (odd ? ' odd' : '');
      var qMin = Math.max(-MAP_R, -r - MAP_R);
      var qMax = Math.min(MAP_R, -r + MAP_R);
      // left-align rows on a common axis: x = w * (q + r/2), so odd rows sit half a hex right
      row.style.marginLeft = ((qMin + r / 2 + MAP_R) * HEX_W) + 'px';
      for (var q = qMin; q <= qMax; q++) {
        (function (h) {
          var b = document.createElement('button');
          b.setAttribute('data-q', h.q);
          b.setAttribute('data-r', h.r);
          b.setAttribute('data-t', h.terrain);
          b.setAttribute('data-poi', h.terrain === 'poi' ? h.poi : '');
          if (!h.revealed) {
            b.className = 'hex fog';
            b.textContent = '';
            b.onclick = function () {
              logEl.textContent = 'Uncharted fog. March nearby or use Auto scout to reveal it.';
              renderAll();
            };
            row.appendChild(b);
            return;
          }
          var cls = 'hex t-' + h.terrain;
          var label = GLYPH[h.terrain] || '';
          if (h.terrain === 'poi') {
            var pl = state.places[h.poi];
            cls += ' poi' + (pl.conquered ? ' conquered' : pl.unlocked ? '' : ' locked') +
              (state.target === h.poi ? ' target' : '');
            label = pl.conquered ? '✓' : pl.unlocked ? poiCode(pl.name) : '?';
          }
          if (h.q === m.pos.q && h.r === m.pos.r) cls += ' horde';
          if (h.scouted) cls += ' scouted';
          b.className = cls;
          b.textContent = label;
          b.onclick = function () {
            if (h.terrain === 'poi') tryTarget(h); else moveTo(h);
          };
          row.appendChild(b);
        })(m.hexes[hexKey(q, r)]);
      }
      el.appendChild(row);
    }
  }

  function moveTo(h) {
    var m = state.map;
    if (h.q === m.pos.q && h.r === m.pos.r) return true;
    var res = findPath(m.pos, h);
    if (!res) {
      logEl.textContent = 'No path there — rocks, rivers or locked places block the way. Roads are free, bridges cost 1.';
      renderAll(); return false;
    }
    if (state.horde < res.cost) {
      logEl.textContent = 'Need ' + res.cost + ' zombie(s) to march there (horde: ' + state.horde + ').';
      renderAll(); return false;
    }
    state.horde -= res.cost;
    m.pos = { q: h.q, r: h.r };
    revealAround(m.pos);
    logEl.textContent = res.cost > 0
      ? 'The horde marches on — ' + res.cost + ' zombie(s) lost to the road.'
      : 'The horde shambles over safely.';
    renderAll();
    return true;
  }

  // safe = walkable land not adjacent to a defended (unconquered) place
  function isSafeHex(h) {
    if (['plains', 'forest', 'road', 'bridge'].indexOf(h.terrain) < 0) return false;
    return !DIRS.some(function (d) {
      var n = state.map.hexes[hexKey(h.q + d[0], h.r + d[1])];
      return n && n.terrain === 'poi' && !state.places[n.poi].conquered;
    });
  }

  // auto scout: explore the nearest unscouted safe hex around the places (+1 soul);
  // never approaches defended POIs and never attacks
  function autoStep() {
    var m = state.map;
    var dres = dijkstra(m.pos);
    var best = null;
    for (var key in m.hexes) {
      var h = m.hexes[key];
      if (h.scouted || !isSafeHex(h) || !isPassable(h)) continue;
      var c = dres.dist[key];
      if (c === undefined) continue;
      if (!best || c < best.cost) best = { hex: h, cost: c };
    }
    if (!best) return;
    if (best.cost === 0 || best.cost < state.horde) {
      if (moveTo(best.hex)) {
        best.hex.scouted = true;
        state.souls += 1;
        state.earned += 1;
        logEl.textContent = 'Scouted safe ground around the places. +1 soul.';
        renderAll();
      }
    }
  }

  function tryTarget(h) {
    var pl = state.places[h.poi];
    if (!pl) return;
    if (pl.conquered) { moveTo(h); return; }
    if (!pl.unlocked) {
      logEl.textContent = pl.name + ' is still locked. Conquer the earlier places first.';
      renderAll(); return;
    }
    if (!adjacentTo(h)) {
      logEl.textContent = 'Too far to attack ' + pl.name + ' — march to an adjacent hex first.';
      renderAll(); return;
    }
    state.target = h.poi;
    logEl.textContent = 'Target: ' + pl.name + ' (defense ' + pl.defense + ', reward ' + pl.reward +
      ' souls). Set the send count, then Attack.';
    renderAll();
  }

  function renderBoost() {
    var el = $('boosts');
    el.innerHTML = '';
    boostDefs.forEach(function (d) {
      var row = document.createElement('div'); row.className = 'boost';
      var info = document.createElement('div'); info.className = 'info';
      info.innerHTML = '<strong>' + d.name + '</strong><small>Lv ' + state.boost[d.key] +
        ' — ' + d.desc() + '</small>';
      row.appendChild(info);
      var b = document.createElement('button');
      var c = boostCost(d);
      b.textContent = 'Boost · ' + c + ' souls';
      b.disabled = state.souls < c;
      b.onclick = function () {
        if (state.souls < c) return;
        state.souls -= c; state.boost[d.key]++;
        renderAll();
      };
      row.appendChild(b);
      el.appendChild(row);
    });
  }

  // ---- battle page: attack a key zone on a lane battlefield ----
  var BATTLE_LANES = 5;

  function startBattle() {
    if (state.target === null) return;
    var pl = state.places[state.target];
    if (!pl || pl.conquered || !pl.unlocked || !pl.hex || !adjacentTo(pl.hex)) return;
    openBattle(state.target);
  }

  function openBattle(poi) {
    var pl = state.places[poi];
    var rnd = mulberry32(state.seed * 31 + poi * 7 + 1);
    var lanes = [];
    var share = pl.defense / BATTLE_LANES;
    for (var i = 0; i < BATTLE_LANES; i++) {
      var roll = rnd();
      var type = roll < 0.45 ? 'clear' : roll < 0.75 ? 'barricade' : 'bridge';
      lanes.push({ type: type, def: Math.max(1, Math.round(share * (0.5 + rnd()))) });
    }
    if (lanes.every(function (l) { return l.type !== 'clear'; })) lanes[0].type = 'clear';
    state.battle = {
      poi: poi,
      lanes: lanes,
      alloc: { fighters: Math.min(state.send, state.horde), sappers: 0, runners: 0 }
    };
    state.send = 0;
    showTab('Battle');
    renderAll();
  }

  function charge() {
    var b = state.battle;
    if (!b) return;
    var pl = state.places[b.poi];
    var a = b.alloc;
    var f = Math.min(a.fighters, state.horde);
    var rem = state.horde - f;
    var s = Math.min(a.sappers, rem); rem -= s;
    var r = Math.min(a.runners, rem);
    var per = 1 + state.boost.teeth + state.eternal.teeth;
    var sUsed = 0, rUsed = 0, open = 0;
    b.lanes.forEach(function (lane) {
      if (lane.type === 'barricade') { if (sUsed < s) { sUsed++; open++; } }
      else if (lane.type === 'bridge') { if (rUsed < r) { rUsed++; open++; } }
      else open++;
    });
    var sent = f + sUsed + rUsed;
    var power = f * per;
    var blog = $('battleLog');
    if (open > 0 && power > pl.defense) {
      var losses = Math.min(sent, pl.defense);
      state.horde -= losses;
      pl.conquered = true;
      state.souls += pl.reward;
      state.earned += pl.reward;
      blog.innerHTML = '<b>Victory at ' + pl.name + '!</b> ' + sent + ' committed (power ' + power +
        ' vs ' + pl.defense + '), ' + losses + ' lost. +' + pl.reward + ' souls.';
      unlockNext();
      state.battle = null;
      state.target = null;
      showTab('Raid');
    } else {
      state.horde -= sent;
      blog.textContent = 'Defeat at ' + pl.name + '. ' + pl.roast + ' All ' + sent + ' committed zombies lost' +
        (open === 0 ? ' — no lane was open!' : '') + '.';
    }
    renderAll();
  }

  function renderBattle() {
    var el = $('battle');
    el.innerHTML = '';
    var b = state.battle;
    $('chargeBtn').disabled = !b;
    if (!b) {
      el.innerHTML = '<p class="hint">No battle. In Raid, march next to a place, tap it to target, then Attack place.</p>';
      return;
    }
    var pl = state.places[b.poi];
    var h = document.createElement('p');
    h.className = 'hint';
    h.innerHTML = '<b>' + pl.name + '</b> — defense ' + pl.defense + ' · reward ' + pl.reward +
      ' souls · horde ' + state.horde + '. Barricades need sappers, bridges need runners.';
    el.appendChild(h);
    var grid = document.createElement('div'); grid.className = 'bgrid';
    b.lanes.forEach(function (lane) {
      var c = document.createElement('div'); c.className = 'cell def'; c.textContent = lane.def; grid.appendChild(c);
    });
    b.lanes.forEach(function (lane) {
      var c = document.createElement('div'); c.className = 'cell ' + (lane.type === 'barricade' ? 'bar' : 'grass'); grid.appendChild(c);
    });
    b.lanes.forEach(function (lane) {
      var c = document.createElement('div'); c.className = 'cell ' + (lane.type === 'bridge' ? 'bridge' : 'water'); grid.appendChild(c);
    });
    b.lanes.forEach(function () {
      var c = document.createElement('div'); c.className = 'cell mine'; grid.appendChild(c);
    });
    el.appendChild(grid);
    $('alF').textContent = b.alloc.fighters;
    $('alS').textContent = b.alloc.sappers;
    $('alR').textContent = b.alloc.runners;
  }

  function unlockNext() {
    for (var i = 0; i < state.places.length; i++) {
      if (!state.places[i].unlocked) { state.places[i].unlocked = true; break; }
    }
  }

  // prestige: Rise Again resets the run, awards Brain Tokens
  function resetRun() {
    var gain = tokensOnReset();
    state.tokens += gain;
    state.earned = 0;
    state.souls = 20 + 50 * state.eternal.souls;
    state.horde = 0; state.send = 0;
    state.boost = { teeth: 0, speed: 0 };
    state.plots.forEach(function (p, i) {
      p.owned = i < state.eternal.grave; p.progress = 0;
    });
    state.places.forEach(function (pl, i) {
      pl.conquered = false;
      pl.unlocked = i < 3;
      pl.hex = null;
    });
    state.runs++;
    state.seed = 1000 + state.runs * 7919;   // fresh map every run
    state.target = null;
    genMap();
    logEl.innerHTML = '<b>Rise Again!</b> +' + gain + ' Brain Token' + (gain === 1 ? '' : 's') +
      '. Souls, horde, graves, lab levels and the map are gone — the horde rises fresh on a new map.';
    renderAll();
  }

  var eternalDefs = [
    { key: 'teeth', name: 'Ancient Teeth', cost: function (l) { return 1 + l; },
      desc: function () { return 'zombies have ' + (1 + state.eternal.teeth) + ' base raid power (permanent)'; } },
    { key: 'rot', name: 'Faster Rot', cost: function (l) { return 1 + l; },
      desc: function () { return 'grave pop time ×' + Math.pow(0.9, state.eternal.rot).toFixed(2) + ' (permanent)'; } },
    { key: 'souls', name: 'Rich Afterlife', cost: function (l) { return 2 + l; },
      desc: function () { return 'each run starts with +' + 50 * state.eternal.souls + ' souls (permanent)'; } },
    { key: 'grave', name: 'Free Grave', cost: function (l) { return 2 + l; },
      desc: function () { return 'each run starts with ' + state.eternal.grave + ' owned grave(s) (permanent)'; } }
  ];

  function renderEternal() {
    var el = $('eternal');
    el.innerHTML = '';
    var gain = tokensOnReset();
    var row = document.createElement('div'); row.className = 'boost';
    var info = document.createElement('div'); info.className = 'info';
    info.innerHTML = '<strong>Rise Again</strong><small>Reset souls, horde, graves, lab levels and maps. ' +
      'Gain <b>' + gain + '</b> Brain Token(s) from ' + state.earned + ' souls earned this run. ' +
      'You have ' + state.tokens + ' token(s).</small>';
    row.appendChild(info);
    var rb = document.createElement('button');
    rb.textContent = gain > 0 ? 'Rise Again (+' + gain + ')' : 'Rise Again';
    rb.disabled = gain <= 0;
    rb.onclick = function () {
      if (gain <= 0) return;
      var now = Date.now();
      if (rb._arm && now - rb._arm < 3000) { resetRun(); return; }
      rb._arm = now;
      rb.textContent = 'Tap again to confirm!';
      setTimeout(function () { rb._arm = 0; renderEternal(); }, 3000);
    };
    row.appendChild(rb);
    el.appendChild(row);
    eternalDefs.forEach(function (d) {
      var r2 = document.createElement('div'); r2.className = 'boost';
      var i2 = document.createElement('div'); i2.className = 'info';
      i2.innerHTML = '<strong>' + d.name + '</strong><small>Lv ' + state.eternal[d.key] +
        ' — ' + d.desc() + '</small>';
      r2.appendChild(i2);
      var b = document.createElement('button');
      var c = d.cost(state.eternal[d.key]);
      b.textContent = 'Upgrade · ' + c + ' token' + (c === 1 ? '' : 's');
      b.disabled = state.tokens < c;
      b.onclick = function () {
        if (state.tokens < c) return;
        state.tokens -= c; state.eternal[d.key]++;
        renderAll();
      };
      r2.appendChild(b);
      el.appendChild(r2);
    });
  }

  function renderAll() {
    renderHeader();
    renderPlots();
    sendEl.textContent = Math.min(state.send, state.horde);
    renderMap();
    var tPl = state.target === null ? null : state.places[state.target];
    var tAdj = !!(tPl && tPl.hex && adjacentTo(tPl.hex));
    $('attackBtn').disabled = !tPl || tPl.conquered || !tPl.unlocked || !tAdj ||
      state.send <= 0 || state.send > state.horde;
    var ab = $('autoBtn');
    ab.textContent = 'Auto scout: ' + (state.auto ? 'ON' : 'OFF');
    ab.classList.toggle('on', state.auto);
    renderBoost();
    renderEternal();
    renderBattle();
  }

  // mode tabs
  var tabs = { Graveyard: $('viewGraveyard'), Raid: $('viewRaid'), Boost: $('viewBoost'), Eternal: $('viewEternal'), Battle: $('viewBattle') };
  function showTab(name) {
    Object.keys(tabs).forEach(function (n) {
      $('tab' + n).classList.toggle('active', n === name);
      tabs[n].classList.toggle('active', n === name);
    });
  }
  Object.keys(tabs).forEach(function (name) {
    $('tab' + name).onclick = function () { showTab(name); };
  });

  // send amount buttons (attack button has no data-d and is wired separately)
  document.querySelectorAll('.sendrow button[data-d]').forEach(function (b) {
    b.onclick = function () {
      var d = b.getAttribute('data-d');
      if (d === 'max') state.send = state.horde;
      else state.send = Math.max(0, Math.min(state.horde, state.send + parseInt(d, 10)));
      renderAll();
    };
  });
  $('attackBtn').onclick = startBattle;
  $('autoBtn').onclick = function () { state.auto = !state.auto; renderAll(); };
  $('chargeBtn').onclick = charge;
  $('retreatBtn').onclick = function () { state.battle = null; showTab('Raid'); renderAll(); };

  // battle role steppers (fighters / sappers / runners), total capped at horde
  document.querySelectorAll('#battleAlloc button[data-role]').forEach(function (b) {
    b.onclick = function () {
      if (!state.battle) return;
      var role = b.getAttribute('data-role');
      var d = parseInt(b.getAttribute('data-d'), 10);
      var a = state.battle.alloc;
      var total = a.fighters + a.sappers + a.runners;
      var nv = Math.max(0, a[role] + d);
      if (total - a[role] + nv > state.horde) nv = a[role];
      a[role] = nv;
      renderAll();
    };
  });

  // auto spread tick
  setInterval(function () { if (state.auto) autoStep(); }, 1200);

  // idle tick: graves pop zombies
  setInterval(function () {
    var changed = false;
    state.plots.forEach(function (p) {
      if (!p.owned) return;
       p.progress += 100 / (popInterval() / 100);
      if (p.progress >= 100) {
        p.progress = 0;
        state.horde++; changed = true;
      }
    });
    if (changed) renderAll(); else renderPlots();
  }, 100);

  genMap();   // after MAP_R/DIRS are initialized
  renderAll();
})();
