import { cloneDefaultPages } from './data.js';
import { routeIdFromHash, navigateTo } from './router.js';
import { initMagneticButtons, initScrollReveal } from './physics.js';
import { SiteEditor } from './editor.js';
import { signInOwner, signOutOwner, observePages, saveAllPages, uploadAsset } from './firebase.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
let pages = cloneDefaultPages();
let editor = null;
let remoteAvailable = false;
let snapshotUnsubscribe = null;
let mediaObserver = null;

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
}
function safeHref(value) {
  const href = String(value || '#').trim();
  if (/^(#|https:\/\/|http:\/\/|mailto:|tel:)/i.test(href)) return href;
  return '#';
}
function safeCss(value, fallback = '') {
  const text = String(value ?? '').trim();
  if (/^#[0-9a-f]{3,8}$/i.test(text) || /^var\(--[\w-]+\)$/.test(text) || /^(rgba?|hsla?|oklch)\([\w\s.,%/-]+\)$/i.test(text) || /^(transparent|currentColor|white|black|inherit)$/.test(text) || /^[a-zA-Z][a-zA-Z0-9 ,\"-]*$/.test(text) || /^\d+(?:\.\d+)?px solid (?:var\(--[\w-]+\)|#[0-9a-f]{3,8})$/i.test(text) || /^(linear|radial|conic)-gradient\([#a-zA-Z0-9\s.,%()\/-]+\)$/i.test(text)) return text;
  return fallback;
}
function numeric(value, fallback = 0, min = -100000, max = 100000) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
}
function safeImageSrc(value) {
  const src = String(value || '').trim();
  return /^(https:\/\/|assets\/)/i.test(src) ? src : '';
}
function lucide(name, fallback = 'sparkles') {
  const safe = /^[a-z0-9-]+$/i.test(name || '') ? name : fallback;
  return `<i class="icon-${safe}" aria-hidden="true"></i>`;
}
function elementStyle(item) {
  const style = [
    `left:${numeric(item.x,0)}px`, `top:${numeric(item.y,0)}px`,
    `width:${Math.max(1,numeric(item.w,220,1,10000))}px`, `height:${Math.max(1,numeric(item.h,50,1,10000))}px`,
    `z-index:${numeric(item.zIndex,1,0,10000)}`
  ];
  if (item.borderRadius != null) style.push(`border-radius:${numeric(item.borderRadius,16,0,999)}px`);
  if (item.shadow) {
    const shadow = String(item.shadow).trim();
    const validShadow = shadow === 'none' || /^0\s+[-\d.]+px\s+[-\d.]+px(?:\s+[-\d.]+px)?\s+rgba?\([\d.,\s]+\)$/.test(shadow);
    if (validShadow) style.push(`box-shadow:${shadow}`);
  }
  if (item.border && item.border !== 'none') style.push(`border:${safeCss(item.border,'1px solid var(--card-border)')}`);
  if (item.opacity != null) style.push(`opacity:${numeric(item.opacity,1,0,1)}`);
  return style.join(';');
}
function contentStyle(item) {
  const style = [];
  if (item.fontSize) style.push(`font-size:${numeric(item.fontSize,16,6,180)}px`);
  if (item.fontWeight) style.push(`font-weight:${numeric(item.fontWeight,400,100,900)}`);
  if (item.lineHeight) style.push(`line-height:${numeric(item.lineHeight,1.3,.7,3)}`);
  if (item.color) style.push(`color:${safeCss(item.color,'var(--text-main)')}`);
  if (item.bg) style.push(`background-color:${safeCss(item.bg,'transparent')}`);
  if (item.fontFamily) style.push(`font-family:${safeCss(item.fontFamily,'var(--font)')}`);
  if (item.fontStyle) style.push(`font-style:${item.fontStyle === 'italic' ? 'italic' : 'normal'}`);
  if (item.textDecoration) style.push(`text-decoration:${item.textDecoration === 'underline' ? 'underline' : 'none'}`);
  if (item.textAlign) style.push(`text-align:${['left','center','right','justify'].includes(item.textAlign) ? item.textAlign : 'left'}`);
  return style.join(';');
}
function editable(value, field = 'text') { return `<span data-editable="true" data-field="${field}">${escapeHTML(value || '')}</span>`; }
function linkAttrs(item) {
  const href = safeHref(item.link || '#');
  const external = item.openInNewTab ? ' target="_blank" rel="noopener noreferrer"' : ''; 
  return `href="${escapeHTML(href)}"${external}`;
}
function youtubeId(url) {
  const value = String(url || '').trim();
  const match = value.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/i);
  return match ? match[1] : '';
}
function vimeoId(url) {
  const match = String(url || '').trim().match(/(?:vimeo\.com\/(?:video\/)?)(\d{6,})/i);
  return match ? match[1] : '';
}
function formatBytes(bytes) {
  const size = Number(bytes || 0);
  if (!size) return 'Файл';
  if (size < 1024) return `${size} Б`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} КБ`;
  return `${(size / 1024 / 1024).toFixed(1)} МБ`;
}
function renderElement(item) {
  const wrapperStart = `<div class="canvas-element reveal-on-scroll" data-id="${escapeHTML(item.id)}" data-type="${escapeHTML(item.type)}" style="${elementStyle(item)}">`;
  const visual = contentStyle(item);
  let content = '';
  switch (item.type) {
    case 'text': {
      const textHtml = `<div class="el-text ${item.className === 'body-copy' ? 'body-copy' : ''}" data-visual="true" style="${visual}">${editable(item.text,'text')}</div>`;
      content = item.link ? `<a class="el-text-link" ${linkAttrs(item)}>${textHtml}</a>` : textHtml;
      break;
    }
    case 'badge':
      content = `<div class="el-badge" data-visual="true" style="${visual}">${lucide(item.icon || 'sparkles')}${editable(item.text || 'МЕТКА','text')}</div>`;
      break;
    case 'button':
      content = `<a class="el-button ${item.variant === 'secondary' ? 'secondary' : 'primary'} apple-btn" data-visual="true" style="${visual}" ${linkAttrs(item)}>${item.icon ? lucide(item.icon) : ''}${editable(item.text || 'Кнопка','text')}</a>`;
      break;
    case 'buttonRow':
      content = `<div class="btn-row">${(item.items || []).map((button, index) => {
        const attrs = linkAttrs(button);
        return `<a class="el-button ${button.variant === 'secondary' ? 'secondary' : 'primary'} apple-btn" data-row-index="${index}" ${attrs}>${button.icon ? lucide(button.icon) : ''}${editable(button.text || 'Кнопка',`item-${index}-text`)}</a>`;
      }).join('')}</div>`;
      break;
    case 'stat':
      content = `<div class="el-stat" data-visual="true" style="${visual}"><strong>${editable(item.value || '0','value')}</strong><span>${editable(item.label || 'Подпись','label')}</span></div>`;
      break;
    case 'panel':
      content = `<div class="el-panel" data-visual="true" style="${visual}"><div class="panel-top"><span>${escapeHTML(item.label || 'СЕЙЧАС В ФОКУСЕ')}</span>${lucide(item.icon || 'layers')}</div><div class="panel-orbit"><span></span></div><div class="panel-main"><strong>${editable(item.title || 'Новый блок','title')}</strong><span>${editable(item.description || 'Добавьте описание','description')}</span></div></div>`;
      break;
    case 'quote':
      content = `<div class="el-quote" data-visual="true" style="${visual};--quote-accent:${safeCss(item.accentColor,'var(--accent-dark)')};background:${safeCss(item.bg,'var(--card-bg)')}"><blockquote>${editable(item.text || 'Текст цитаты','text')}</blockquote><cite>— ${editable(item.author || 'Автор','author')}</cite></div>`;
      break;
    case 'article':
      const articleHtml = `<article class="el-article" data-visual="true" style="${visual}"><div class="article-cover">${item.cover ? `<img class="el-image" src="${escapeHTML(safeImageSrc(item.cover))}" alt="" loading="lazy">` : lucide('notebook-pen')}</div><div class="article-content"><div class="article-meta"><span class="article-tag">${editable(item.tag || 'ЗАМЕТКА','tag')}</span><span>${editable(item.date || 'Дата','date')}</span></div><h3>${editable(item.title || 'Заголовок статьи','title')}</h3><p>${editable(item.excerpt || 'Краткое описание статьи.','excerpt')}</p><p class="article-body">${editable(item.body || 'Основной текст статьи.','body')}</p><span class="article-readmore">Подробнее ${lucide('arrow-up-right')}</span></div></article>`;
      content = item.link ? `<a class="el-article-link" ${linkAttrs(item)}>${articleHtml}</a>` : articleHtml;
      break;
    case 'image': {
      const src = safeImageSrc(item.src);
      const imageHtml = `<div class="el-image-wrap" data-visual="true" style="${visual};border-radius:${numeric(item.borderRadius,18,0,999)}px">${src ? `<img class="el-image" src="${escapeHTML(src)}" alt="${escapeHTML(item.alt || '')}" loading="lazy" style="object-fit:${item.objectFit === 'contain' ? 'contain' : 'cover'}">` : `<div class="video-placeholder"><i class="icon-image-plus"></i><strong>Добавьте изображение</strong><span>Через загрузку в редакторе</span></div>`}</div>`;
      content = item.link ? `<a class="el-image-link" ${linkAttrs(item)}>${imageHtml}</a>` : imageHtml;
      break;
    }
    case 'video': {
      const src = safeImageSrc(item.src);
      const yt = youtubeId(item.src);
      const vm = vimeoId(item.src);
      const videoContent = yt ? `<iframe data-provider="youtube" src="https://www.youtube-nocookie.com/embed/${yt}?rel=0&enablejsapi=1&origin=${encodeURIComponent(location.origin)}" title="${escapeHTML(item.title || 'Видео')}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe>` : (vm ? `<iframe data-provider="vimeo" src="https://player.vimeo.com/video/${vm}" title="${escapeHTML(item.title || 'Видео')}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe>` : (src && /\.(mp4|webm|ogg)(\?|$)/i.test(src) ? `<video preload="metadata" playsinline src="${escapeHTML(src)}"></video>` : `<div class="video-placeholder"><i class="icon-circle-play"></i><strong>${escapeHTML(item.title || 'Видео')}</strong><span>${src ? 'Ссылка должна вести на MP4, WebM, Vimeo или YouTube' : 'Добавьте ссылку на YouTube, Vimeo или видеофайл в редакторе'}</span></div>`));
      content = `<div class="el-video" data-visual="true" style="${visual}"><div class="video-topbar"><strong>${escapeHTML(item.title || 'Видео')}</strong><span class="video-status">Пауза</span></div><div class="video-stage">${videoContent}</div><button class="video-center-action" type="button" aria-label="Воспроизвести видео">${lucide('play')}</button><div class="video-controls"><input class="video-progress" type="range" min="0" max="100" value="0" aria-label="Прогресс видео"><div class="video-bottom-row"><button class="video-play" type="button" aria-label="Воспроизвести"><i class="icon-play"></i></button><span class="video-time">0:00 / 0:00</span><button class="yt-extra" type="button" data-skip="-10" aria-label="Назад на 10 секунд"><i class="icon-rewind"></i></button><button class="yt-extra" type="button" data-skip="10" aria-label="Вперёд на 10 секунд"><i class="icon-fast-forward"></i></button><button class="video-fullscreen" type="button" aria-label="На весь экран"><i class="icon-maximize"></i></button></div></div></div>`;
      break;
    }
    case 'audio': {
      const cover = safeImageSrc(item.cover);
      content = `<div class="el-audio" data-visual="true" style="${visual}"><div class="m3-player-bg"></div><div class="audio-track-head"><div class="audio-cover">${cover ? `<img src="${escapeHTML(cover)}" alt="" crossorigin="anonymous">` : lucide('audio-lines')}</div><div class="audio-track-info"><strong>${escapeHTML(item.title || 'Новый трек')}</strong><span>${escapeHTML(item.artist || 'Исполнитель')}</span></div></div><audio class="audio-native" preload="metadata" src="${escapeHTML(safeImageSrc(item.src))}"></audio><div><div class="audio-wave" role="slider" aria-label="Позиция воспроизведения" tabindex="0"><svg viewBox="0 0 300 24" preserveAspectRatio="none"><path class="audio-wave-active" d="M0 12 L300 12"></path><circle class="audio-wave-thumb" cx="0" cy="12" r="4.5" fill="var(--accent-dark)"></circle><path class="audio-wave-inactive" d="M0 12 L300 12" stroke="var(--accent-dark)" opacity=".28"></path></svg></div><div class="audio-time"><span class="audio-current">0:00</span><span class="audio-duration">0:00</span></div></div><div class="audio-controls"><button class="audio-control" type="button" data-audio-skip="-10" aria-label="Назад на 10 секунд">${lucide('rewind')}</button><button class="audio-control play" type="button" aria-label="Воспроизвести">${lucide('play')}</button><button class="audio-control" type="button" data-audio-skip="10" aria-label="Вперёд на 10 секунд">${lucide('fast-forward')}</button></div><div class="audio-empty">${item.src ? '' : 'Добавьте аудиофайл в редакторе'}</div></div>`;
      break;
    }
    case 'gallery': {
      const items = Array.isArray(item.items) ? item.items : [];
      const first = items[0] || {};
      content = `<div class="el-gallery" data-visual="true" style="${visual}"><div class="gallery-count">${items.length ? 1 : 0} / ${items.length}</div><div class="gallery-main">${first.src ? `<img src="${escapeHTML(safeImageSrc(first.src))}" alt="${escapeHTML(first.caption || item.title || '')}" loading="lazy">` : `<div class="video-placeholder"><i class="icon-images"></i><strong>${escapeHTML(item.title || 'Галерея фотографий')}</strong><span>Добавьте фотографии в редакторе</span></div>`}<span class="gallery-caption">${escapeHTML(first.caption || '')}</span><button class="gallery-arrow prev" type="button" aria-label="Предыдущее фото">‹</button><button class="gallery-arrow next" type="button" aria-label="Следующее фото">›</button></div><div class="gallery-thumbs">${items.map((entry,index) => `<button type="button" class="gallery-thumb ${index===0?'active':''}" data-gallery-index="${index}" aria-label="Фото ${index+1}"><img src="${escapeHTML(safeImageSrc(entry.src))}" alt="" loading="lazy"></button>`).join('')}</div></div>`;
      break;
    }
    case 'document': {
      const url = safeImageSrc(item.url || item.src);
      const isPdf = (item.fileType || '').toLowerCase().includes('pdf') || String(item.name || '').toLowerCase().endsWith('.pdf');
      content = item.mode === 'preview' && isPdf && url
        ? `<div class="document-preview" data-visual="true" style="${visual}"><iframe src="${escapeHTML(url)}#toolbar=0" title="${escapeHTML(item.title || item.name || 'Предпросмотр PDF')}"></iframe></div>`
        : `<a class="el-document" data-visual="true" style="${visual}" href="${escapeHTML(url || '#')}" ${url ? 'target="_blank" rel="noopener noreferrer"' : ''} download><span class="document-icon">${lucide(isPdf ? 'file-pdf' : 'file')}</span><span class="document-details"><strong>${escapeHTML(item.title || item.name || 'Документ')}</strong><span>${escapeHTML(item.fileType || 'Файл')} · ${formatBytes(item.size)}</span></span><span class="document-download">${lucide('download')}</span></a>`;
      break;
    }
    case 'icon':
      content = `<div class="el-icon" data-visual="true" style="${visual}">${lucide(item.icon || 'sparkles')}</div>`;
      break;
    default:
      content = `<div class="el-text" data-visual="true" style="${visual}">${editable(item.text || 'Элемент','text')}</div>`;
  }
  return `${wrapperStart}${content}</div>`;
}

