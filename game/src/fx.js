// Presentation effects: floating damage numbers anchored to real card
// elements, turn banners, screen shake, and a canvas of lantern sparks for
// victory. Everything here is decoration; the engine has already decided.

let fxLayer = null;
let bannerEl = null;

export function initFx(layer, banner) {
  fxLayer = layer;
  bannerEl = banner;
}

function anchorOf(uid, side) {
  if (!fxLayer) return null;
  const stage = fxLayer.getBoundingClientRect();
  const selector = uid === null || uid === undefined
    ? `[data-hero="${side}"]`
    : `[data-uid="${uid}"]`;
  const el = document.querySelector(selector);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left - stage.left + r.width / 2, y: r.top - stage.top + r.height / 3 };
}

export function floatText(uid, side, text, cls = 'dmg') {
  if (!fxLayer) return;
  const pos = anchorOf(uid, side);
  if (!pos) return;
  const el = document.createElement('div');
  el.className = `float-num ${cls}`;
  el.textContent = text;
  el.style.left = `${pos.x}px`;
  el.style.top = `${pos.y}px`;
  fxLayer.appendChild(el);
  setTimeout(() => el.remove(), 1150);
}

export function showBanner(text, sub = '') {
  if (!bannerEl) return;
  bannerEl.innerHTML = '';
  const main = document.createElement('div');
  main.className = 'banner-main';
  main.textContent = text;
  bannerEl.appendChild(main);
  if (sub) {
    const small = document.createElement('div');
    small.className = 'banner-sub';
    small.textContent = sub;
    bannerEl.appendChild(small);
  }
  bannerEl.classList.remove('show');
  void bannerEl.offsetWidth; // restart the animation
  bannerEl.classList.add('show');
}

export function shake(el, strong = false) {
  if (!el) return;
  el.classList.remove('shake', 'shake-strong');
  void el.offsetWidth;
  el.classList.add(strong ? 'shake-strong' : 'shake');
  setTimeout(() => el.classList.remove('shake', 'shake-strong'), 500);
}

// Victory: rising lantern sparks + a few firework bursts on a full-stage
// canvas. Runs ~3.5s then fades; Play Again works immediately regardless.
export function victorySparks(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width = canvas.clientWidth;
  const H = canvas.height = canvas.clientHeight;
  const colors = ['#ffc94d', '#7c8cff', '#3fe0d4', '#7fe08a', '#ff9d7a'];
  const parts = [];
  for (let i = 0; i < 130; i++) {
    parts.push({
      x: Math.random() * W, y: H + Math.random() * 80,
      vx: (Math.random() - 0.5) * 0.7, vy: -(1 + Math.random() * 2.2),
      r: 1.5 + Math.random() * 3, c: colors[i % colors.length],
      life: 0, max: 200 + Math.random() * 160, burst: false,
    });
  }
  for (let b = 0; b < 5; b++) {
    const cx = W * (0.18 + b * 0.16);
    const cy = H * (0.22 + (b % 2) * 0.14);
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2;
      const sp = 1.6 + Math.random() * 2.4;
      parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        r: 1.6 + Math.random() * 2, c: colors[b % colors.length],
        life: -b * 22, max: 90, burst: true });
    }
  }
  let frame = 0;
  function tick() {
    frame++;
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.life++;
      if (p.life < 0) continue;
      p.x += p.vx; p.y += p.vy;
      if (p.burst) p.vy += 0.035;
      else p.x += Math.sin((frame + p.y) / 28) * 0.5;
      const fade = Math.max(0, 1 - p.life / p.max);
      ctx.globalAlpha = fade;
      ctx.fillStyle = p.c;
      ctx.shadowColor = p.c;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (frame < 300) requestAnimationFrame(tick);
    else ctx.clearRect(0, 0, W, H);
  }
  requestAnimationFrame(tick);
}
