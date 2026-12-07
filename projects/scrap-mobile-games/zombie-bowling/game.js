/* Zombie Bowling — flat 2D prototype. One screen, touch first, no dependencies.
   Flick up to roll, swipe sideways to nudge wobbling zombie pins. */
(function () {
  'use strict';

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  var W = 0, H = 0, LANE = { x: 0, w: 0, top: 0, bottom: 0 };
  var BALL_R = 14, PIN_R = 16, TIP = 0.75; // radians before a pin falls
  var RACKS = 5, NUDGES_PER_RACK = 3;

  var state = { phase: 'aim', rack: 1, total: 0, rackScore: 0, nudges: NUDGES_PER_RACK, roast: '' };
  var ball = { x: 0, y: 0, vx: 0, vy: 0, rolling: false };
  var pins = [];

  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W; canvas.height = H;
    LANE.w = Math.min(W * 0.72, 340);
    LANE.x = (W - LANE.w) / 2;
    LANE.top = H * 0.10;
    LANE.bottom = H * 0.88;
    resetBall();
  }

  function resetBall() {
    ball.x = W / 2; ball.y = LANE.bottom - BALL_R - 8;
    ball.vx = 0; ball.vy = 0; ball.rolling = false;
  }

  function rackPins() {
    pins = [];
    var rows = [1, 2, 3, 4];
    var gapX = PIN_R * 2.3, gapY = PIN_R * 2.4;
    var startY = LANE.top + 90, startX = W / 2;
    for (var r = 0; r < rows.length; r++) {
      for (var i = 0; i < rows[r]; i++) {
        var off = (i - (rows[r] - 1) / 2) * gapX;
        pins.push({
          x: startX + off, y: startY + r * gapY,
          vx: 0, vy: 0, angle: 0, angVel: (Math.random() - 0.5) * 0.02,
          downed: false, fall: 0, seed: Math.random() * 6.28
        });
      }
    }
  }

  function startRack() {
    state.rackScore = 0;
    state.nudges = NUDGES_PER_RACK;
    state.phase = 'aim';
    state.roast = '';
    rackPins();
    resetBall();
  }

  function launch(dx, dy) {
    var speed = Math.min(Math.hypot(dx, dy) * 6, 2600);
    if (speed < 500) return;
    var len = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / len) * speed * 0.55;
    ball.vy = (dy / len) * speed; // dy is negative for an upward swipe
    ball.rolling = true;
    state.phase = 'roll';
  }

  function nudge(dir) {
    if (state.phase !== 'nudge' || state.nudges <= 0) return;
    state.nudges--;
    for (var i = 0; i < pins.length; i++) {
      var p = pins[i];
      if (!p.downed) p.angVel += dir * (0.55 + Math.random() * 0.25);
    }
  }

  function step(dt) {
    if (state.phase === 'roll' && ball.rolling) {
      ball.x += ball.vx * dt; ball.y += ball.vy * dt;
      ball.vx *= Math.pow(0.35, dt); ball.vy *= Math.pow(0.55, dt);
      if (ball.x < LANE.x + BALL_R) { ball.x = LANE.x + BALL_R; ball.vx = Math.abs(ball.vx); }
      if (ball.x > LANE.x + LANE.w - BALL_R) { ball.x = LANE.x + LANE.w - BALL_R; ball.vx = -Math.abs(ball.vx); }
      for (var i = 0; i < pins.length; i++) {
        var p = pins[i];
        if (p.downed) continue;
        var dx = p.x - ball.x, dy = p.y - ball.y;
        var d = Math.hypot(dx, dy);
        if (d < BALL_R + PIN_R && d > 0) {
          var nx = dx / d, ny = dy / d;
          var impact = Math.hypot(ball.vx, ball.vy);
          p.vx += nx * impact * 0.9; p.vy += ny * impact * 0.9;
          p.angVel += (Math.random() - 0.5) * impact * 0.004 + nx * 0.25;
          ball.vx *= 0.55; ball.vy *= 0.55;
        }
      }
      if (ball.y < LANE.top - 80 || Math.hypot(ball.vx, ball.vy) < 25) {
        ball.rolling = false;
        state.phase = 'nudge';
      }
    }

    var moving = ball.rolling;
    for (var j = 0; j < pins.length; j++) {
      var q = pins[j];
      if (!q.downed) {
        q.x += q.vx * dt; q.y += q.vy * dt;
        q.vx *= Math.pow(0.2, dt); q.vy *= Math.pow(0.2, dt);
        // wobble: spring back toward upright
        q.angVel += (-q.angle * 26 - q.angVel * 3.2) * dt;
        q.angle += q.angVel * dt;
        if (Math.abs(q.angle) > TIP) { q.downed = true; state.rackScore++; }
        if (Math.abs(q.vx) + Math.abs(q.vy) + Math.abs(q.angVel) > 4) moving = true;
      } else if (q.fall < 1) {
        q.fall = Math.min(1, q.fall + dt * 4);
        moving = true;
      }
    }
    if (state.phase === 'nudge' && !moving && state.nudges === 0) {
      // let the player read the result briefly, then next rack on tap
    }
  }

  function nextRack() {
    state.total += state.rackScore;
    if (state.rackScore === 10) state.roast = 'STRIKE! A strike is just ten slow handshakes.';
    else if (state.rackScore === 0) state.roast = 'Gutter ball. The zombies are unimpressed.';
    else state.roast = state.rackScore + ' down. The pins had families.';
    if (state.rack >= RACKS) {
      state.phase = 'over';
    } else {
      state.rack++;
      startRack();
    }
  }

  function draw() {
    ctx.fillStyle = '#14101c';
    ctx.fillRect(0, 0, W, H);

    // lane
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(LANE.x, LANE.top, LANE.w, LANE.bottom - LANE.top);
    ctx.fillStyle = '#5d4128';
    ctx.fillRect(LANE.x + 6, LANE.top, LANE.w - 12, LANE.bottom - LANE.top);
    ctx.strokeStyle = '#2c1e12';
    ctx.lineWidth = 4;
    ctx.strokeRect(LANE.x, LANE.top, LANE.w, LANE.bottom - LANE.top);

    // pins (zombies): capsule body + green head + face
    for (var i = 0; i < pins.length; i++) {
      var p = pins[i];
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.downed ? p.angle * 0 + Math.sign(p.angVel || 1) * (Math.PI / 2) * p.fall : p.angle);
      if (p.downed) ctx.globalAlpha = 1 - p.fall * 0.4;
      ctx.fillStyle = '#e8e3d8';
      ctx.beginPath();
      ctx.roundRect(-PIN_R * 0.55, -PIN_R, PIN_R * 1.1, PIN_R * 2, 7);
      ctx.fill();
      ctx.fillStyle = '#7fae4c';
      ctx.beginPath();
      ctx.arc(0, -PIN_R * 1.25, PIN_R * 0.75, 0, 6.29);
      ctx.fill();
      ctx.fillStyle = '#14101c';
      ctx.beginPath(); ctx.arc(-4, -PIN_R * 1.3, 2, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(4, -PIN_R * 1.3, 2, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#14101c';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-5, -PIN_R * 1.05);
      ctx.quadraticCurveTo(0, -PIN_R * 0.9 + Math.sin(p.seed + performance.now() / 300) * 1.5, 5, -PIN_R * 1.05);
      ctx.stroke();
      ctx.restore();
    }

    // ball
    ctx.fillStyle = '#f2f2f2';
    ctx.beginPath(); ctx.arc(ball.x, ball.y, BALL_R, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#c33';
    ctx.beginPath(); ctx.arc(ball.x - 4, ball.y - 3, 2.4, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(ball.x + 4, ball.y + 2, 2.4, 0, 6.29); ctx.fill();

    // HUD
    ctx.fillStyle = '#e8e3d8';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Rack ' + state.rack + '/' + RACKS + '   Score ' + state.total + (state.rackScore ? ' (+' + state.rackScore + ')' : ''), 16, 30);
    ctx.textAlign = 'right';
    ctx.fillText(state.phase === 'nudge' ? 'Nudges ' + state.nudges : '', W - 16, 30);
    ctx.textAlign = 'center';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = '#9a92b0';
    if (state.phase === 'aim') ctx.fillText('Flick UP to roll the ball', W / 2, H - 24);
    else if (state.phase === 'nudge') ctx.fillText('Swipe LEFT/RIGHT to nudge wobbling zombies — tap to continue', W / 2, H - 24);
    else if (state.phase === 'over') {
      ctx.fillStyle = '#e8e3d8';
      ctx.font = '700 28px system-ui, sans-serif';
      ctx.fillText('Game over — ' + state.total + ' zombies downed', W / 2, H / 2 - 30);
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillStyle = '#9a92b0';
      ctx.fillText(state.roast || 'A strike is just ten slow handshakes.', W / 2, H / 2 + 4);
      ctx.fillText('Tap to bowl again', W / 2, H / 2 + 34);
    }
    if (state.roast && state.phase === 'nudge') {
      ctx.fillStyle = '#c9a86a';
      ctx.font = 'italic 14px system-ui, sans-serif';
      ctx.fillText(state.roast, W / 2, LANE.top - 14);
    }
  }

  var last = 0;
  function loop(t) {
    var dt = Math.min((t - last) / 1000 || 0, 0.033);
    last = t;
    step(dt);
    draw();
    requestAnimationFrame(loop);
  }

  // input: swipe gestures, touch + mouse
  var sx = 0, sy = 0, st = 0;
  function down(x, y) { sx = x; sy = y; st = performance.now(); }
  function up(x, y) {
    var dx = x - sx, dy = y - sy;
    if (state.phase === 'over') { startRack(); state.rack = 1; state.total = 0; return; }
    if (state.phase === 'aim') { if (dy < -24) launch(dx, dy); return; }
    if (state.phase === 'nudge') {
      if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy)) { nudge(dx > 0 ? 1 : -1); return; }
      if (Math.abs(dx) < 20 && Math.abs(dy) < 20) nextRack();
    }
  }
  canvas.addEventListener('touchstart', function (e) { e.preventDefault(); var t = e.changedTouches[0]; down(t.clientX, t.clientY); }, { passive: false });
  canvas.addEventListener('touchend', function (e) { e.preventDefault(); var t = e.changedTouches[0]; up(t.clientX, t.clientY); }, { passive: false });
  canvas.addEventListener('mousedown', function (e) { down(e.clientX, e.clientY); });
  canvas.addEventListener('mouseup', function (e) { up(e.clientX, e.clientY); });

  window.addEventListener('resize', resize);
  resize();
  startRack();
  requestAnimationFrame(loop);
})();
