import { cloneDefaultPages } from './data.js';
import { routeIdFromHash, navigateTo, initScrollReveal } from './router.js';
import { initMagneticButtons } from './physics.js';
import { SiteEditor } from './editor.js';
import { signInOwner, signOutOwner, observePages, savePage, saveAllPages, removePage } from './firebase.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
let pages = cloneDefaultPages();
let editor;
let remoteAvailable = false;
let snapshotUnsubscribe = null;

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
}
function safeHref(value) {
  const href = String(value || '#').trim();
  if (/^(#|https:\/\/|http:\/\/|mailto:|tel:)/i.test(href)) return href;
  return '#';
}
function safeImageSrc(value) {
  const src = String(value || '').trim();
  if (/^(https:\/\/|assets\/)/i.test(src)) return src;
  return '';
}
function styleForElement(item) {
  const style = [
    `left:${Number(item.x || 0)}px`,
    `top:${Number(item.y || 0)}px`,
    `width:${Math.max(1, Number(item.w || 220))}px`,
    `height:${Math.max(1, Number(item.h || 50))}px`,
    `z-index:${Number(item.zIndex || 1)}`
  ];
  return style.join(';');
}
function visualStyleForElement(item) {
  const style = [];
  if (item.fontSize) style.push(`font-size:${Number(item.fontSize)}px`);
  if (item.fontWeight) style.push(`font-weight:${Number(item.fontWeight)}`);
  if (item.color) style.push(`color:${escapeHTML(item.color)}`);
  if (item.bg) style.push(`background-color:${escapeHTML(item.bg)}`);
  if (item.fontFamily) style.push(`font-family:${escapeHTML(item.fontFamily)}`);
  if (item.fontStyle) style.push(`font-style:${escapeHTML(item.fontStyle)}`);
  if (item.textAlign) style.push(`text-align:${escapeHTML(item.textAlign)}`);
  return style.join(';');
}
function lucide(name, fallback = 'sparkles') {
  const safe = /^[a-z0-9-]+$/i.test(name || '') ? name : fallback;
  return `<i class="icon-${safe}" aria-hidden="true"></i>`;
}
function innerEditable(text) { return `<span data-editable="true">${escapeHTML(text)}</span>`; }

function renderElement(item) {
  const wrapperStart = `<div class="canvas-element" data-id="${escapeHTML(item.id)}" style="${styleForElement(item)}">`;
  let content = '';
  switch (item.type) {
    case 'text': {
      const klass = item.className === 'body-copy' ? 'el-text body-copy' : 'el-text';
      content = `<div class="${klass}">${innerEditable(item.text)}</div>`;
      break;
    }
    case 'badge':
      content = `<div class="el-badge">${lucide(item.icon || 'sparkles')}${innerEditable(item.text || 'МЕТКА')}</div>`;
      break;
    case 'button': {
      const contentHtml = `${item.icon ? lucide(item.icon) : ''}${innerEditable(item.text || 'Кнопка')}`;
      if (item.action === 'copy-email') {
        content = `<button class="el-button ${item.variant === 'secondary' ? 'secondary' : 'primary'} magic-btn" type="button" data-action="copy-email">${contentHtml}</button>`;
      } else {
        const href = safeHref(item.link);
        const external = /^https?:/i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
        content = `<a class="el-button ${item.variant === 'secondary' ? 'secondary' : 'primary'} magic-btn" href="${escapeHTML(href)}"${external}>${contentHtml}</a>`;
      }
      break;
    }
    case 'buttonRow': {
      const buttons = (item.items || []).map((button) => {
        const href = safeHref(button.link || '#');
        const external = /^https?:/i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
        return `<a class="el-button ${button.variant === 'secondary' ? 'secondary' : 'primary'} magic-btn" href="${escapeHTML(href)}"${external}>${button.icon ? lucide(button.icon) : ''}${innerEditable(button.text || 'Кнопка')}</a>`;
      }).join('');
      content = `<div class="btn-row">${buttons}</div>`;
      break;
    }
    case 'stat':
      content = `<div class="el-stat"><strong>${innerEditable(item.value || '0')}</strong><span>${escapeHTML(item.label || '')}</span></div>`;
      break;
    case 'panel': {
      const bars = [26,39,31,45,34,46,29,42].map((height) => `<span style="height:${height}px"></span>`).join('');
      content = `<div class="el-panel"><div class="panel-top"><span>${escapeHTML(item.label || '')}</span>${lucide(item.icon || 'layers')}</div><div class="panel-main"><strong>${escapeHTML(item.title || '')}</strong><span>${escapeHTML(item.description || '')}</span></div><div class="panel-bars">${bars}</div></div>`;
      break;
    }
    case 'card': {
      const icon = lucide(item.icon || 'layers');
      const href = safeHref(item.link || '#contacts');
      content = `<a class="el-card" href="${escapeHTML(href)}"><div><div class="project-art ${escapeHTML(item.art || 'art-slate')}"><span class="art-icon">${icon}</span></div><span class="card-category">${escapeHTML(item.category || 'ПРОЕКТ')}</span><h3 data-editable="true">${escapeHTML(item.title || 'Новая карточка')}</h3><p>${escapeHTML(item.description || '')}</p></div><div class="card-bottom"><span>${escapeHTML(item.meta || '')}</span>${lucide('arrow-up-right')}</div></a>`;
      break;
    }
    case 'divider':
      content = '<div class="el-divider"></div>';
      break;
    case 'chipList':
      content = `<div class="el-chip-list">${(item.items || []).map((text) => `<span class="el-chip">${escapeHTML(text)}</span>`).join('')}</div>`;
      break;
    case 'contact': {
      const href = safeHref(item.link || '#');
      const external = /^https?:/i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
      content = `<a class="el-contact" href="${escapeHTML(href)}"${external}><span class="contact-icon">${lucide(item.icon || 'mail')}</span><span><strong>${escapeHTML(item.title || 'Контакт')}</strong><span data-editable="true">${escapeHTML(item.value || '')}</span></span></a>`;
      break;
    }
    case 'icon':
      content = `<div class="el-icon">${lucide(item.icon || 'sparkles')}</div>`;
      break;
    case 'image': {
      const src = safeImageSrc(item.src);
      content = src ? `<img class="el-image" src="${escapeHTML(src)}" alt="${escapeHTML(item.alt || '')}" loading="lazy">` : `<div class="el-panel"><div class="panel-main"><strong>Изображение</strong><span>Добавьте URL изображения в данных элемента.</span></div></div>`;
      break;
    }
    default:
      content = `<div class="el-text">${innerEditable(item.text || 'Элемент')}</div>`;
  }
  const visualStyle = visualStyleForElement(item);
  content = content.replace(/^<([a-z][a-z0-9-]*)(\s[^>]*)?>/i, (opening) => opening.replace(/>$/, ` data-visual="true"${visualStyle ? ` style="${visualStyle}"` : ''}>`));
  return `${wrapperStart}${content}</div>`;
}

function currentPage() {
  const id = routeIdFromHash();
  return pages.find((page) => page.id === id) || pages.find((page) => page.id === 'home') || pages[0];
}

function renderCurrentPage() {
  const page = currentPage();
  if (!page) return;
  const shell = $('#pageShell');
  const canvas = $('#siteCanvas');
  const elements = $('#canvasElements');
  shell.hidden = false;
  $('#loadingState').hidden = true;
  $('#breadcrumbCurrent').textContent = page.title || page.id;
  $('#yearNow').textContent = new Date().getFullYear();
  canvas.style.height = `${Math.max(620, Number(page.canvasHeight || 900))}px`;
  canvas.style.background = page.background || 'var(--canvas)';
  $('.canvas-decoration', canvas).style.display = page.id === 'home' ? '' : 'none';
  elements.innerHTML = (page.elements || []).slice().sort((a,b) => Number(a.zIndex || 1) - Number(b.zIndex || 1)).map(renderElement).join('');
  $$('.main-nav a').forEach((link) => link.classList.toggle('active', link.dataset.route === page.id));
  $('#syncStatus').textContent = remoteAvailable ? 'Синхронизация Firebase' : 'Демо-данные · локальный просмотр';
  if (editor?.active) editor.decorateCanvas();
  initMagneticButtons(elements);
  initScrollReveal(elements);
}

function showToast(message, type = '') {
  const region = $('#toastRegion');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  region.append(toast);
  window.setTimeout(() => toast.remove(), 3900);
}

function applyTheme(theme) {
  const selected = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = selected;
  document.querySelector('meta[name="theme-color"]').content = selected === 'dark' ? '#0b0e11' : '#ffffff';
  const button = $('#themeToggle');
  button.innerHTML = lucide(selected === 'dark' ? 'sun' : 'moon');
  button.title = selected === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему';
  button.setAttribute('aria-label', button.title);
  try { localStorage.setItem('studio-theme', selected); } catch (_) { /* Private browsing can block storage. */ }
}

function openAuthDialog() {
  if (editor?.active) return;
  $('#authError').textContent = '';
  $('#authDialog').showModal();
  $('#authEmail').focus();
}

function installSecretShortcut() {
  const secretCode = ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyA','KeyB'];
  let buffer = [];
  let timeout = null;
  document.addEventListener('keydown', (event) => {
    const tag = event.target?.tagName;
    if (['INPUT','TEXTAREA','SELECT'].includes(tag) || event.target?.isContentEditable) return;
    buffer.push(event.code);
    if (buffer.length > secretCode.length) buffer.shift();
    window.clearTimeout(timeout);
    timeout = window.setTimeout(() => { buffer = []; }, 3000);
    if (buffer.length === secretCode.length && buffer.every((code, index) => code === secretCode[index])) {
      buffer = [];
      window.clearTimeout(timeout);
      openAuthDialog();
    }
  });
}

function initUI() {
  let storedTheme = null;
  try { storedTheme = localStorage.getItem('studio-theme'); } catch (_) {}
  applyTheme(storedTheme || 'dark');
  $('#themeToggle').addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
  $('#announcementClose').addEventListener('click', () => $('#announcement').remove());
  $('#mobileMenuToggle').addEventListener('click', () => $('#mainNav').classList.toggle('open'));
  $$('#mainNav a').forEach((link) => link.addEventListener('click', () => $('#mainNav').classList.remove('open')));
  window.addEventListener('hashchange', () => renderCurrentPage());
  $('#authClose').addEventListener('click', () => $('#authDialog').close());
  $('#authForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = $('#authSubmit');
    const email = $('#authEmail').value.trim();
    const password = $('#authPassword').value;
    $('#authError').textContent = '';
    submit.disabled = true;
    submit.textContent = 'Проверяем доступ…';
    try {
      await signInOwner(email, password);
      $('#authDialog').close();
      editor.activate();
    } catch (error) {
      $('#authError').textContent = error.message || 'Не удалось войти. Проверьте данные и настройки Firebase.';
    } finally {
      submit.disabled = false;
      submit.innerHTML = 'Войти в редактор <i class="icon-arrow-right"></i>';
    }
  });
  $('#canvasElements').addEventListener('click', async (event) => {
    const action = event.target.closest('[data-action="copy-email"]');
    if (!action) return;
    if (editor?.active) { event.preventDefault(); return; }
    event.preventDefault();
    const value = 'hello@example.com';
    try {
      await navigator.clipboard.writeText(value);
      showToast('Адрес почты скопирован.', 'success');
    } catch (_) {
      showToast(`Почта: ${value}`, 'success');
    }
  });
  installSecretShortcut();
}

async function initFirebaseSync() {
  try {
    snapshotUnsubscribe = observePages((remotePages) => {
      if (remotePages.length) {
        pages = remotePages.sort((a,b) => Number(a.order ?? 0) - Number(b.order ?? 0));
        remoteAvailable = true;
        if (!pages.some((page) => page.id === routeIdFromHash())) navigateTo('home');
        renderCurrentPage();
        if (editor?.active) editor.updatePageList();
      } else {
        remoteAvailable = false;
        $('#syncStatus').textContent = 'Демо-данные · опубликуйте в Firebase';
      }
    }, (error) => {
      remoteAvailable = false;
      $('#syncStatus').textContent = 'Firebase недоступен · локальный просмотр';
      console.warn('Firebase read error:', error);
    });
  } catch (error) {
    remoteAvailable = false;
    $('#syncStatus').textContent = 'Локальный просмотр';
    console.warn('Firebase initialization error:', error);
  }
}

editor = new SiteEditor({
  getPages: () => pages,
  getCurrentPageId: () => currentPage()?.id || 'home',
  navigate: navigateTo,
  render: renderCurrentPage,
  notify: showToast,
  savePage,
  saveAllPages,
  removePage,
  signOut: signOutOwner,
  defaultPages: cloneDefaultPages
});

initUI();
renderCurrentPage();
initFirebaseSync();
