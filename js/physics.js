export function initMagneticButtons(container = document) {
  container.querySelectorAll('.magic-btn:not([data-physics-ready])').forEach((btn) => {
    const row = btn.closest('.btn-row');
    let rect = null;
    const update = (event) => {
      if (!rect) rect = btn.getBoundingClientRect();
      const halfW = Math.max(rect.width / 2, 1);
      const halfH = Math.max(rect.height / 2, 1);
      const dx = (event.clientX - (rect.left + halfW)) / halfW;
      const dy = (event.clientY - (rect.top + halfH)) / halfH;
      const moveX = Math.max(-10, Math.min(10, dx * 8));
      const moveY = Math.max(-6, Math.min(6, dy * 5));
      const skew = Math.max(-4, Math.min(4, dx * 2.5));
      btn.style.transform = `translate(${moveX}px, ${moveY}px) scale(1.035, 1.025) skewX(${skew}deg)`;
    };
    btn.dataset.physicsReady = '1';
    btn.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      btn.setPointerCapture?.(event.pointerId);
      rect = btn.getBoundingClientRect();
      btn.classList.add('is-active');
      row?.classList.add('has-active');
      update(event);
    });
    btn.addEventListener('pointermove', (event) => {
      if (btn.classList.contains('is-active')) update(event);
    });
    const reset = () => {
      btn.classList.remove('is-active');
      row?.classList.remove('has-active');
      btn.style.transform = '';
      rect = null;
    };
    btn.addEventListener('pointerup', reset);
    btn.addEventListener('pointercancel', reset);
    btn.addEventListener('lostpointercapture', reset);
  });
}
