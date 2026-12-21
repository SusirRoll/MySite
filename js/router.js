export function routeIdFromHash(hash = window.location.hash) {
  const id = (hash || '#home').replace(/^#/, '').trim();
  return id || 'home';
}

export function navigateTo(pageId) {
  if (window.location.hash === `#${pageId}`) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else window.location.hash = pageId;
}

export function initScrollReveal(root = document) {
  const items = root.querySelectorAll('.reveal-on-scroll:not(.is-visible)');
  if (!('IntersectionObserver' in window)) {
    items.forEach((item) => item.classList.add('is-visible'));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  items.forEach((item) => observer.observe(item));
}