function currentPage() {
  const id = routeIdFromHash();
  return pages.find((page) => page.id === id) || pages.find((page) => page.id === 'home') || pages[0];
}
function updateNavigation(activeId) {
  const nav = $('#mainNav');
  nav.innerHTML = pages.slice().sort((a,b) => Number(a.order || 0)-Number(b.order || 0)).map((page) => `<a href="#${escapeHTML(page.slug || page.id)}" data-route="${escapeHTML(page.id)}">${escapeHTML(page.title || page.id)}</a>`).join('');
  $$('.main-nav a').forEach((link) => {
    link.classList.toggle('active', link.dataset.route === activeId);
    link.addEventListener('click', () => nav.classList.remove('open'));
  });
}
function updateCanvasScale() {
  const frame = $('#canvasFrame');
  const canvas = $('#siteCanvas');
  if (!frame || !canvas) return;
  const host = frame.parentElement?.classList.contains('editor-canvas-host') ? frame.parentElement : frame.parentElement;
  const available = Math.max(280, host?.clientWidth || frame.clientWidth || 1120);
  const scale = Math.min(1, available / 1120);
  canvas.style.setProperty('--canvas-scale', String(scale));
  canvas.style.transform = `scale(${scale})`;
  frame.style.height = `${numeric(canvas.dataset.canvasHeight,900,620,6000) * scale}px`;
  if (document.body.classList.contains('editor-active')) frame.style.width = `${1120 * scale}px`;
  else frame.style.width = '100%';
}
function currentTheme() { return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'; }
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
  const height = Math.max(620, Number(page.canvasHeight || 900));
  canvas.dataset.canvasHeight = String(height);
  canvas.style.height = `${height}px`;
  canvas.style.background = safeCss(page.background, 'var(--bg-page)');
  elements.innerHTML = (page.elements || []).slice().sort((a,b) => Number(a.zIndex || 1) - Number(b.zIndex || 1)).map(renderElement).join('');
  updateNavigation(page.id);
  $('#syncStatus').textContent = remoteAvailable ? 'Синхронизация Firebase' : 'Демо-данные · локальный просмотр';
  if (editor?.active) editor.decorateCanvas();
  if (editor?.active) editor.resizeCanvas(); else updateCanvasScale();
  initMagneticButtons(elements);
  initScrollReveal(elements);
  initMediaControls(elements);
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
  $('meta[name="theme-color"]').content = selected === 'dark' ? '#1c1917' : '#fffdf5';
  const button = $('#themeToggle');
  button.innerHTML = lucide(selected === 'dark' ? 'sun' : 'moon');
  button.title = selected === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему';
  button.setAttribute('aria-label', button.title);
  $('#themeLabel').textContent = selected === 'dark' ? 'Тёмная тема' : 'Светлая тема';
  try { localStorage.setItem('studio-theme-v2', selected); } catch (_) {}
}
function askConfirm(message, title = 'Подтвердите действие', acceptLabel = 'Продолжить') {
  const dialog = $('#confirmDialog');
  $('#confirmTitle').textContent = title;
  $('#confirmMessage').textContent = message;
  const accept = $('[data-confirm-accept]', dialog);
  accept.textContent = acceptLabel;
  dialog.showModal();
  return new Promise((resolve) => {
    const finish = (value) => { dialog.close(); accept.removeEventListener('click', yes); $('[data-confirm-cancel]',dialog).removeEventListener('click', no); dialog.removeEventListener('cancel', cancel); resolve(value); };
    const yes = () => finish(true), no = () => finish(false), cancel = () => finish(false);
    accept.addEventListener('click', yes, { once:true });
    $('[data-confirm-cancel]',dialog).addEventListener('click', no, { once:true });
    dialog.addEventListener('cancel', cancel, { once:true });
  });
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
    if (['INPUT','TEXTAREA','SELECT'].includes(event.target?.tagName) || event.target?.isContentEditable) return;
    buffer.push(event.code);
    if (buffer.length > secretCode.length) buffer.shift();
    window.clearTimeout(timeout);
    timeout = window.setTimeout(() => { buffer = []; }, 3000);
    if (buffer.length === secretCode.length && buffer.every((code,index) => code === secretCode[index])) {
      buffer = []; window.clearTimeout(timeout); openAuthDialog();
    }
  });
}
function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '0:00';
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60).toString().padStart(2,'0');
  return `${minutes}:${secs}`;
}
function initMediaControls(root) {
  root.querySelectorAll('.el-audio').forEach((player) => {
    if (player.dataset.mediaReady) return;
    player.dataset.mediaReady = '1';
    const audio = $('.audio-native', player);
    const play = $('.audio-control.play', player);
    const wave = $('.audio-wave', player);
    const activePath = $('.audio-wave-active', player);
    const inactivePath = $('.audio-wave-inactive', player);
    const thumb = $('.audio-wave-thumb', player);
    const current = $('.audio-current', player);
    const duration = $('.audio-duration', player);
    let phase = 0, amp = 3.5, raf = 0;
    const updateTime = () => {
      const total = Number.isFinite(audio.duration) ? audio.duration : 0;
      const progress = total ? audio.currentTime / total : 0;
      current.textContent = formatTime(audio.currentTime);
      duration.textContent = formatTime(total);
      const x = Math.max(0, Math.min(300, progress * 300));
      thumb.setAttribute('cx', x.toFixed(2));
      inactivePath.setAttribute('d', `M${x.toFixed(2)} 12 L300 12`);
      let d = '';
      for (let px = 0; px <= x; px += 5) {
        const fade = Math.min(1, (x - px) / 28);
        const y = 12 + Math.sin(px * .08 + phase) * amp * fade;
        d += `${px === 0 ? 'M' : 'L'}${px} ${y.toFixed(2)} `;
      }
      d += `L${x.toFixed(2)} 12`;
      activePath.setAttribute('d', d);
    };
    const tick = () => {
      const playing = !audio.paused;
      amp += ((playing ? 3.5 : 0) - amp) * .12;
      if (playing) phase += .18;
      updateTime();
      raf = requestAnimationFrame(tick);
    };
    const updatePlay = () => {
      const playing = !audio.paused;
      player.classList.toggle('is-playing', playing);
      play.innerHTML = lucide(playing ? 'pause' : 'play');
      play.setAttribute('aria-label', playing ? 'Пауза' : 'Воспроизвести');
    };
    play.addEventListener('click', async () => {
      if (!audio.src) { showToast('Добавьте аудиофайл через редактор: «+ Аудио».','error'); return; }
      try { if (audio.paused) await audio.play(); else audio.pause(); } catch (_) { showToast('Не удалось воспроизвести аудио. Проверьте файл.','error'); }
    });
    player.querySelectorAll('[data-audio-skip]').forEach((button) => button.addEventListener('click', () => { if (audio.src) audio.currentTime = Math.max(0,Math.min(audio.duration || 0,audio.currentTime + Number(button.dataset.audioSkip))); }));
    audio.addEventListener('loadedmetadata', updateTime); audio.addEventListener('timeupdate', updateTime); audio.addEventListener('play', updatePlay); audio.addEventListener('pause', updatePlay); audio.addEventListener('ended', updatePlay);
    const seek = (event) => { if (!audio.src || !Number.isFinite(audio.duration)) return; const rect = wave.getBoundingClientRect(); audio.currentTime = Math.max(0,Math.min(1,(event.clientX - rect.left) / rect.width)) * audio.duration; };
    wave.addEventListener('click', seek);
    wave.addEventListener('keydown', (event) => { if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); if (audio.src) audio.currentTime += event.key === 'ArrowRight' ? 5 : -5; } });
    const cover = $('.audio-cover img', player);
    if (cover) cover.addEventListener('load', () => {
      try {
        const c = document.createElement('canvas'), ctx = c.getContext('2d',{willReadFrequently:true}); c.width = c.height = 1; ctx.drawImage(cover,0,0,1,1);
        const [r,g,b] = ctx.getImageData(0,0,1,1).data;
        player.style.setProperty('--player-accent', `rgba(${r},${g},${b},.68)`);
      } catch (_) { /* Remote image may block canvas sampling; default accent is used. */ }
    });
    if (!raf) raf = requestAnimationFrame(tick);
  });

  root.querySelectorAll('.el-video').forEach((player) => {
    if (player.dataset.mediaReady) return;
    player.dataset.mediaReady = '1';
    const video = $('video',player), iframe = $('iframe',player), play = $('.video-play',player), progress = $('.video-progress',player), time = $('.video-time',player), status = $('.video-status',player), center = $('.video-center-action',player);
    let hideTimer = null;
    const showControls = () => { player.classList.remove('controls-hidden'); window.clearTimeout(hideTimer); if (!player.classList.contains('is-playing')) return; hideTimer = window.setTimeout(() => player.classList.add('controls-hidden'),5000); };
    player.addEventListener('pointermove',showControls); player.addEventListener('pointerdown',showControls);
    if (!video) {
      if (iframe?.dataset.provider === 'vimeo') {
        play.hidden = true; progress.hidden = true; center.hidden = true; time.textContent = 'Управление в плеере Vimeo';
        return;
      }
      if (iframe) {
        let playing=false;
        const sendCommand=(command,args=[]) => iframe.contentWindow?.postMessage(JSON.stringify({event:'command',func:command,args}), '*');
        const pulseCenter=() => { center.classList.remove('show'); void center.offsetWidth; center.classList.add('show'); };
        center.addEventListener('animationend',() => center.classList.remove('show'));
        const toggleYoutube=() => { playing=!playing; sendCommand(playing?'playVideo':'pauseVideo'); status.textContent=playing?'Воспроизведение':'Пауза'; play.innerHTML=lucide(playing?'pause':'play'); center.innerHTML=lucide(playing?'pause':'play'); pulseCenter(); player.classList.toggle('is-playing',playing); showControls(); }; 
        play.addEventListener('click',toggleYoutube); center.addEventListener('click',toggleYoutube);
        player.querySelectorAll('[data-skip]').forEach((button) => button.addEventListener('click',() => sendCommand('seekBy',[Number(button.dataset.skip),true])));
        progress.hidden=true;
        document.addEventListener('fullscreenchange',() => player.classList.toggle('is-fullscreen',document.fullscreenElement===player));
        $('.video-fullscreen',player).addEventListener('click',async()=>{try{if(!document.fullscreenElement)await player.requestFullscreen();else await document.exitFullscreen();}catch(_){showToast('Полноэкранный режим недоступен.');}});
        return;
      }
      play.addEventListener('click',() => showToast('Добавьте видео через редактор: ссылка YouTube или файл MP4.')); return;
    }
    const pulseCenter=() => { center.classList.remove('show'); void center.offsetWidth; center.classList.add('show'); };
    center.addEventListener('animationend',() => center.classList.remove('show'));
    const update = () => {
      const total = Number.isFinite(video.duration) ? video.duration : 0;
      progress.value = total ? String(video.currentTime / total * 100) : '0';
      time.textContent = `${formatTime(video.currentTime)} / ${formatTime(total)}`;
      status.textContent = video.paused ? 'Пауза' : 'Воспроизведение';
      player.classList.toggle('is-playing', !video.paused);
      play.innerHTML = lucide(video.paused ? 'play' : 'pause');
      center.innerHTML = lucide(video.paused ? 'play' : 'pause');
      if (video.paused) { player.classList.remove('controls-hidden'); window.clearTimeout(hideTimer); } else showControls();
    };
    play.addEventListener('click', async () => { try { if (video.paused) await video.play(); else video.pause(); pulseCenter(); } catch (_) { showToast('Не удалось запустить видео.','error'); } });
    center.addEventListener('click', async () => { try { if (video.paused) await video.play(); else video.pause(); pulseCenter(); } catch (_) {} });
    progress.addEventListener('input', () => { if (video.duration) video.currentTime = Number(progress.value) / 100 * video.duration; });
    player.querySelectorAll('[data-skip]').forEach((button) => button.addEventListener('click', () => { video.currentTime = Math.max(0,Math.min(video.duration || 0,video.currentTime + Number(button.dataset.skip))); }));
    $('.video-fullscreen',player).addEventListener('click', async () => { try { if (!document.fullscreenElement) await player.requestFullscreen(); else await document.exitFullscreen(); player.classList.toggle('is-fullscreen', Boolean(document.fullscreenElement)); } catch (_) { showToast('Полноэкранный режим недоступен.'); } });
    ['loadedmetadata','timeupdate','play','pause','ended'].forEach((event) => video.addEventListener(event,update));
    document.addEventListener('fullscreenchange', () => player.classList.toggle('is-fullscreen', document.fullscreenElement === player));
    update();
  });

  root.querySelectorAll('.el-gallery').forEach((gallery) => {
    if (gallery.dataset.mediaReady) return;
    gallery.dataset.mediaReady = '1';
    const element = gallery.closest('.canvas-element');
    const item = pages.find((page) => page.id === routeIdFromHash())?.elements?.find((entry) => entry.id === element?.dataset.id);
    const items = item?.items || [];
    let index = 0;
    const image = $('.gallery-main img',gallery), caption = $('.gallery-caption',gallery), count = $('.gallery-count',gallery);
    const show = (next) => {
      if (!items.length || !image) return;
      const direction = next >= index ? 1 : -1;
      index = (next + items.length) % items.length;
      image.style.setProperty('--gallery-shift', `${direction * 36}px`);
      image.classList.add('is-changing');
      window.setTimeout(() => {
        image.src = safeImageSrc(items[index].src);
        image.alt = items[index].caption || '';
        if (caption) caption.textContent = items[index].caption || '';
        if (count) count.textContent = `${index+1} / ${items.length}`;
        $$('.gallery-thumb',gallery).forEach((thumb,i) => thumb.classList.toggle('active',i===index));
        image.style.setProperty('--gallery-shift', `${-direction * 36}px`);
        requestAnimationFrame(() => image.classList.remove('is-changing'));
      },140);
    };
    $('.gallery-arrow.prev',gallery).addEventListener('click',() => show(index - 1));
    $('.gallery-arrow.next',gallery).addEventListener('click',() => show(index + 1));
    $$('.gallery-thumb',gallery).forEach((thumb) => thumb.addEventListener('click',() => show(Number(thumb.dataset.galleryIndex))));
  });
}

