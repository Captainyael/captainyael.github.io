/* HUD orb background (Chong, 2026-12-16: "dapat ganito, yung parang kay Jarvis").
   Our own code: plain Canvas 2D, no library, no outside requests.
   Parts: a glowing core inside a glass sphere, 3 tilted rings with glowing nodes,
   a plexus shell (dots + proximity lines), 2 HUD arc rings and faint star dust.
   The canvas fills the .hero section; the orb is centered on .hero-orb (open space, no cards over it).
   Laptop: small pointer parallax. It pauses when the hero scrolls off-screen.
   Pauses while the tab is hidden. Reduced motion: one still frame.
   If canvas fails, the CSS glow in style.css (shown until .hud-on is set) stays. */
(() => {
  const cv = document.querySelector('.hud');
  if (!cv || !cv.getContext) return;
  const cx = cv.getContext('2d');
  if (!cx) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pointer = matchMedia('(hover: hover) and (min-width: 900px)');
  const TAU = Math.PI * 2;
  let W = 0, H = 0, R = 0, ox = 0, oy = 0, small = false;
  let shell = [], pairs = [], dust = [];
  let t = 2, last = 0, raf = 0, onScreen = true, skip = false;
  let tx = 0, ty = 0, mx = 0, my = 0;
  // Drag to rotate (Chong: "pag dinrag ko, umiikot siya"): user yaw/pitch, plus spin velocity for inertia
  let uy = 0, up = 0, vy = 0, vp = 0, dragging = false, lx = 0, ly = 0;

  // Pre-rendered glow sprites (cheaper than shadowBlur)
  const sprite = (r, stops) => {
    const c = document.createElement('canvas'); c.width = c.height = r * 2;
    const g = c.getContext('2d'), gr = g.createRadialGradient(r, r, 0, r, r, r);
    stops.forEach(([o, col]) => gr.addColorStop(o, col));
    g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2); return c;
  };
  const nodeC = sprite(32, [[0, 'rgba(236,254,255,1)'], [.22, 'rgba(34,211,238,.75)'], [1, 'rgba(34,211,238,0)']]);
  const nodeV = sprite(32, [[0, 'rgba(245,243,255,1)'], [.22, 'rgba(167,139,250,.75)'], [1, 'rgba(167,139,250,0)']]);
  const core = sprite(128, [[0, 'rgba(240,253,255,.95)'], [.08, 'rgba(165,243,252,.85)'], [.25, 'rgba(34,211,238,.42)'], [.5, 'rgba(14,116,144,.14)'], [1, 'rgba(14,116,144,0)']]);

  // Rings: radius (x R), tilt, precession speed, spin speed of the nodes, color
  const rings = [
    { r: 0.92, a: 1.25, b: 0.35, p: 0.24, s: 0.55, n: 4, v: false },
    { r: 1.04, a: 0.38, b: -0.95, p: -0.16, s: -0.4, n: 3, v: true },
    { r: 0.84, a: 1.95, b: 1.2, p: 0.34, s: 0.75, n: 3, v: false },
  ];

  function build() {
    small = innerWidth < 900;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Center the orb on .hero-orb (offsets ignore the load-in transform); the HUD arcs fit inside it
    const box = cv.parentElement.querySelector('.hero-orb') || cv;
    const bw = box.offsetWidth || W, bh = box.offsetHeight || H;
    ox = (box === cv ? 0 : box.offsetLeft) + bw / 2; oy = (box === cv ? 0 : box.offsetTop) + bh / 2;
    R = Math.min(bw, bh) / 2 / (small ? 1.6 : 1.42);   // phone: leave room for the HUD labels
    // Plexus shell: Fibonacci sphere with a little jitter; lines between near neighbours
    const N = small ? 90 : 170, gold = Math.PI * (3 - Math.sqrt(5));
    shell = [];
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, rr = Math.sqrt(1 - y * y), th = gold * i;
      const j = 0.97 + ((i * 7919) % 13) / 200;
      shell.push([Math.cos(th) * rr * j, y * j, Math.sin(th) * rr * j]);
    }
    const lim = 2.15 * Math.sqrt(4 / N); pairs = [];
    for (let i = 0; i < N; i++) for (let k = i + 1; k < N; k++) {
      const a = shell[i], b = shell[k], d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      if (d < lim) pairs.push(i, k);
    }
    dust = [];
    const D = small ? 50 : 120;
    for (let i = 0; i < D; i++) dust.push([Math.random() * W, Math.random() * H, 0.5 + Math.random() * 0.9, Math.random() * TAU]);
  }

  // Rotate a point: yaw (around y), then pitch (around x)
  const rot = (p, cy, sy, cp, sp) => {
    const x = p[0] * cy + p[2] * sy, z0 = -p[0] * sy + p[2] * cy;
    return [x, p[1] * cp - z0 * sp, p[1] * sp + z0 * cp];
  };
  const F = 5;   // mild perspective: nothing reaches past ~1.4 R, so the footer stays clear
  const proj = (p, cxo, cyo) => { const s = F / (F - p[2]); return [cxo + p[0] * R * s, cyo + p[1] * R * s, p[2]]; };
  const bucket = (z) => Math.min(3, Math.max(0, Math.floor((z + 1) * 2)));
  const LA = [0.1, 0.2, 0.36, 0.58];

  function draw() {
    cx.clearRect(0, 0, W, H);
    cx.globalCompositeOperation = 'lighter';
    // Star dust
    cx.fillStyle = '#bae6fd';
    for (const d of dust) { cx.globalAlpha = 0.08 + 0.14 *(0.5 + 0.5 * Math.sin(t * 0.9 + d[3])); cx.fillRect(d[0], d[1], d[2], d[2]); }
    cx.globalAlpha = 1;
    mx += (tx - mx) * 0.05; my += (ty - my) * 0.05;
    const X = ox - mx * 26, Y = oy - my * 18;
    const yaw = t * 0.12 + uy + mx * 0.5, pitch = -0.32 + up + my * 0.3;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);

    // Breathing (Chong, 2026-12-16: "parang puso na humihinga slowly, parang nag-expand").
    // One slow breath every 5 s: the whole orb swells about 8% and glows brighter, then settles back.
    const br = 0.5 - 0.5 * Math.cos(t * TAU / 5), breath = br * br * (3 - 2 * br);
    const sc = 1 + (small ? 0.04 : 0.08) * breath;   // phone: less swell, so the rings stay clear of the HUD labels
    cx.save(); cx.translate(X, Y); cx.scale(sc, sc); cx.translate(-X, -Y);
    cx.globalAlpha = 0.55 + 0.45 * breath;
    const swell = cx.createRadialGradient(X, Y, R * 0.2, X, Y, R * 1.45);
    swell.addColorStop(0, 'rgba(34,211,238,.16)'); swell.addColorStop(0.6, 'rgba(34,211,238,.05)'); swell.addColorStop(1, 'rgba(34,211,238,0)');
    cx.fillStyle = swell; cx.beginPath(); cx.arc(X, Y, R * 1.45, 0, TAU); cx.fill();
    cx.globalAlpha = 1;

    // Faint outer halo on the dark background
    const halo = cx.createRadialGradient(X, Y, R * 0.4, X, Y, R * 1.7);
    halo.addColorStop(0, 'rgba(34,211,238,.13)'); halo.addColorStop(0.55, 'rgba(56,130,246,.05)'); halo.addColorStop(1, 'rgba(56,130,246,0)');
    cx.fillStyle = halo; cx.beginPath(); cx.arc(X, Y, R * 1.7, 0, TAU); cx.fill();

    // HUD arcs (flat, around the orb)
    cx.lineWidth = 1;
    cx.strokeStyle = 'rgba(125,211,252,.16)';
    cx.beginPath(); cx.arc(X, Y, R * 1.36, 0, TAU); cx.stroke();
    cx.strokeStyle = 'rgba(125,211,252,.5)'; cx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) { const a = t * 0.16 + i * TAU / 3; cx.beginPath(); cx.arc(X, Y, R * 1.22, a, a + 0.75); cx.stroke(); }
    cx.strokeStyle = 'rgba(167,139,250,.45)'; cx.lineWidth = 2;
    for (let i = 0; i < 2; i++) { const a = -t * 0.1 + i * Math.PI; cx.beginPath(); cx.arc(X, Y, R * 1.36, a, a + 0.32); cx.stroke(); }
    // tick marks on the inner HUD ring
    cx.strokeStyle = 'rgba(125,211,252,.22)'; cx.lineWidth = 1; cx.beginPath();
    for (let i = 0; i < 48; i++) { const a = i * TAU / 48 - t * 0.05, r1 = R * 1.27, r2 = R * (i % 4 ? 1.29 : 1.31); cx.moveTo(X + Math.cos(a) * r1, Y + Math.sin(a) * r1); cx.lineTo(X + Math.cos(a) * r2, Y + Math.sin(a) * r2); }
    cx.stroke();

    // Plexus shell
    const P = shell.map((p) => proj(rot(p, cy, sy, cp, sp), X, Y));
    cx.lineWidth = 0.8;
    for (let b = 0; b < 4; b++) {
      cx.strokeStyle = `rgba(103,232,249,${LA[b]})`; cx.beginPath();
      for (let i = 0; i < pairs.length; i += 2) {
        const a = P[pairs[i]], c = P[pairs[i + 1]];
        if (bucket((a[2] + c[2]) / 2) !== b) continue;
        cx.moveTo(a[0], a[1]); cx.lineTo(c[0], c[1]);
      }
      cx.stroke();
    }
    for (let b = 0; b < 4; b++) {
      cx.fillStyle = `rgba(165,243,252,${LA[b] * 1.9})`;
      for (const p of P) if (bucket(p[2]) === b) { const s = 1 + b * 0.35; cx.fillRect(p[0] - s / 2, p[1] - s / 2, s, s); }
    }

    // Glass sphere: soft fill, faint rim and a bright rim highlight on the upper left (holographic glass)
    const G = R * 0.64;
    const gr = cx.createRadialGradient(X - G * 0.25, Y - G * 0.3, G * 0.05, X, Y, G);
    gr.addColorStop(0, 'rgba(56,189,248,.2)'); gr.addColorStop(0.75, 'rgba(14,116,144,.1)'); gr.addColorStop(1, 'rgba(34,211,238,.16)');
    cx.fillStyle = gr; cx.beginPath(); cx.arc(X, Y, G, 0, TAU); cx.fill();
    cx.strokeStyle = 'rgba(125,211,252,.32)'; cx.lineWidth = 1.2; cx.beginPath(); cx.arc(X, Y, G, 0, TAU); cx.stroke();
    cx.strokeStyle = 'rgba(165,243,252,.16)'; cx.lineWidth = 7; cx.beginPath(); cx.arc(X, Y, G - 2, 3.55, 4.95); cx.stroke();
    cx.strokeStyle = 'rgba(240,253,255,.7)'; cx.lineWidth = 1.8; cx.beginPath(); cx.arc(X, Y, G - 2, 3.7, 4.8); cx.stroke();
    cx.strokeStyle = 'rgba(165,243,252,.35)'; cx.lineWidth = 1.2; cx.beginPath(); cx.arc(X, Y, G - 2, 0.45, 1.1); cx.stroke();

    // Energy filaments inside the sphere, then the pulsing white-cyan core with a bloom
    cx.strokeStyle = 'rgba(165,243,252,.26)'; cx.lineWidth = 1; cx.beginPath();
    for (let k = 0; k < 9; k++) {
      const a = k * TAU / 9 + t * (k % 2 ? 0.35 : -0.28), L = G * (0.55 + 0.3 * Math.sin(t * 1.3 + k * 1.7)), bend = 0.7 * Math.sin(t * 0.9 + k);
      cx.moveTo(X, Y);
      cx.quadraticCurveTo(X + Math.cos(a + bend) * L * 0.55, Y + Math.sin(a + bend) * L * 0.55, X + Math.cos(a) * L, Y + Math.sin(a) * L);
    }
    cx.stroke();
    const pulse = 0.94 + 0.16 * breath, cs = R * (small ? 1.4 : 1.7) * pulse, hs = R * 0.5 * pulse;
    cx.drawImage(core, X - cs / 2, Y - cs / 2, cs, cs);
    cx.drawImage(core, X - hs / 2, Y - hs / 2, hs, hs);

    // Rings with nodes
    for (const g of rings) {
      const ca = Math.cos(g.a), sa = Math.sin(g.a), b2 = g.b + t * g.p, cb = Math.cos(b2), sb = Math.sin(b2);
      const ringPt = (ang) => {
        let x = Math.cos(ang) * g.r, y = 0, z = Math.sin(ang) * g.r;
        const y1 = y * ca - z * sa, z1 = y * sa + z * ca; y = y1; z = z1;      // tilt around x
        const x2 = x * cb - y * sb, y2 = x * sb + y * cb; x = x2; y = y2;      // precess around z
        return proj(rot([x, y, z], cy, sy, cp, sp), X, Y);
      };
      const seg = 72, pts = [];
      for (let i = 0; i <= seg; i++) pts.push(ringPt(i * TAU / seg));
      // Bold glassy band: a wide soft glow, a solid body, and a bright edge on the front half
      const col = g.v ? '196,181,253' : '125,211,252', k = small ? 0.75 : 1;
      for (let b = 0; b < 4; b++) {
        const path = () => { cx.beginPath(); for (let i = 0; i < seg; i++) { const a = pts[i], c = pts[i + 1]; if (bucket((a[2] + c[2]) / 2) !== b) continue; cx.moveTo(a[0], a[1]); cx.lineTo(c[0], c[1]); } };
        path();
        cx.strokeStyle = `rgba(${col},${LA[b] * 0.3})`; cx.lineWidth = (6 + b * 2) * k; cx.stroke();
        cx.strokeStyle = `rgba(${col},${Math.min(1, LA[b] * 1.6)})`; cx.lineWidth = (1.2 + b * 0.7) * k; cx.stroke();
        if (b >= 2) { cx.strokeStyle = `rgba(240,253,255,${b === 3 ? 0.55 : 0.25})`; cx.lineWidth = 0.9; cx.stroke(); }
      }
      for (let i = 0; i < g.n; i++) {
        const p = ringPt(t * g.s + i * TAU / g.n), s = (small ? 11 : 16) * (0.7 + 0.45 * (p[2] + 1) / 2);
        cx.globalAlpha = 0.45 + 0.55 * (p[2] + 1) / 2;
        cx.drawImage(g.v ? nodeV : nodeC, p[0] - s, p[1] - s, s * 2, s * 2);
      }
      cx.globalAlpha = 1;
    }
    cx.restore();
    cx.globalCompositeOperation = 'source-over';
  }

  const state = (s) => { cv.dataset.state = s; };
  function frame(now) {
    raf = 0;
    if (document.hidden || !onScreen) { state('paused'); return; }
    const dt = last ? Math.min(now - last, 50) : 16; last = now;
    t += dt / 1000;
    if (!dragging) {                    // inertia: the spin coasts, then fades into the normal auto-rotation
      const n = dt / 16.7;
      uy += vy * n; up = Math.max(-1.1, Math.min(1.1, up + vp * n));
      const f = Math.pow(0.94, n); vy *= f; vp *= f;
      up *= Math.pow(0.99, n);           // tilt drifts gently back to level
    }
    cv.dataset.drag = uy.toFixed(2);
    skip = small && !skip;              // ~30 fps on phones
    if (!skip) draw();
    state('running');
    raf = requestAnimationFrame(frame);
  }
  const play = () => { if (calm || raf || document.hidden || !onScreen) return; last = 0; raf = requestAnimationFrame(frame); };
  const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; state(calm ? 'still' : 'paused'); };

  // Drag on the orb area. touch-action: pan-y (CSS) keeps vertical swipes scrolling the page on phones.
  const area = cv.parentElement.querySelector('.hero-orb');
  if (area) {
    const K = 0.009, cap = (v) => Math.max(-0.09, Math.min(0.09, v));
    area.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      dragging = true; lx = e.clientX; ly = e.clientY; vy = vp = 0;
      try { area.setPointerCapture(e.pointerId); } catch (_) {}
      area.classList.add('grabbing'); cv.parentElement.classList.add('dragged');
    });
    area.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
      uy += dx * K; up = Math.max(-1.1, Math.min(1.1, up - dy * K));
      vy = cap(dx * K); vp = cap(-dy * K);
      cv.dataset.drag = uy.toFixed(2);
      if (!raf) draw();                 // reduced motion (or paused): redraw by hand
    });
    const end = () => { if (!dragging) return; dragging = false; area.classList.remove('grabbing'); if (calm) vy = vp = 0; };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => area.addEventListener(n, end));
  }

  build(); draw();
  document.documentElement.classList.add('hud-on');
  state(calm ? 'still' : 'paused');
  if (calm) { const again = () => { build(); draw(); }; 'ResizeObserver' in window ? new ResizeObserver(again).observe(cv.parentElement) : addEventListener('resize', again); return; }

  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : play()));
  if ('IntersectionObserver' in window) new IntersectionObserver((e) => { onScreen = e[0].isIntersecting; onScreen ? play() : stop(); }).observe(cv);
  let rs = 0;
  const rebuild = () => { clearTimeout(rs); rs = setTimeout(() => { build(); draw(); }, 150); };
  if ('ResizeObserver' in window) new ResizeObserver(rebuild).observe(cv.parentElement); else addEventListener('resize', rebuild);
  document.addEventListener('pointermove', (e) => {
    if (!pointer.matches) return;
    tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5;
  }, { passive: true });
  // Start after the page has loaded, so first paint is not delayed
  const go = () => setTimeout(play, 200);
  document.readyState === 'complete' ? go() : addEventListener('load', go, { once: true });
})();
