(function () {
  'use strict';

  var canvas = document.getElementById('space');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');

  var intro = document.getElementById('intro');
  var enter = document.getElementById('enter');
  var message = document.getElementById('message');
  var sendBtn = document.getElementById('send');
  var composerLine = document.querySelector('.composer-line');
  var hint = document.querySelector('.composer-hint');

  var TAU = Math.PI * 2;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var W = 0, H = 0, DPR = 1, CX = 0, CY = 0;
  var focalL = 1, focalV = 1;

  var stars = [];
  var beams = [];
  var flashes = [];
  var mouse = { x: -9999, y: -9999, active: false };
  var awake = false;
  var awakeAt = 0;
  var sending = false;
  var start = performance.now();
  var last = start;
  var hintText = hint ? hint.textContent : '';
  var hintTimer = 0;
  var resizeTimer = 0;
  var STAR_CAP = reduce ? 1700 : 5400;

  var cam = { yaw: 0, pitch: 0, vy: 0, vp: 0, cy: 1, sy: 0, cp: 1, sp: 0 };
  var drag = { on: false, id: null, x: 0, y: 0, moved: 0 };

  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function easeOut(p) { return 1 - Math.pow(1 - p, 3); }
  function smooth(p) { return p * p * (3 - 2 * p); }

  /* ---------- 天球 ---------- */

  function randomDirection() {
    var z = rand(-1, 1);
    var t = rand(0, TAU);
    var r = Math.sqrt(1 - z * z);
    return { x: r * Math.cos(t), y: z, z: r * Math.sin(t) };
  }

  function createStar(opts) {
    opts = opts || {};
    var hero = opts.hero == null ? Math.random() < 0.014 : opts.hero;
    var dir = opts.x == null ? randomDirection() : { x: opts.x, y: opts.y, z: opts.z };

    return {
      x: dir.x,
      y: dir.y,
      z: dir.z,
      r: opts.r == null
        ? (hero ? rand(1.9, 2.7) : 0.35 + Math.pow(Math.random(), 2.1) * 1.5)
        : opts.r,
      a: opts.a == null
        ? (hero ? rand(0.72, 0.94) : 0.12 + Math.pow(Math.random(), 2) * 0.82)
        : opts.a,
      phase: rand(0, TAU),
      speed: rand(0.00035, 0.0015),
      warm: opts.warm == null ? Math.random() < 0.09 : opts.warm,
      born: opts.born == null ? start : opts.born,
      fixed: !!opts.fixed,
      grow: opts.fixed ? 0 : 1
    };
  }

  function seed() {
    var kept = [];
    for (var k = 0; k < stars.length; k++) {
      if (stars[k].fixed) kept.push(stars[k]);
    }

    stars.length = 0;
    for (k = 0; k < kept.length; k++) stars.push(kept[k]);

    var area = W * H;
    var count = Math.min(STAR_CAP, Math.max(2200, Math.round(area / 300)));
    var now = performance.now();

    for (var i = 0; i < count; i++) {
      var s = createStar();
      var d = rand(0, 1);
      s.born = now + Math.pow(d, 0.7) * 1150 + rand(0, 240);
      stars.push(s);
    }
  }

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    CX = W / 2;
    CY = H / 2;
    focalL = Math.max(1, Math.min(W, H) * 0.56);
    focalV = focalL;

    seed();
  }

  function syncCam() {
    cam.cy = Math.cos(cam.yaw);
    cam.sy = Math.sin(cam.yaw);
    cam.cp = Math.cos(cam.pitch);
    cam.sp = Math.sin(cam.pitch);
  }

  function toScreen(x, y, z) {
    var x1 = x * cam.cy + z * cam.sy;
    var z1 = -x * cam.sy + z * cam.cy;
    var y2 = y * cam.cp - z1 * cam.sp;
    var z2 = y * cam.sp + z1 * cam.cp;

    if (z2 <= 0.045) return null;

    var lon = Math.atan2(x1, z2);
    var lat = Math.asin(clamp(y2, -1, 1));

    if (Math.abs(lat) > 1.5) return null;

    return {
      x: CX + lon * focalL,
      y: CY - lat * focalV,
      lon: lon,
      lat: lat
    };
  }

  function fromScreen(sx, sy) {
    var lon = (sx - CX) / focalL;
    var lat = (CY - sy) / focalV;
    var cl = Math.cos(lat);

    var wx = Math.sin(lon) * cl;
    var wy = Math.sin(lat);
    var wz = Math.cos(lon) * cl;

    var y1 = wy * cam.cp + wz * cam.sp;
    var z1 = -wy * cam.sp + wz * cam.cp;

    return {
      x: wx * cam.cy - z1 * cam.sy,
      y: y1,
      z: wx * cam.sy + z1 * cam.cy
    };
  }

  function drawNebula() {
    var r = Math.max(W, H);
    var g1 = ctx.createRadialGradient(W * 0.24, H * 0.20, 0, W * 0.24, H * 0.20, r * 0.46);
    g1.addColorStop(0, 'rgba(40, 88, 152, 0.13)');
    g1.addColorStop(0.5, 'rgba(26, 56, 104, 0.055)');
    g1.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    var g2 = ctx.createRadialGradient(W * 0.82, H * 0.76, 0, W * 0.82, H * 0.76, r * 0.42);
    g2.addColorStop(0, 'rgba(84, 44, 128, 0.11)');
    g2.addColorStop(0.55, 'rgba(44, 28, 82, 0.045)');
    g2.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    // 一条很淡的银河带
    ctx.save();
    ctx.translate(W * 0.5, H * 0.46);
    ctx.rotate(-0.62);
    var band = ctx.createLinearGradient(0, -H * 0.22, 0, H * 0.22);
    band.addColorStop(0, 'rgba(46, 86, 146, 0)');
    band.addColorStop(0.5, 'rgba(56, 108, 178, 0.035)');
    band.addColorStop(1, 'rgba(46, 86, 146, 0)');
    ctx.fillStyle = band;
    ctx.fillRect(-W, -H * 0.22, W * 2, H * 0.44);
    ctx.restore();
  }

  function drawStars(now) {
    var bloom = awake ? 1 + 0.30 * Math.exp(-(now - awakeAt) / 750) : 1;
    var hoverable = awake && mouse.active && !drag.on;
    var hoverOn = hoverable;
    var mx = mouse.x;
    var my = mouse.y;

    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var age = now - s.born;
      if (age < 0) continue;

      var p = toScreen(s.x, s.y, s.z);
      if (!p) continue;
      if (p.x < -30 || p.x > W + 30 || p.y < -30 || p.y > H + 30) continue;

      var vis = clamp(age / 900, 0, 1);
      vis = vis * vis * (3 - 2 * vis);

      var twinkle = 0.74 + 0.26 * Math.sin(now * s.speed + s.phase);
      var a = clamp(s.a * twinkle * vis * bloom, 0, 1);
      var rr = s.r;
      var hov = 0;

      if (hoverOn) {
        var dx = p.x - mx;
        var dy = p.y - my;
        var radius = 26 + s.r * 5;
        var d2 = dx * dx + dy * dy;

        if (d2 < radius * radius) {
          var f = 1 - Math.sqrt(d2) / radius;
          hov = f * f;
          a = clamp(a + hov * 0.95, 0, 1);
          rr = s.r * (1 + hov * 1.05);
        }
      }

      if (s.fixed) {
        s.grow = clamp((now - s.born) / 700, 0, 1);
        rr *= easeOut(s.grow);
        a = clamp(a * clamp(s.grow * 1.6, 0, 1), 0, 1);
      }

      if (a < 0.015 || rr < 0.05) continue;

      var tone = s.warm ? '255, 226, 190' : '200, 228, 255';

      if (s.fixed || hov > 0.01 || s.r > 1.55) {
        var gr = s.fixed ? 20 + s.grow * 12 : 9 + hov * 26 + (s.r > 1.55 ? 4 : 0);
        var glowA = s.fixed ? 0.44 : 0.30;
        var glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, gr);
        glow.addColorStop(0, 'rgba(' + tone + ', ' + (a * glowA).toFixed(3) + ')');
        glow.addColorStop(0.45, 'rgba(' + tone + ', ' + (a * glowA * 0.34).toFixed(3) + ')');
        glow.addColorStop(1, 'rgba(' + tone + ', 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, gr, 0, TAU);
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(' + tone + ', ' + a.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.28, rr), 0, TAU);
      ctx.fill();

      if ((s.fixed || s.r > 2.05) && a > 0.35) {
        var len = Math.max(2.5, rr * (s.fixed ? 7.5 : 5.2));
        ctx.strokeStyle = 'rgba(220, 245, 255, ' + (a * (s.fixed ? 0.5 : 0.3)).toFixed(3) + ')';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(p.x - len, p.y);
        ctx.lineTo(p.x + len, p.y);
        ctx.moveTo(p.x, p.y - len);
        ctx.lineTo(p.x, p.y + len);
        ctx.stroke();
      }
    }
  }

  /* ---------- 一束光 → 一颗星 ---------- */

  function qPoint(b, p) {
    var mx = (b.x0 + b.x1) / 2 + (b.y0 - b.y1) * 0.16;
    var my = (b.y0 + b.y1) / 2 + (b.x1 - b.x0) * 0.10;
    var u = 1 - p;
    return {
      x: u * u * b.x0 + 2 * u * p * mx + p * p * b.x1,
      y: u * u * b.y0 + 2 * u * p * my + p * p * b.y1
    };
  }

  function land(b, now) {
    var dir = fromScreen(b.x1, b.y1);

    flashes.push({ x: b.x1, y: b.y1, t: 0, dur: 820, max: 34 });
    stars.push(createStar({
      x: dir.x,
      y: dir.y,
      z: dir.z,
      r: 3.0,
      a: 1,
      hero: true,
      fixed: true,
      born: now,
      warm: false
    }));
  }

  function updateBeams(dt, now) {
    for (var i = beams.length - 1; i >= 0; i--) {
      var b = beams[i];
      b.t += dt;
      if (b.t >= b.dur) {
        land(b, now);
        beams.splice(i, 1);
      }
    }
    for (var j = flashes.length - 1; j >= 0; j--) {
      flashes[j].t += dt;
      if (flashes[j].t > flashes[j].dur) flashes.splice(j, 1);
    }
  }

  function drawBeams() {
    if (!beams.length) return;

    for (var i = 0; i < beams.length; i++) {
      var b = beams[i];
      var p = smooth(clamp(b.t / b.dur, 0, 1));
      var head = qPoint(b, p);
      var tail = qPoint(b, Math.max(0, p - 0.36));
      var fade = 1 - Math.pow(p, 4) * 0.45;

      var g = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
      g.addColorStop(0, 'rgba(120, 210, 255, 0)');
      g.addColorStop(0.55, 'rgba(170, 235, 255, ' + (0.32 * fade).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(230, 250, 255, ' + (0.92 * fade).toFixed(3) + ')');
      ctx.strokeStyle = g;
      ctx.lineWidth = 2.2 * (1 - p * 0.35);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(head.x, head.y);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(240, 252, 255, ' + (0.72 * fade).toFixed(3) + ')';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(head.x, head.y);
      ctx.stroke();

      var hg = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 30);
      hg.addColorStop(0, 'rgba(236, 252, 255, ' + (0.95 * fade).toFixed(3) + ')');
      hg.addColorStop(0.35, 'rgba(143, 230, 255, ' + (0.36 * fade).toFixed(3) + ')');
      hg.addColorStop(1, 'rgba(80, 170, 255, 0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(head.x, head.y, 30, 0, TAU);
      ctx.fill();
    }
  }

  function drawFlashes() {
    for (var i = 0; i < flashes.length; i++) {
      var f = flashes[i];
      var p = clamp(f.t / f.dur, 0, 1);
      var r = easeOut(p) * f.max;
      ctx.strokeStyle = 'rgba(195, 240, 255, ' + (0.55 * (1 - p)).toFixed(3) + ')';
      ctx.lineWidth = Math.max(0.4, 1.8 * (1 - p));
      ctx.beginPath();
      ctx.arc(f.x, f.y, r, 0, TAU);
      ctx.stroke();
    }
  }

  /* ---------- 主循环 ---------- */

  function updateCam() {
    if (!drag.on) {
      cam.yaw += cam.vy;
      cam.pitch += cam.vp;
      cam.vy *= 0.945;
      cam.vp *= 0.945;

      if (Math.abs(cam.vy) < 0.00002) cam.vy = 0;
      if (Math.abs(cam.vp) < 0.00002) cam.vp = 0;
    }

    cam.pitch = clamp(cam.pitch, -1.12, 1.12);

    if (cam.yaw > Math.PI) cam.yaw -= TAU;
    if (cam.yaw < -Math.PI) cam.yaw += TAU;

    syncCam();
  }

  function frame(now) {
    var dt = Math.min(34, now - last);
    last = now;

    updateCam();
    updateBeams(dt, now);

    ctx.clearRect(0, 0, W, H);
    drawNebula();

    ctx.globalCompositeOperation = 'lighter';
    drawStars(now);
    drawBeams();
    drawFlashes();
    ctx.globalCompositeOperation = 'source-over';

    requestAnimationFrame(frame);
  }

  /* ---------- 交互 ---------- */

  function showHint(text) {
    if (!hint) return;
    hint.textContent = text;
    hint.style.color = 'rgba(143, 230, 255, 0.5)';
    clearTimeout(hintTimer);
    hintTimer = setTimeout(function () {
      hint.textContent = hintText;
      hint.style.color = '';
    }, 2600);
  }

  function send() {
    if (!awake || sending) return;
    var text = message.value.trim();

    if (!text) {
      composerLine.classList.remove('shake');
      void composerLine.offsetWidth;
      composerLine.classList.add('shake');
      message.focus();
      return;
    }

    sending = true;

    var rect = message.getBoundingClientRect();
    beams.push({
      x0: rect.left + rect.width / 2,
      y0: rect.top - 2,
      x1: W * 0.5 + rand(-W * 0.26, W * 0.26),
      y1: H * 0.10 + rand(0, H * 0.30),
      t: 0,
      dur: rand(950, 1250)
    });

    message.value = '';
    showHint('SIGNAL RELEASED · NOTHING IS SAVED');

    setTimeout(function () {
      sending = false;
      try { message.focus({ preventScroll: true }); } catch (e) { message.focus(); }
    }, 900);
  }

  function openField() {
    if (awake) return;
    awake = true;
    awakeAt = performance.now();
    intro.classList.add('leaving');
    document.body.classList.add('awake');

    setTimeout(function () {
      intro.style.display = 'none';
    }, 1000);

    setTimeout(function () {
      try { message.focus({ preventScroll: true }); } catch (e) { message.focus(); }
    }, 750);
  }

  /* ---------- 拖拽旋转视角 ---------- */

  function isUi(target) {
    return !!(target.closest && target.closest('input, button, a, .popup, .intro'));
  }

  window.addEventListener('pointerdown', function (e) {
    if (!awake || isUi(e.target)) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    drag.on = true;
    drag.id = e.pointerId;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.moved = 0;
    cam.vy = 0;
    cam.vp = 0;
    document.body.classList.add('dragging');

    if (canvas.setPointerCapture) {
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    }
  }, { passive: true });

  window.addEventListener('pointermove', function (e) {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;

    if (!drag.on || e.pointerId !== drag.id) return;

    var dx = e.clientX - drag.x;
    var dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);

    var ky = dx / focalL;
    var kp = dy / focalV;

    cam.yaw += ky;
    cam.pitch = clamp(cam.pitch + kp, -1.12, 1.12);
    cam.vy = ky * 0.32;
    cam.vp = kp * 0.32;

    if (Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1) mouse.active = false;
  }, { passive: true });

  function endDrag(e) {
    if (!drag.on) return;
    if (e && e.pointerId != null && e.pointerId !== drag.id) return;

    drag.on = false;
    drag.id = null;
    document.body.classList.remove('dragging');

    if (drag.moved > 3) {
      mouse.active = false;
    }
  }

  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  document.addEventListener('mouseleave', function () {
    mouse.active = false;
    if (!drag.on) return;
    drag.on = false;
    drag.id = null;
    document.body.classList.remove('dragging');
  });

  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 160);
  });

  enter.addEventListener('click', openField);
  sendBtn.addEventListener('click', send);
  message.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      send();
    }
  });

  syncCam();
  resize();
  requestAnimationFrame(frame);
})();