function initUI() {
  let savedTheme = 'dark';
  try { savedTheme = localStorage.getItem('studio-theme-v2') || 'dark'; } catch (_) {}
  applyTheme(savedTheme);
  $('#themeToggle').addEventListener('click', () => applyTheme(currentTheme() === 'dark' ? 'light' : 'dark'));
  $('#announcementClose').addEventListener('click', () => $('#announcement').remove());
  $('#mobileMenuToggle').addEventListener('click', () => $('#mainNav').classList.toggle('open'));
  $('#authClose').addEventListener('click', () => $('#authDialog').close());
  $('#authForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = $('#authSubmit');
    button.disabled = true;
    button.innerHTML = `${lucide('loader-circle')} Проверка…`;
    try {
      await signInOwner($('#authEmail').value.trim(),$('#authPassword').value);
      $('#authDialog').close();
      $('#authPassword').value = '';
      editor.activate();
    } catch (error) {
      $('#authError').textContent = error?.message || 'Не удалось войти. Проверьте данные.';
    } finally {
      button.disabled = false;
      button.innerHTML = `Войти в редактор ${lucide('arrow-right')}`;
    }
  });
  window.addEventListener('hashchange',renderCurrentPage);
  window.addEventListener('resize',updateCanvasScale);
  installSecretShortcut();
  editor = new SiteEditor({
    getPages:() => pages,
    setPages:(next) => { pages = next; },
    getCurrentPageId:() => currentPage()?.id || 'home',
    navigate:navigateTo,
    render:renderCurrentPage,
    notify:showToast,
    askConfirm,
    saveAllPages,
    removePage:async (id) => { const { removePage } = await import('./firebase.js'); return removePage(id); },
    uploadAsset,
    signOut:signOutOwner,
    defaultPages:cloneDefaultPages
  });
  renderCurrentPage();
}

initUI();
try {
  snapshotUnsubscribe = observePages((remotePages) => {
    remoteAvailable = true;
    if (remotePages.length && !(editor?.active && editor.hasUnsavedChanges)) {
      pages = remotePages;
      renderCurrentPage();
    }
    $('#syncStatus').textContent = remotePages.length ? 'Firebase · синхронизация включена' : 'Firebase подключён · демо не опубликовано';
  }, (error) => {
    remoteAvailable = false;
    $('#syncStatus').textContent = 'Локальный просмотр';
    console.warn('Firestore listener:',error);
    showToast('Не удалось подключиться к Firestore. Сайт пока работает с демо-данными.','error');
  });
} catch (error) {
  console.warn('Firebase initialization:',error);
  showToast('Firebase не инициализирован. Проверьте конфигурацию проекта.','error');
}
window.addEventListener('beforeunload',() => snapshotUnsubscribe?.());
