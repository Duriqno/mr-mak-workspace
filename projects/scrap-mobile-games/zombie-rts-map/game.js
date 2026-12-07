/* Zombie RTS — open Lords-Mobile-style world map. Pan the world, grow an army at
   your graveyard, select an interest point and send squads to it. Vanilla JS, DOM. */
(function () {
  'use strict';

  var WORLD_W = 1600, WORLD_H = 1200;
  var POP_MS = 5000;                 // one army zombie per owned grave every 5s
  var SPEED = 110;                   // march speed, px/s

  var TROOP = {
    classic: { name: 'Classic zombie', pow: 1, time: 2, cost: 5, icon: 'Z' },
    strong:  { name: 'Strong zombie',  pow: 3, time: 5, cost: 12, icon: 'S' },
    bomber:  { name: 'Bomber',         pow: 6, time: 8, cost: 20, icon: 'B', kamikaze: true }
  };
  var TROOP_KEYS = ['classic', 'strong', 'bomber'];

  var state = {
    souls: 25,
    troops: { classic: 0, strong: 0, bomber: 0 },     // army composition
    queue: [],                                       // training queue [{type, progress}]
    plots: [],
    cam: { x: 0, y: 0 },
    sel: null,                       // last tapped poi index (info only)
    draft: 0,                        // proposed army size
    showDraft: false,
    ready: 0,                        // squad size waiting at the base, ready to send
    readyType: 'classic',
    draftType: 'classic',
    armySel: false,                  // "Select army" menu toggle
    rows: 3,                         // graveyard grid rows (3..5, expanded by Mall/Moon)
    cleared: {},                     // first-clear-per-run flags
    lastClearAt: 0,                  // for the 60s chain bonus
    bonusSpeed: 0,                   // permanent march speed from Moon Base
    tokens: 0,                       // prestige currency
    runs: 0,
    necro: false,                    // hired necromancer: +1 per pop
    fertile: 0,                      // fertile soil level: pops 10% faster per level
    walls: 0,                        // grave walls level vs raids
    raidIn: 90,                      // seconds until next raid
    marching: [],                    // {x,y,tx,ty,count,poi}
    base: { x: WORLD_W / 2, y: WORLD_H / 2 },
    pois: []
  };

  var PLACES = [
    { name: "Grandma's House", defense: 3, defenders: 2, innocents: 6, reward: 15 },
    { name: 'Corner Store', defense: 8, defenders: 4, innocents: 10, reward: 35 },
    { name: 'School Cafeteria', defense: 15, defenders: 8, innocents: 20, reward: 70 },
    { name: 'Shopping Mall', defense: 30, defenders: 15, innocents: 40, reward: 160, unique: 'row4' },
    { name: 'Airport', defense: 60, defenders: 30, innocents: 80, reward: 400, unique: 'bomber' },
    { name: 'The Moon Base', defense: 120, defenders: 60, innocents: 150, reward: 1000, unique: 'speed' }
  ];
  var RESCUE_RATE = 0.5;           // share of innocents converted to zombies after a won fight

  // lab upgrades (leveled by research)
  state.lab = { active: false, progress: 0, done: 0, up: { speed: 0, rescue: 0, strong: 0, power: 0, hide: 0, pack: 0, siphon: 0, hosp: 0 } };
  var LAB_KEYS = ['speed', 'rescue', 'strong', 'power', 'hide', 'pack', 'siphon', 'hosp'];
  var LAB_NAMES = { speed: 'Fleet Feet (+25% march speed)', rescue: 'Honeyed Words (+10% innocents converted)',
    strong: 'Strong breed — graves pop Strong zombies', power: 'Rabid Bite (+1 battle power per zombie)',
    hide: 'Thick Hide (defenders −1 kill per level)', pack: 'Pack Tactics (+5% power per 10 in squad, per level)',
    siphon: 'Soul siphon (+10% of defense as souls on conquest, per level)', hosp: 'Hospital (25% of lost squad returns wounded, per level)' };
  // the bigger the squad, the slower it shambles (min 40% speed); lab can offset it
  function squadSpeed(count) {
    return SPEED * Math.max(0.4, 1 - 0.015 * count) * (1 + 0.25 * state.lab.up.speed) * (1 + state.bonusSpeed);
  }
  function rescueRate() { return Math.min(0.9, RESCUE_RATE + 0.1 * state.lab.up.rescue); }
  function graveType() { return state.lab.up.strong > 0 ? 'strong' : 'classic'; }
  function labCost() { return 8 + 4 * state.lab.done; }   // paid in zombies (army), not souls
  function sacrifice(n) {                                 // remove n zombies, shamblers first
    TROOP_KEYS.forEach(function (k) {
      var take = Math.min(state.troops[k], n);
      state.troops[k] -= take; n -= take;
    });
  }

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // scatter POIs with a minimum distance from each other and the base
  function genPois(seed) {
    var rnd = mulberry32(seed);
    function scatter(minD, margin) {
      for (var t = 0; t < 500; t++) {
        var x = margin + rnd() * (WORLD_W - 2 * margin);
        var y = margin + rnd() * (WORLD_H - 2 * margin);
        var ok = Math.hypot(x - state.base.x, y - state.base.y) > 180 &&
          state.pois.every(function (p) { return Math.hypot(p.x - x, p.y - y) > minD; });
        if (ok) return { x: Math.round(x), y: Math.round(y) };
      }
      return { x: margin, y: margin };
    }
    state.pois = [];
    PLACES.forEach(function (p) {
      var pos = scatter(220, 80);
      state.pois.push({ name: p.name, defense: p.defense, defenders: p.defenders, innocents: p.innocents,
        reward: p.reward, unique: p.unique || null, type: 'place', x: pos.x, y: pos.y, conquered: false });
    });
    for (var i = 0; i < 10; i++) {
      var pos2 = scatter(140, 60);
      state.pois.push({ name: 'Brain cache', defense: 0, defenders: 0, innocents: 0,
        reward: 5 + Math.floor(rnd() * 10), type: 'loot', x: pos2.x, y: pos2.y, conquered: false });
    }
  }
  genPois(1337);

  // daily quests: 3 random quests per day, rewards in souls
  var QUEST_POOL = [
    { id: 'conquer', desc: 'Conquer 1 place', target: 1, reward: 20, stat: 'conquered' },
    { id: 'pop', desc: 'Pop 15 zombies from graves', target: 15, reward: 15, stat: 'popped' },
    { id: 'research', desc: 'Complete 1 lab search', target: 1, reward: 10, stat: 'researched' },
    { id: 'send', desc: 'Send 2 squads to points', target: 2, reward: 15, stat: 'sent' },
    { id: 'bomb', desc: 'Create 1 bomber', target: 1, reward: 15, stat: 'bombs' }
  ];
  state.stats = { conquered: 0, popped: 0, researched: 0, sent: 0, bombs: 0 };
  state.quests = [];
  (function genQuests() {
    var daySeed = Math.floor(Date.now() / 86400000);
    var rnd = mulberry32(daySeed * 2654435761 >>> 0);
    var pool = QUEST_POOL.slice();
    for (var i = 0; i < 3 && pool.length; i++) {
      var q = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
      state.quests.push({ id: q.id, desc: q.desc, target: q.target, reward: q.reward, stat: q.stat, done: false });
    }
  })();

  function claimQuest(q) {
    if (q.done || state.stats[q.stat] < q.target) return;
    q.done = true;
    state.souls += q.reward;
    log('<b>Quest complete:</b> ' + q.desc + ' (+' + q.reward + ' souls)', true);
    renderAll();
  }

  var questsKey = '';
  function renderQuests() {
    var el = $('quests');
    var key = state.souls + '|' + JSON.stringify(state.stats) + '|' + state.quests.map(function (q) { return q.done ? 1 : 0; }).join('');
    if (key === questsKey) return;
    questsKey = key;
    el.innerHTML = '';
    state.quests.forEach(function (q) {
      var row = document.createElement('div');
      row.className = 'boost';
      var info = document.createElement('div'); info.className = 'info';
      var prog = Math.min(state.stats[q.stat], q.target);
      info.innerHTML = '<strong>' + (q.done ? '✓ ' : '') + q.desc + '</strong><small>' + prog + '/' + q.target +
        ' · reward ' + q.reward + ' souls</small>';
      row.appendChild(info);
      var b = document.createElement('button');
      b.className = 'pbtn';
      b.textContent = q.done ? 'Done' : 'Claim';
      b.disabled = q.done || prog < q.target;
      b.onclick = function () { claimQuest(q); };
      row.appendChild(b);
      el.appendChild(row);
    });
  }

  // grave tiers: 0 Tombstone 4s, 1 Mausoleum 2.5s, 2 Crypt 1.5s (balance pass)
  var TIER_TIME = [4, 2.5, 1.5];
  var TIER_NAME = ['Tombstone', 'Mausoleum', 'Crypt'];
  function tierCost(tier) { return Math.round(20 * Math.pow(2.2, tier)); }
  for (var pi = 0; pi < state.rows * 3; pi++) state.plots.push(newPlot());

  var $ = function (id) { return document.getElementById(id); };
  var soulsEl = $('souls'), armyEl = $('army'), marchEl = $('marching'),
      view = $('view'), world = $('world'), panel = $('panel'), logEl = $('log'),
      plotsEl = $('plots'), trainEl = $('train');

  function plotCost() {
    // idle-game curve: geometric cost growth (~×1.7 per owned grave)
    var owned = state.plots.filter(function (p) { return p.owned; }).length;
    return Math.round(10 * Math.pow(1.6, owned));
  }
  function armyTotal() {
    return TROOP_KEYS.reduce(function (s, k) { return s + state.troops[k]; }, 0);
  }
  function newPlot() {
    return { owned: false, progress: 0, tier: 0, paid: 0, type: 'classic',
      cursed: false, mass: false, haunted: false, hauntAcc: 0, name: '' };
  }
  function ensureRows() {
    while (state.plots.length < state.rows * 3) state.plots.push(newPlot());
  }
  function expandCost() { return Math.round(150 * Math.pow(2, state.rows - 3)); }
  function hireNecro() {
    if (state.necro || state.souls < 50) return;
    state.souls -= 50; state.necro = true;
    log('Necromancer hired: every grave pops +1 extra zombie.');
    renderAll();
  }
  function fertileUp() {
    var c = Math.round(30 * Math.pow(1.8, state.fertile));
    if (state.souls < c) return;
    state.souls -= c; state.fertile++;
    log('Fertile soil Lv' + state.fertile + ': graves pop 10% faster.');
    renderAll();
  }
  function wallsUp() {
    var c = Math.round(25 * Math.pow(2, state.walls));
    if (state.souls < c) return;
    state.souls -= c; state.walls++;
    log('Walls Lv' + state.walls + ': raids hurt less.');
    renderAll();
  }
  function expandRow() {
    if (state.rows >= 5) return;
    var c = expandCost();
    if (state.souls < c) return;
    state.souls -= c; state.rows++;
    ensureRows();
    log('Graveyard expanded to ' + state.rows + ' rows.');
    renderAll();
  }
  function toggleType(p) {
    if (p.type === 'strong' || state.lab.up.strong > 0) {
      p.type = p.type === 'classic' ? 'strong' : 'classic';
      renderAll();
    }
  }
  function synergyBonus(i) {   // +10% pop speed per adjacent owned same-tier grave
    var n = 0;
    var p = state.plots[i];
    [[i - 1, i % 3 !== 0], [i + 1, (i + 1) % 3 !== 0], [i - 3, i >= 3], [i + 3, i + 3 < state.plots.length]].forEach(function (nb) {
      var q = state.plots[nb[0]];
      if (nb[1] && q && q.owned && q.tier === p.tier) n++;
    });
    return 1 + 0.1 * n;
  }
  // bomb factory: convert classics + souls into a bomber (no training queue)
  function renderFactory() {
    var el = trainEl;
    el.innerHTML = '';
    var b = document.createElement('button');
    b.id = 'bombBtn';
    b.className = 'bombbtn';
    b.textContent = 'Bomb factory: 5 Classic + 15 souls → 1 Bomber';
    b.disabled = state.troops.classic < 5 || state.souls < 15;
    b.onclick = function () {
      state.troops.classic -= 5;
      state.souls -= 15;
      state.troops.bomber++;
      state.stats.bombs++;
      log('Bomber created from 5 classics + 15 souls.');
      renderAll();
    };
    el.appendChild(b);
  }

  function upgradePlot(p) {
    var c = tierCost(p.tier);
    if (p.tier >= 2 || state.souls < c) return;
    state.souls -= c; p.tier++; p.paid += c;
    log(TIER_NAME[p.tier] + ' built. Pops every ' + TIER_TIME[p.tier] + 's.');
    renderAll();
  }
  function rushPlot(p) {
    if (state.souls < 5) return;
    state.souls -= 5; p.progress = 1;
    renderAll();
  }
  function destroyPlot(p) {   // sacrifice altar: refund half of what was paid
    var refund = Math.ceil(p.paid / 2);
    state.souls += refund;
    state.plots[state.plots.indexOf(p)] = newPlot();
    log('Grave demolished, +' + refund + ' souls refunded.');
    renderAll();
  }
  function modPlot(p, kind) {   // one-time plot modifiers: mass / cursed / haunted
    var costs = { mass: 50, cursed: 30, haunted: 80 };
    if (p[kind] || state.souls < costs[kind]) return;
    state.souls -= costs[kind];
    p[kind] = true;
    log(kind === 'mass' ? 'Mass grave! Pops 5 at once.' : kind === 'cursed' ? 'Cursed grave: 2× faster pops.' : 'Haunted grave: free bomber every 60s.');
    renderAll();
  }

  var plotsKey = '';
  state._plotEls = [];
  function renderPlots() {
    var cost = plotCost();
    var key = state.souls + '|' + state.rows + '|' + state.lab.up.strong + '|' + state.plots.map(function (p) {
      return (p.owned ? '1' : '0') + p.tier + (p.cursed ? 'c' : '') + (p.mass ? 'm' : '') + (p.haunted ? 'h' : '') + p.type[0] + (p.name || '');
    }).join(',');
    if (key !== plotsKey) {
      plotsKey = key;
      plotsEl.innerHTML = '';
      state._plotEls = [];
      state.plots.forEach(function (p) {
        var d = document.createElement('div');
        var open = !p.owned;
        var cant = open && state.souls < cost;
        d.className = 'plot ' + (p.owned ? 'owned' : open ? 'open' : 'locked') + (cant ? ' cant' : '');
        var grave = document.createElement('div'); grave.className = 'grave'; d.appendChild(grave);
        var bar = document.createElement('div'); bar.className = 'bar';
        var fill = document.createElement('div'); fill.style.width = '0%';
        bar.appendChild(fill); d.appendChild(bar);
        var t = document.createElement('small');
        if (p.owned) {
          t.style.color = 'var(--dim)';
          var spd = TIER_TIME[p.tier] * (p.cursed ? 0.5 : 1);
          t.textContent = TIER_NAME[p.tier] + (p.name ? ' "' + p.name + '"' : '') + ' · +' + (p.mass ? 5 : 1) + ' ' +
            TROOP[p.type].name + ' / ' + spd + 's' + (p.cursed ? ' (cursed)' : '') + (p.haunted ? ' (haunted)' : '');
          var row = document.createElement('div');
          row.className = 'plotbtns';
          var typeB = document.createElement('button');
          typeB.className = 'pbtn';
          typeB.textContent = 'Type: ' + TROOP[p.type].icon + (p.type === 'strong' || state.lab.up.strong > 0 ? '' : ' (lab?)');
          typeB.disabled = p.type !== 'strong' && state.lab.up.strong === 0;
          typeB.onclick = function () { toggleType(p); };
          row.appendChild(typeB);
          [['mass', 'Mass · 50'], ['cursed', 'Curse · 30'], ['haunted', 'Haunt · 80']].forEach(function (m) {
            if (p[m[0]]) return;
            var mb = document.createElement('button');
            mb.className = 'pbtn'; mb.textContent = m[1];
            mb.disabled = state.souls < ({ mass: 50, cursed: 30, haunted: 80 })[m[0]];
            mb.onclick = function () { modPlot(p, m[0]); };
            row.appendChild(mb);
          });
          if (p.tier < 2) {
            var up = document.createElement('button');
            up.className = 'pbtn'; up.textContent = 'Upgrade ' + TIER_NAME[p.tier + 1] + ' · ' + tierCost(p.tier) + ' souls';
            up.disabled = state.souls < tierCost(p.tier);
            up.onclick = function () { upgradePlot(p); };
            row.appendChild(up);
          }
          var rush = document.createElement('button');
          rush.className = 'pbtn'; rush.textContent = 'Rush · 5 souls';
          rush.disabled = state.souls < 5;
          rush.onclick = function () { rushPlot(p); };
          row.appendChild(rush);
          var del = document.createElement('button');
          del.className = 'pbtn'; del.textContent = 'Demolish +' + Math.ceil(p.paid / 2);
          del.onclick = function () { destroyPlot(p); };
          row.appendChild(del);
          var nm = document.createElement('button');
          nm.className = 'pbtn'; nm.textContent = 'Name';
          nm.onclick = function () {
            var v = (typeof prompt === 'function') ? prompt('Name this grave', p.name || '') : '';
            if (v) { p.name = String(v).slice(0, 12); renderAll(); }
          };
          row.appendChild(nm);
          d.appendChild(row);
        } else {
          t.className = 'buylabel';
          t.textContent = 'Tap to buy · ' + cost + ' souls';
          d.onclick = function () {
            if (state.souls < cost) return;
            state.souls -= cost; p.owned = true; p.progress = 0; p.paid = cost; p.type = graveType();
            renderAll();
          };
        }
        d.appendChild(t);
        plotsEl.appendChild(d);
        state._plotEls.push(fill);
      });
    }
    // update progress bars in place (no DOM wipe per tick)
    state.plots.forEach(function (p, i) {
      if (p.owned && state._plotEls[i]) state._plotEls[i].style.width = (p.progress * 100) + '%';
    });
  }

  function log(msg, html) {
    if (html) logEl.innerHTML = msg; else logEl.textContent = msg;
  }

  function renderHeader() {
    soulsEl.textContent = state.souls;
    armyEl.textContent = armyTotal() + ' (' + TROOP_KEYS.map(function (k) {
      return TROOP[k].icon + state.troops[k];
    }).join(' ') + ')';
    marchEl.textContent = state.marching.length;
  }

  var iconVersion = 0;               // bump to rebuild base/POI icons
  var panelKey = '';                 // skip panel rebuilds when nothing changed
  state._iv = -1;
  state._squadEls = [];

  function renderWorld() {
    var vw = view.clientWidth || 360, vh = view.clientHeight || 480;
    state.cam.x = Math.max(0, Math.min(WORLD_W - vw, state.cam.x));
    state.cam.y = Math.max(0, Math.min(WORLD_H - vh, state.cam.y));
    world.style.width = WORLD_W + 'px';
    world.style.height = WORLD_H + 'px';
    world.style.transform = 'translate(' + (-state.cam.x) + 'px,' + (-state.cam.y) + 'px)';
    // rebuild icons only when selection/conquest changed — never wipe them per tick,
    // otherwise taps on POIs/buttons get eaten by the 100ms re-render
    if (state._iv !== iconVersion) {
      state._iv = iconVersion;
      world.innerHTML = '';
      state._squadEls = [];
      var base = document.createElement('div');
      base.className = 'base';
      base.style.left = (state.base.x - 24) + 'px';
      base.style.top = (state.base.y - 24) + 'px';
      base.innerHTML = '<span class="rip">RIP</span><small>GRAVEYARD</small>';
      world.appendChild(base);
      state.pois.forEach(function (p, i) {
        var d = document.createElement('div');
        d.className = 'poi t-' + p.type + (p.conquered ? ' conquered' : '') + (state.sel === i ? ' sel' : '');
        d.style.left = (p.x - 20) + 'px';
        d.style.top = (p.y - 20) + 'px';
        var code = p.type === 'loot' ? '♦+' : p.name.replace(/[^A-Za-z ]/g, '').split(' ')[0].slice(0, 3).toUpperCase();
        d.innerHTML = '<span>' + code + '</span><small>' + p.name + '</small>';
        d.onclick = function () {
          state.sel = i; iconVersion++;
          if (state.ready > 0 && !p.conquered) {
            send(state.ready, i);       // tap a point = send the ready squad
            state.ready = 0;
          }
          renderAll();
        };
        world.appendChild(d);
      });
      // ready squad waiting at the base
      if (state.ready > 0) {
        var r = document.createElement('div');
        r.className = 'squad ready' + (state.armySel ? ' sel' : '');
        r.id = 'readySquad';
        r.style.left = (state.base.x + 34) + 'px';
        r.style.top = (state.base.y - 6) + 'px';
        r.textContent = TROOP[state.readyType].icon + state.ready;
        world.appendChild(r);
      }
    }
    // sync squad markers in place
    while (state._squadEls.length < state.marching.length) {
      var s = document.createElement('div');
      s.className = 'squad';
      world.appendChild(s);
      state._squadEls.push(s);
    }
    while (state._squadEls.length > state.marching.length) {
      world.removeChild(state._squadEls.pop());
    }
    state.marching.forEach(function (g, i) {
      var el = state._squadEls[i];
      el.style.left = (g.x - 12) + 'px';
      el.style.top = (g.y - 12) + 'px';
      el.textContent = g.count;
      var d = Math.hypot(g.tx - g.x, g.ty - g.y);
      el.setAttribute('data-eta', Math.ceil(d / squadSpeed(g.count)) + 's');   // travel time left
    });
  }

  var labKey = '';
  function renderLab() {
    var key = state.lab.active + '|' + Math.floor(state.lab.progress * 10) + '|' + state.lab.done + '|' +
      armyTotal() + '|' + LAB_KEYS.map(function (k) { return state.lab.up[k]; }).join(',') + '|' +
      state.pois.filter(function (p) { return p.type === 'place' && p.conquered; }).length + '|' + state.tokens;
    if (key === labKey) return;
    labKey = key;
    var el = $('lab');
    el.innerHTML = '';
    var row = document.createElement('div');
    row.className = 'boost';
    var info = document.createElement('div'); info.className = 'info';
    var pct = state.lab.active ? Math.min(100, state.lab.progress / 8 * 100) : 0;
    info.innerHTML = '<strong>Search for upgrade</strong><small>' +
      (state.lab.active ? 'Researching… ' + pct.toFixed(0) + '%' : state.lab.done + ' upgrade(s) found') +
      ' · costs ' + labCost() + ' zombies (sacrificed from your army)</small>';
    row.appendChild(info);
    var bar = document.createElement('div'); bar.className = 'bar';
    var fill = document.createElement('div'); fill.style.width = pct + '%';
    bar.appendChild(fill); row.appendChild(bar);
    var b = document.createElement('button');
    b.id = 'labBtn';
    b.textContent = state.lab.active ? 'Searching…' : 'Search · ' + labCost() + ' zombies';
    b.disabled = state.lab.active || armyTotal() < labCost();
    b.onclick = function () {
      if (state.lab.active || armyTotal() < labCost()) return;
      sacrifice(labCost());
      state.lab.active = true; state.lab.progress = 0;
      renderAll();
    };
    row.appendChild(b);
    el.appendChild(row);
    LAB_KEYS.forEach(function (k) {
      var r = document.createElement('div');
      r.className = 'boost';
      var i2 = document.createElement('div'); i2.className = 'info';
      i2.innerHTML = '<strong>' + LAB_NAMES[k] + '</strong><small>Lv ' + state.lab.up[k] + '</small>';
      r.appendChild(i2);
      el.appendChild(r);
    });
    // prestige button once every place is conquered
    var places = state.pois.filter(function (p) { return p.type === 'place'; });
    if (places.length && places.every(function (p) { return p.conquered; })) {
      var pr = document.createElement('div');
      pr.className = 'boost';
      var pi2 = document.createElement('div'); pi2.className = 'info';
      pi2.innerHTML = '<strong>Rise Again</strong><small>All places conquered! Reset for +' + places.length +
        ' Brain Tokens. Graves keep their tiers; lab and tokens persist.</small>';
      pr.appendChild(pi2);
      var pb = document.createElement('button');
      pb.id = 'riseBtn'; pb.textContent = 'Rise Again';
      pb.onclick = riseAgain;
      pr.appendChild(pb);
      el.appendChild(pr);
    }
  }

  function renderPanel() {
    var p0 = state.sel === null ? null : state.pois[state.sel];
    var key = state.showDraft + '|' + state.draft + '|' + state.draftType + '|' + armyTotal() + '|' + state.ready + '|' +
      state.readyType + '|' + state.armySel + '|' + state.sel + '|' + (p0 && p0.conquered);
    if (key === panelKey) return;
    panelKey = key;
    panel.innerHTML = '';
    if (state.showDraft) {
      // troop type picker + size stepper for the new army
      var types = document.createElement('div');
      types.className = 'draftrow';
      TROOP_KEYS.forEach(function (k) {
        var tb = document.createElement('button');
        tb.className = 'step type' + (state.draftType === k ? ' on' : '');
        tb.textContent = TROOP[k].icon + ' ' + TROOP[k].name + ' ×' + state.troops[k];
        tb.onclick = function () {
          state.draftType = k;
          state.draft = Math.min(state.draft, state.troops[k]);
          renderAll();
        };
        types.appendChild(tb);
      });
      panel.appendChild(types);
      var row = document.createElement('div');
      row.className = 'draftrow';
      [-10, -1, 1, 10].forEach(function (d) {
        var b = document.createElement('button');
        b.className = 'step';
        b.textContent = (d > 0 ? '+' : '') + d;
        b.onclick = function () {
          state.draft = Math.max(0, Math.min(state.troops[state.draftType], state.draft + d));
          renderAll();
        };
        row.appendChild(b);
      });
      var lbl = document.createElement('b');
      lbl.id = 'draftSize';
      lbl.textContent = state.draft;
      row.appendChild(lbl);
      var go = document.createElement('button');
      go.id = 'createBtn';
      go.textContent = 'Create ' + state.draft + ' ' + TROOP[state.draftType].name + 's';
      go.disabled = state.draft < 1;
      go.onclick = function () {
        state.troops[state.draftType] -= state.draft;
        state.ready = state.draft;
        state.readyType = state.draftType;
        state.draft = 0; state.showDraft = false;
        $('menuCreate').classList.remove('on');
        iconVersion++;
        log(TROOP[state.readyType].name + ' army of ' + state.ready + ' ready at the graveyard. Tap a point on the map to send it.');
        renderAll();
      };
      row.appendChild(go);
      panel.appendChild(row);
      return;
    }
    var info = document.createElement('div');
    info.className = 'info';
    var p = p0;
    info.innerHTML = '<strong>Army: ' + armyTotal() + ' (' + TROOP_KEYS.map(function (k) {
      return TROOP[k].icon + state.troops[k];
    }).join(' ') + ') · Ready: ' + (state.ready > 0 ? state.ready + ' ' + TROOP[state.readyType].name + 's' : '—') + '</strong><small>' +
      (p ? p.name + (p.conquered ? ' — conquered ✓' : ' — defense ' + p.defense + ' · ' + p.defenders + ' defenders · ' +
        p.innocents + ' innocents · reward ' + p.reward + ' souls') +
        (state.ready > 0 && !p.conquered ? ' · tap it to send the ready squad' : '')
      : 'Use the right menu to create or select an army, then tap a point.') + '</small>';
    panel.appendChild(info);
  }

  function send(count, poiIdx) {
    if (count < 1) return;   // ready squads are already deducted from the army
    var p = state.pois[poiIdx];
    state.marching.push({ x: state.base.x, y: state.base.y, tx: p.x, ty: p.y, count: count,
      type: state.readyType, typePow: TROOP[state.readyType].pow, poi: poiIdx });
    state.stats.sent++;
    log(count + ' ' + TROOP[state.readyType].name + 's march on ' + p.name + '…');
    renderAll();
  }

  function resolve(g) {
    var p = state.pois[g.poi];
    if (g.count > p.defense) {
      p.conquered = true;
      iconVersion++;
      state.stats.conquered++;
      var power = g.count * (g.typePow || 1) + state.lab.up.power;   // troop type + lab: rabid bite
      if (state.lab.up.pack > 0)   // pack tactics: +5% power per 10 in squad per level
        power = Math.round(power * (1 + 0.05 * state.lab.up.pack * Math.floor(g.count / 10)));
      // reward tiers: first clear per run ×2, chain bonus +20% within 60s
      var reward = p.reward;
      var first = !state.cleared[g.poi];
      if (first) { reward *= 2; state.cleared[g.poi] = true; }
      if (Date.now() - state.lastClearAt < 60000) reward = Math.round(reward * 1.2);
      state.lastClearAt = Date.now();
      state.souls += reward + Math.round(p.defense * 0.1 * state.lab.up.siphon);   // soul siphon
      var lost = Math.min(g.count, Math.max(1, p.defenders - state.lab.up.hide)); // thick hide
      // unique high-tier rewards
      if (p.unique === 'row4') state.rows = Math.max(state.rows, 4);
      if (p.unique === 'bomber') state.troops.bomber++;
      if (p.unique === 'speed') state.bonusSpeed += 0.10;
      var survivors = TROOP[g.type].kamikaze ? 0 : g.count - lost;   // bombers explode: none survive
      // conversion rate by tier: small points 50%, high points 30% (+lab bonus)
      var baseRate = p.defense < 10 ? 0.5 : 0.3;
      var rescued = Math.floor(p.innocents * Math.min(0.9, baseRate + 0.1 * state.lab.up.rescue));
      state.troops[g.type] += survivors;      // survivors of the squad's type march home
      state.troops.classic += rescued;        // converted innocents are classic zombies
      log('<b>' + p.name + ' conquered!</b> ' + g.count + ' zombies (power ' + power + ') vs defense ' +
        p.defense + ' (' + p.defenders + ' defenders) — ' + survivors + ' survivor(s) home, ' +
        rescued + ' innocent(s) converted. +' + reward + ' souls' +
        (first ? ' (first clear ×2)' : '') + (p.unique ? ' · bonus: ' + p.unique : '') + '.', true);
    } else {
      var back = Math.floor(g.count * 0.25 * state.lab.up.hosp);   // hospital: wounded return as classics
      state.troops.classic += back;
      log(p.name + ' held — ' + g.count + ' zombies lost (defense ' + p.defense +
        ', ' + p.defenders + ' defenders)' + (back > 0 ? ', ' + back + ' wounded crawled back (hospital)' : '') +
        '. No innocents rescued.');
    }
  }

  var homeUpKey = '';
  function renderHomeUp() {
    var el = $('homeUp');
    var key = state.souls + '|' + state.rows + '|' + state.necro + '|' + state.fertile + '|' + state.walls;
    if (key === homeUpKey) return;
    homeUpKey = key;
    el.innerHTML = '';
    var row = document.createElement('div');
    row.className = 'draftrow';
    function mkBtn(label, cost, disabled, fn) {
      var b = document.createElement('button');
      b.className = 'pbtn'; b.textContent = label + (cost ? ' · ' + cost + ' souls' : '');
      b.disabled = disabled;
      b.onclick = fn;
      row.appendChild(b);
    }
    mkBtn('Hire Necromancer (+1/pop)', 50, state.necro || state.souls < 50, hireNecro);
    mkBtn('Fertile soil Lv' + (state.fertile + 1) + ' (−10% pop time)', Math.round(30 * Math.pow(1.8, state.fertile)), state.souls < Math.round(30 * Math.pow(1.8, state.fertile)), fertileUp);
    mkBtn('Walls Lv' + (state.walls + 1) + ' (raids −5%)', Math.round(25 * Math.pow(2, state.walls)), state.souls < Math.round(25 * Math.pow(2, state.walls)), wallsUp);
    if (state.rows < 5) mkBtn('Expand graveyard row ' + (state.rows + 1), expandCost(), state.souls < expandCost(), expandRow);
    el.appendChild(row);
  }

  function renderAll() {
    ensureRows();
    renderHeader();
    renderPlots();
    renderFactory();
    renderHomeUp();
    renderQuests();
    renderWorld();
    renderPanel();
    renderLab();
  }

  // Home / Map / Lab tabs
  var tabs = { Home: $('viewHome'), Map: $('viewMap'), Lab: $('viewLab') };
  Object.keys(tabs).forEach(function (name) {
    $('tab' + name).onclick = function () {
      Object.keys(tabs).forEach(function (n) {
        $('tab' + n).classList.toggle('active', n === name);
        tabs[n].classList.toggle('active', n === name);
      });
    };
  });

  // right vertical menu
  $('menuCreate').onclick = function () {
    if (!state.showDraft) state.draft = Math.min(10, state.troops[state.draftType]);
    state.showDraft = true;
    $('menuCreate').classList.add('on');
    renderAll();
  };
  $('menuSelect').onclick = function () {
    state.armySel = !state.armySel;
    state.showDraft = false;
    $('menuCreate').classList.remove('on');
    $('menuSelect').classList.toggle('on', state.armySel);
    iconVersion++;
    renderAll();
  };

  // pan by dragging
  var drag = null;
  view.addEventListener('pointerdown', function (e) {
    drag = { x: e.clientX, y: e.clientY, cam: { x: state.cam.x, y: state.cam.y } };
  });
  view.addEventListener('pointermove', function (e) {
    if (!drag) return;
    state.cam.x = drag.cam.x - (e.clientX - drag.x);
    state.cam.y = drag.cam.y - (e.clientY - drag.y);
    renderWorld();
  });
  view.addEventListener('pointerup', function () { drag = null; });

  // game tick: graves pop army + squads march
  var last = Date.now();
  setInterval(function () {
    var now = Date.now();
    var dt = (now - last) / 1000;
    last = now;
    var popped = false;
    state.plots.forEach(function (p) {
      if (!p.owned) return;
      var tSec = TIER_TIME[p.tier] * (p.cursed ? 0.5 : 1) * Math.pow(0.9, state.fertile) / synergyBonus(state.plots.indexOf(p));
      p.progress += dt / tSec;
      if (p.progress >= 1) {
        p.progress = 0;
        var n = (p.mass ? 5 : 1) + (state.necro ? 1 : 0);
        state.troops[p.type] += n;
        state.stats.popped += n;
        popped = true;
      }
      if (p.haunted) {           // haunted grave: free bomber every 60s
        p.hauntAcc += dt;
        if (p.hauntAcc >= 60) { p.hauntAcc = 0; state.troops.bomber++; log('The haunted grave coughs up a Bomber.'); popped = true; }
      }
    });
    // survivor raids on the graveyard
    state.raidIn -= dt;
    if (state.raidIn <= 0) {
      state.raidIn = 90 + Math.random() * 60;
      var lossFrac = Math.max(0.05, 0.30 - 0.05 * state.walls);
      var lost = Math.floor(armyTotal() * lossFrac);
      if (lost > 0) {
        sacrifice(lost);
        log('Survivor raid on the graveyard! Lost ' + lost + ' zombies (walls Lv' + state.walls + ').');
        popped = true;
      }
    }
    if (state.lab.active) {
      state.lab.progress += dt;
      if (state.lab.progress >= 8) {                 // 8s research
        state.lab.active = false;
        state.lab.done++;
        var k = LAB_KEYS[Math.floor(Math.random() * LAB_KEYS.length)];
        state.lab.up[k]++;
        state.stats.researched++;
        log('<b>Upgrade found:</b> ' + LAB_NAMES[k] + ' (Lv ' + state.lab.up[k] + ')', true);
      }
    }
    var arrived = [];
    state.marching.forEach(function (g) {
      var dx = g.tx - g.x, dy = g.ty - g.y;
      var d = Math.hypot(dx, dy);
      var step = squadSpeed(g.count) * dt;
      if (d <= step) { g.x = g.tx; g.y = g.ty; arrived.push(g); }
      else { g.x += dx / d * step; g.y += dy / d * step; }
    });
    if (arrived.length) {
      state.marching = state.marching.filter(function (g) { return arrived.indexOf(g) < 0; });
      arrived.forEach(resolve);
    }
    renderAll();   // safe now: icons/panel/lab are keyed, squads update in place
  }, 100);

  // offline production (capped at 8h), persisted via localStorage
  var store = (typeof localStorage !== 'undefined') ? localStorage : null;
  if (store) {
    try {
      var saved = JSON.parse(store.getItem('zrts_save') || 'null');
      if (saved && saved.t) {
        if (saved.plots) {
          saved.plots.forEach(function (sp, i) {
            if (state.plots[i] && sp.o) { state.plots[i].owned = true; state.plots[i].tier = sp.t || 0; state.plots[i].paid = 10; }
          });
        }
        var away = Math.min(8 * 3600, (Date.now() - saved.t) / 1000);
        if (away > 10) {
          var gained = 0;
          state.plots.forEach(function (p) {
            if (!p.owned) return;
            gained += Math.floor(away / (TIER_TIME[p.tier] * (p.cursed ? 0.5 : 1)));
          });
          if (gained > 0) {
            state.troops.classic += gained;
            log('While you were away (' + Math.round(away / 60) + ' min), graves popped ' + gained + ' zombies.');
          }
        }
      }
    } catch (e) {}
    setInterval(function () {
      try {
        store.setItem('zrts_save', JSON.stringify({
          t: Date.now(),
          plots: state.plots.map(function (p) { return { o: p.owned ? 1 : 0, t: p.tier }; })
        }));
      } catch (e) {}
    }, 5000);
  }

  // prestige: Rise Again — available once every place is conquered
  function riseAgain() {
    var n = state.pois.filter(function (p) { return p.type === 'place' && p.conquered; }).length;
    if (n < PLACES.length) return;
    state.tokens += n;
    state.runs++;
    genPois(1000 + state.runs * 7919);
    state.souls = 20;
    state.troops = { classic: 0, strong: 0, bomber: 0 };
    state.ready = 0; state.marching = [];
    state.cleared = {}; state.lastClearAt = 0;
    // graves carry over their tier (prestige bonus); everything else resets
    state.plots.forEach(function (p) {
      p.progress = 0; p.paid = 0; p.type = 'classic';
      p.cursed = false; p.mass = false; p.haunted = false; p.hauntAcc = 0;
      if (!p.owned) { p.tier = 0; p.name = ''; }
    });
    state.cam.x = state.base.x - 180;
    state.cam.y = state.base.y - 240;
    iconVersion++;
    log('<b>Rise Again!</b> +' + n + ' Brain Tokens (total ' + state.tokens + '). Fresh map; your grave tiers survive.', true);
    renderAll();
  }

  // center the base at start
  state.cam.x = state.base.x - 180;
  state.cam.y = state.base.y - 240;
  renderAll();
  if (typeof window !== 'undefined') { window.__zrts = state; window.__zrtsResolve = resolve; }   // debug/test handle
})();
