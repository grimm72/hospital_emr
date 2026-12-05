// Animated hospital background: drifting medical crosses + a looping ECG heartbeat line.
(function () {
  const canvas = document.getElementById('bg');
  const ctx = canvas.getContext('2d');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w, h, dpr, particles = [], ecgOffset = 0;

  function resize() {
    dpr = window.devicePixelRatio || 1;
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(40, Math.round((w * h) / 30000));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      size: 6 + Math.random() * 10, speed: 0.15 + Math.random() * 0.35,
      drift: (Math.random() - 0.5) * 0.2, alpha: 0.08 + Math.random() * 0.15,
      rot: Math.random() * Math.PI
    }));
  }

  function themeRgb() {
    return document.documentElement.dataset.theme === 'dark' ? '96,165,250' : '13,110,253';
  }

  function drawCross(x, y, s, rot, rgb, a) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot);
    ctx.fillStyle = `rgba(${rgb},${a})`;
    const t = s / 3;
    ctx.fillRect(-s / 2, -t / 2, s, t);
    ctx.fillRect(-t / 2, -s / 2, t, s);
    ctx.restore();
  }

  // One repeating heartbeat cycle (0..1 phase) -> vertical offset in [-1, 1]
  function ecgShape(x) {
    const p = (x % 200) / 200;
    if (p < 0.40) return 0;
    if (p < 0.45) return -0.2;
    if (p < 0.50) return 0.1;
    if (p < 0.53) return -1;      // R peak
    if (p < 0.58) return 0.4;     // S dip
    return 0;
  }

  function frame() {
    ctx.clearRect(0, 0, w, h);
    const rgb = themeRgb();

    const glow = ctx.createRadialGradient(w * 0.2, h * 0.1, 0, w * 0.2, h * 0.1, Math.max(w, h) * 0.6);
    glow.addColorStop(0, `rgba(${rgb},0.10)`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    for (const p of particles) {
      p.y -= p.speed; p.x += p.drift; p.rot += 0.004;
      if (p.y < -20) { p.y = h + 20; p.x = Math.random() * w; }
      drawCross(p.x, p.y, p.size, p.rot, rgb, p.alpha);
    }

    ecgOffset += 0.8;
    const base = h * 0.88, amp = h * 0.06;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 3) {
      const y = base + ecgShape(x + ecgOffset) * amp;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(${rgb},0.18)`;
    ctx.lineWidth = 2;
    ctx.stroke();

    if (!reduceMotion) requestAnimationFrame(frame);
  }

  window.addEventListener('resize', resize);
  // Exposed so the theme toggle can repaint a static frame when motion is reduced
  window.redrawBg = () => { if (reduceMotion) frame(); };
  resize();
  frame();
})();
