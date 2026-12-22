export function routeIdFromHash(hash = window.location.hash) {
  const id = (hash || '#home').replace(/^#/, '').trim();
  return id || 'home';
}
export function navigateTo(pageId) {
  if (window.location.hash === `#${pageId}`) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else window.location.hash = pageId;
}
