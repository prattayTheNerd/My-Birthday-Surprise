(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const all = q => document.querySelectorAll(q);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const music = $('music');
  const rand = (a, b) => a + Math.random() * (b - a);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const show = id => all('.scene').forEach(s => s.classList.toggle('active', s.id === id));

  /* ================= sound effects (made live with Web Audio) ================= */
  let ac, noiseBuf;
  function initAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      ac = new AC(); ac.resume();
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    music.volume = 0.4;
    music.play().catch(() => {});
  }
  function env(vol, at, dur) {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + Math.min(0.03, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    g.connect(ac.destination);
    return g;
  }
  function tone(f, delay, dur, vol, type = 'sine', to) {
    if (!ac) return;
    const at = ac.currentTime + delay, o = ac.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f, at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur);
    o.connect(env(vol, at, dur)); o.start(at); o.stop(at + dur);
  }
  function noise(delay, dur, vol, from, to, type = 'lowpass') {
    if (!ac) return;
    const at = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter();
    s.buffer = noiseBuf; s.loop = true; f.type = type;
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(to, at + dur);
    s.connect(f); f.connect(env(vol, at, dur)); s.start(at); s.stop(at + dur);
  }
  const fx = {
    tap: () => [659, 988, 1319].forEach((f, i) => tone(f, i * 0.09, 1.4, 0.12)),
    reveal() {                                   // soft ticks and rising chimes, line by line
      const notes = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
      for (let i = 0; i < 45; i++) {
        noise(i * 0.1, 0.035, 0.05, 3000, 5000, 'bandpass');
        if (i % 5 === 0) tone(notes[i / 5], i * 0.1, 1, 0.07);
      }
    },
    blink: () => noise(0, 0.12, 0.035, 900, 300),
    zoom() { noise(0, 2.3, 0.3, 150, 6000, 'bandpass'); tone(90, 0, 2.3, 0.15, 'sine', 700); },
    launch: () => tone(rand(350, 500), 0, 0.7, 0.025, 'sine', rand(1100, 1500)),
    boom(v) {
      noise(0, 1.1, 0.35 * v, 900, 80);
      for (let i = 0; i < 14; i++) noise(rand(0.15, 0.9), 0.03, 0.08 * v, 4000, 7000, 'highpass');
    },
    write: () => { for (let i = 0; i < 16; i++) tone(rand(1200, 2600), i * 0.13, 0.5, 0.025); },
    bloom: () => [392, 494, 587, 784, 988, 1175].forEach((f, i) => tone(f, i * 0.16, 2, 0.08, 'triangle')),
    words: n => { for (let i = 0; i < n; i++) tone([784, 880, 988, 1175][i % 4], i * 0.28, 0.9, 0.05); },
    heartbeat: () => [0, 0.28, 1.2, 1.48, 2.4, 2.68].forEach(t => tone(75, t, 0.25, 0.5, 'sine', 45)),
    finale: () => [262, 330, 392, 523, 659, 784].forEach((f, i) => tone(f, i * 0.2, 5, 0.09, 'triangle'))
  };

  /* ================= text and petals ================= */
  all('.line').forEach(p => {                    // wrap each word so words rise one by one
    let n = 0;
    p.innerHTML = p.innerHTML.split(/<br>/).map(row => row.split(' ')
      .map(w => `<span style="transition-delay:${n++ * 0.28}s">${w}</span>`).join(' ')).join('<br>');
  });
  function say(el) { el.classList.add('show'); fx.words(el.querySelectorAll('span').length); }
  let petalTimer;
  function petals(every) {
    clearInterval(petalTimer);
    petalTimer = setInterval(() => {
      if (document.hidden) return;
      const p = document.createElement('i');
      p.style.cssText = `left:${rand(-5, 98)}%;animation-duration:${rand(7, 12)}s;scale:${rand(0.5, 1.1)}`;
      $('petals').appendChild(p);
      p.onanimationend = () => p.remove();
    }, every);
  }

  /* ================= blinking ================= */
  let blinking = false;
  function lidFrame(i) {
    ['lidL', 'lidR'].forEach(id => $(id).style.backgroundPositionX = (i / 7 * 100) + '%');
  }
  // Real lids drop quickly, pause, then lift more slowly.
  function blink(close = 190, hold = 110, open = 340) {
    return new Promise(done => {
      fx.blink();
      let t0;
      const step = t => {
        t0 = t0 || t;
        const e = t - t0;
        let p = e < close ? (e / close) ** 2
          : e < close + hold ? 1 : 1 - (e - close - hold) / open;
        p = Math.max(0, Math.min(1, p));
        lidFrame(Math.round(p * 7));
        if (e < close + hold + open) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    });
  }
  async function blinkLoop() {
    blinking = true;
    for (let i = 0; blinking; i++) {
      await wait(i ? rand(1800, 3000) : 900);
      if (!blinking) break;
      await blink(i === 2 ? 420 : 190, i === 2 ? 450 : 110, i === 2 ? 650 : 340);  // one slow, loving blink
    }
  }

  /* ================= fireworks ================= */
  const canvas = $('sky'), ctx = canvas.getContext('2d');
  const COLORS = ['#ffd700', '#ff69b4', '#b44cff', '#4db8ff', '#ff4040', '#ff9a2e'];
  let W, H, rockets = [], sparks = [], last = 0, next = 0, mode = 'full';
  function resize() {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * d; canvas.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
  }
  function burst(x, y, color, heart) {
    const n = calm ? 35 : W < 600 ? 60 : 100, size = rand(0.7, 1.3);
    for (let i = 0; i < n; i++) {
      let a = rand(0, 6.283), v = Math.sqrt(Math.random()) * 6 * size, vx = Math.cos(a) * v, vy = Math.sin(a) * v;
      if (heart) {                               // heart-shaped explosion
        a = i / n * 6.283;
        vx = 16 * Math.sin(a) ** 3 * 0.3;
        vy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 0.3;
      }
      sparks.push({ x, y, vx, vy, life: 1, decay: rand(0.008, 0.016), color, g: heart ? 0.02 : 0.055 });
    }
    fx.boom(mode === 'full' ? 1 : 0.4);
  }
  function stroke(o, px, py, alpha, width) {
    ctx.globalAlpha = alpha; ctx.strokeStyle = o.color; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(o.x, o.y); ctx.stroke();
  }
  function frame(t) {
    const k = Math.min((t - last) / 16.7 || 1, 3); last = t;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    if (t > next && !document.hidden) {
      const y = H + 5;
      rockets.push({ x: rand(W * 0.1, W * 0.9), y, vx: rand(-0.6, 0.6),
        vy: -Math.sqrt(0.24 * (y - rand(H * 0.1, H * 0.5))), color: COLORS[rand(0, 6) | 0] });
      fx.launch();
      next = t + (mode === 'full' ? rand(450, 900) : rand(2200, 3500));
    }
    rockets = rockets.filter(r => {
      const px = r.x, py = r.y;
      r.vy += 0.12 * k; r.x += r.vx * k; r.y += r.vy * k;
      stroke(r, px, py, 1, 2.5);
      if (r.vy < -0.5) return true;
      burst(r.x, r.y, r.color); return false;
    });
    sparks = sparks.filter(s => {
      const px = s.x, py = s.y, drag = 0.97 ** k;
      s.vx *= drag; s.vy = s.vy * drag + s.g * k;
      s.x += s.vx * k; s.y += s.vy * k; s.life -= s.decay * k;
      if (s.life <= 0) return false;
      stroke(s, px, py, s.life * (mode === 'full' ? 1 : 0.6), 2.2);
      return true;
    });
    requestAnimationFrame(frame);
  }

  /* ================= the story ================= */
  async function introScene() {
    $('start').disabled = true;
    initAudio(); fx.tap(); petals(900);
    await wait(900);
    await portraitScene();
    await eyeZoomTransition();
    await fireworksScene();
    await birthdayMessageScene();
    await romanticMessageScene();
    await heartScene();
    finalLoveScene();
  }
  async function portraitScene() {
    show('portrait');
    const img = document.querySelector('#breath img');
    if (!img.complete) await new Promise(r => img.onload = img.onerror = r);
    await wait(1200);
    img.classList.add('reveal'); $('scan').classList.add('run'); fx.reveal();
    await wait(4700);
    $('breath').classList.add('alive');
    say($('caption'));
    blinkLoop();
    await wait(9000);
  }
  async function eyeZoomTransition() {
    blinking = false;
    await wait(900);                             // let any blink finish
    $('breath').classList.remove('alive');
    const art = $('art'), r = art.getBoundingClientRect();
    $('portrait').classList.add('zoom'); fx.zoom();
    if (!calm) art.style.transform = `translate(${innerWidth / 2 - r.left - r.width * 0.417}px, ${innerHeight / 2 - r.top - r.height * 0.27}px) scale(11)`;
    await wait(1700);
    $('black').classList.add('on');
    await wait(800);
  }
  async function fireworksScene() {
    show('party'); resize(); addEventListener('resize', resize);
    requestAnimationFrame(frame);
    $('black').classList.remove('on'); petals(450);
    await wait(5500);
  }
  async function birthdayMessageScene() {
    all('.lily').forEach(l => l.classList.add('show')); fx.bloom();
    await wait(1200);
    all('#s1 .write').forEach(w => w.classList.add('show'));
    fx.write(); setTimeout(fx.write, 1800);
    await wait(5500);
  }
  async function romanticMessageScene() {
    say($('deserve'));
    await wait(6500);
  }
  async function heartScene() {
    $('s1').classList.add('gone'); mode = 'soft';
    await wait(1500);
    $('heartline').classList.add('show'); fx.bloom();
    await wait(3000);
    fx.heartbeat(); say($('fav'));
    burst(W * 0.25, H * 0.25, '#ff69b4', true);
    setTimeout(() => burst(W * 0.75, H * 0.22, '#ff4d6d', true), 900);
    await wait(6000);
  }
  async function finalLoveScene() {
    $('s2').classList.add('gone');
    await wait(1500);
    document.querySelector('#s3 .write').classList.add('show');
    document.querySelector('.heart').classList.add('show');
    fx.finale(); fx.write(); petals(250);
    await wait(2800);
    say($('always')); fx.heartbeat();
  }
  $('start').addEventListener('click', introScene, { once: true });
})();
