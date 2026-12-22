export function initMagneticButtons(container = document) {
  container.querySelectorAll('.apple-btn:not([data-physics-ready])').forEach((btn) => {
    btn.dataset.physicsReady = '1';
    const state = { x: 0, y: 0, vx: 0, vy: 0, scale: 1, vScale: 0 };
    let target = { x: 0, y: 0, scale: 1 };
    let pressed = false;
    let raf = 0;
    const updateGlow = (event) => {
      const rect = btn.getBoundingClientRect();
      btn.style.setProperty('--mx', `${event.clientX - rect.left}px`);
      btn.style.setProperty('--my', `${event.clientY - rect.top}px`);
    };
    btn.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      pressed = true;
      btn.setPointerCapture?.(event.pointerId);
      target.scale = 1.12;
      btn.style.setProperty('--glow', '1');
      updateGlow(event);
      if (!raf) raf = requestAnimationFrame(tick);
    });
    btn.addEventListener('pointermove', (event) => {
      updateGlow(event);
      if (!pressed) return;
      const rect = btn.getBoundingClientRect();
      const dx = event.clientX - (rect.left + rect.width / 2);
      const dy = event.clientY - (rect.top + rect.height / 2);
      target.x = Math.tanh(dx / 90) * 8;
      target.y = Math.tanh(dy / 90) * 4;
    });
    const release = () => {
      pressed = false;
      target = { x: 0, y: 0, scale: 1 };
      btn.style.setProperty('--glow', '0');
      if (!raf) raf = requestAnimationFrame(tick);
    };
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
    function tick() {
      const k = 0.14, damping = 0.78;
      state.vx = (state.vx + (target.x - state.x) * k) * damping;
      state.vy = (state.vy + (target.y - state.y) * k) * damping;
      state.vScale = (state.vScale + (target.scale - state.scale) * k) * damping;
      state.x += state.vx; state.y += state.vy; state.scale += state.vScale;
      const stretch = Math.min(Math.abs(state.vx) * 0.015, 0.12);
      btn.style.transform = `translate3d(${state.x.toFixed(2)}px,${state.y.toFixed(2)}px,0) scale(${(state.scale + stretch).toFixed(3)},${(state.scale - stretch * .5).toFixed(3)})`;
      const settled = !pressed && Math.abs(state.x) + Math.abs(state.y) + Math.abs(state.scale - 1) < 0.002;
      if (settled) { btn.style.transform = ''; raf = 0; return; }
      raf = requestAnimationFrame(tick);
    }
  });
}

export function initScrollReveal(root = document) {
  const items = root.querySelectorAll('.reveal-on-scroll:not(.is-visible)');
  if (!('IntersectionObserver' in window)) { items.forEach((item) => item.classList.add('is-visible')); return; }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
    });
  }, { threshold: 0.12 });
  items.forEach((item) => observer.observe(item));
}
