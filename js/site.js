import { firebaseConfig, FIREBASE_ENABLED } from './firebase.js';

const $ = (selector) => document.querySelector(selector);
const STORAGE_KEY = 'lemon-site-project-v1';

const defaults = {
  pages: [{ id: 'home', title: 'Главная', elements: [] }],
  media: [],
  memories: [],
  searchConfig: {
    placeholder: 'Название, описание, тег…',
    fields: ['title', 'description', 'tags', 'location'],
    types: ['photo', 'video', 'memory', 'audio'],
    mode: 'contains',
    tag: ''
  }
};

function normalizeProject(project) {
  const source = project && typeof project === 'object' ? project : {};
  return {
    ...defaults,
    ...source,
    media: Array.isArray(source.media) ? source.media : [],
    memories: Array.isArray(source.memories) ? source.memories : [],
    searchConfig: {
      ...defaults.searchConfig,
      ...(source.searchConfig || {})
    }
  };
}

function loadLocalProject() {
  try {
    return normalizeProject(JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'));
  } catch (error) {
    console.warn('Не удалось прочитать локальный проект:', error);
    return normalizeProject(defaults);
  }
}

let project = loadLocalProject();

// Main navigation and appearance controls.
const menu = $('#mainNav');
$('#menuToggle')?.addEventListener('click', () => menu?.classList.toggle('open'));
$('#mainNav')?.addEventListener('click', (event) => {
  if (event.target.closest('a')) menu?.classList.remove('open');
});

$('#themeToggle')?.addEventListener('click', () => {
  const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = nextTheme;
  localStorage.setItem('lemon-theme', nextTheme);
});

const savedTheme = localStorage.getItem('lemon-theme');
if (savedTheme) document.documentElement.dataset.theme = savedTheme;

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function mediaLabel(type) {
  return ({ photo: 'Фото', video: 'Видео', memory: 'Воспоминание', audio: 'Аудио' })[type] || 'Материал';
}

// Search reads the current project, so it also updates after cloud data arrives.
const searchInput = $('#siteSearch');
const searchType = $('#searchType');
const searchResults = $('#searchResults');

function runSearch() {
  if (!searchInput || !searchType || !searchResults) return;

  const config = project.searchConfig || defaults.searchConfig;
  const query = searchInput.value.trim().toLocaleLowerCase('ru');
  const selectedType = searchType.value;
  if (!query) {
    searchResults.innerHTML = '';
    return;
  }

  const records = [
    ...(project.media || []).map((item) => ({ ...item, type: item.type || item.mediaType || 'photo' })),
    ...(project.memories || []).map((item) => ({ ...item, type: 'memory' }))
  ];
  const fields = Array.isArray(config.fields) ? config.fields : defaults.searchConfig.fields;
  const allowedTypes = Array.isArray(config.types) ? config.types : defaults.searchConfig.types;

  const found = records.filter((record) => {
    const typeMatches = selectedType === 'all'
      ? allowedTypes.includes(record.type)
      : record.type === selectedType;
    const textMatches = fields.some((field) => {
      let value = record[field];
      if (Array.isArray(value)) value = value.join(' ');
      value = String(value ?? '').toLocaleLowerCase('ru');
      if (config.mode === 'exact') return value === query;
      if (config.mode === 'starts') return value.startsWith(query);
      return value.includes(query);
    });
    const tagMatches = !config.tag || (record.tags || []).includes(config.tag);
    return typeMatches && textMatches && tagMatches;
  });

  searchResults.innerHTML = found.length
    ? found.slice(0, 12).map((record) => `
        <div class="search-result">
          <strong>${escapeHTML(record.title || 'Без названия')}</strong>
          <span>${escapeHTML(mediaLabel(record.type))} · ${escapeHTML((record.tags || []).join(', '))}</span>
        </div>`).join('')
    : '<div class="search-result"><strong>Ничего не найдено</strong><span>Попробуй изменить запрос или фильтр.</span></div>';
}

searchInput?.addEventListener('input', runSearch);
searchType?.addEventListener('change', runSearch);
$('#searchClear')?.addEventListener('click', () => {
  if (!searchInput) return;
  searchInput.value = '';
  runSearch();
  searchInput.focus();
});

function renderProject() {
  // Apply search settings from the latest local/cloud project.
  const config = project.searchConfig || defaults.searchConfig;
  if (searchInput) searchInput.placeholder = config.placeholder || defaults.searchConfig.placeholder;
  if (searchType) {
    const allowedTypes = Array.isArray(config.types) ? config.types : defaults.searchConfig.types;
    [...searchType.options].forEach((option) => {
      option.hidden = option.value !== 'all' && !allowedTypes.includes(option.value);
    });
    if (searchType.value !== 'all' && !allowedTypes.includes(searchType.value)) searchType.value = 'all';
  }

  const gallery = $('#galleryGrid');
  const photos = (project.media || []).filter((item) => (item.type || item.mediaType) === 'photo');
  if (gallery && photos.length) {
    gallery.innerHTML = photos.slice(0, 9).map((photo, index) => `
      <article class="gallery-card">
        <div class="media-thumb" style="height:${index === 0 ? 310 : 255}px;border-radius:22px;overflow:hidden;background:var(--surface)">
          <img src="${escapeHTML(photo.url || '')}" alt="${escapeHTML(photo.title || '')}" style="width:100%;height:100%;object-fit:cover">
        </div>
        <div class="card-meta"><strong>${escapeHTML(photo.title || 'Без названия')}</strong><span>${escapeHTML(photo.description || '')}</span></div>
      </article>`).join('');
  }

  const videos = (project.media || []).filter((item) => (item.type || item.mediaType) === 'video');
  const mediaPanel = $('#videos .media-panel');
  if (mediaPanel && videos.length) {
    mediaPanel.innerHTML = videos.slice(0, 3).map((video) => `
      <div class="media-icon">▶</div>
      <div><strong>${escapeHTML(video.title || 'Видео')}</strong><span>${escapeHTML(video.description || '')}</span></div>`).join('');
  }

  const memories = project.memories || [];
  const memoryBox = $('.memory-empty');
  if (memoryBox && memories.length) {
    memoryBox.innerHTML = memories.slice(0, 4).map((memory) => `
      <article style="padding:12px;border-bottom:1px solid var(--card-border)">
        <h3>${escapeHTML(memory.title || 'Без названия')}</h3>
        <p>${escapeHTML(memory.description || '')} · ${escapeHTML(memory.date || '')}</p>
        <span class="muted small">${escapeHTML((memory.tags || []).join(' · '))}</span>
      </article>`).join('');
  }

  runSearch();
}

renderProject();

$('#dialogClose')?.addEventListener('click', () => $('#mediaDialog')?.close());

// Load the published Firestore project without reloading the document.
// This avoids refresh loops when localStorage is unavailable or serialized data differs.
if (FIREBASE_ENABLED) {
  (async () => {
    try {
      const [firebaseApp, firestore] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js')
      ]);
      const app = firebaseApp.getApps().length
        ? firebaseApp.getApps()[0]
        : firebaseApp.initializeApp(firebaseConfig);
      const snapshot = await firestore.getDoc(
        firestore.doc(firestore.getFirestore(app), 'siteData', 'main')
      );

      const remoteProject = snapshot.exists() ? snapshot.data()?.project : null;
      if (remoteProject && typeof remoteProject === 'object') {
        project = normalizeProject(remoteProject);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(remoteProject));
        } catch (storageError) {
          // The cloud version is still rendered even when browser storage is unavailable.
          console.warn('Не удалось сохранить облачный проект локально:', storageError);
        }
        renderProject();
      }
    } catch (error) {
      // The public page remains usable with local/default content when Firebase is offline.
      console.warn('Firebase недоступен; используется локальная версия сайта.', error);
    }
  })();
}

// Hidden editor entry: ↑, ↓, ←, →, A, B within 3 seconds total.
// The editor opens in a separate tab; the public page is never navigated/reloaded.
const EDITOR_SEQUENCE = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyA', 'KeyB'];
const EDITOR_SEQUENCE_TIMEOUT = 3000;
const EDITOR_OPEN_COOLDOWN = 1500;
let sequenceIndex = 0;
let sequenceStartedAt = 0;
let lastEditorOpenedAt = Number.NEGATIVE_INFINITY;

function resetEditorSequence() {
  sequenceIndex = 0;
  sequenceStartedAt = 0;
}

function isTypingTarget(target) {
  return target instanceof Element && (
    target.isContentEditable ||
    target.closest('input, textarea, select, [contenteditable="true"]')
  );
}

document.addEventListener('keydown', (event) => {
  if (event.defaultPrevented || event.repeat || event.isComposing) return;

  if (isTypingTarget(event.target) || event.altKey || event.ctrlKey || event.metaKey) {
    resetEditorSequence();
    return;
  }

  const now = performance.now();
  if (sequenceIndex > 0 && now - sequenceStartedAt > EDITOR_SEQUENCE_TIMEOUT) {
    resetEditorSequence();
  }

  const expectedCode = EDITOR_SEQUENCE[sequenceIndex];
  if (event.code === expectedCode) {
    if (sequenceIndex === 0) sequenceStartedAt = now;
    if (event.code.startsWith('Arrow')) event.preventDefault();
    sequenceIndex += 1;

    if (sequenceIndex === EDITOR_SEQUENCE.length) {
      resetEditorSequence();
      if (now - lastEditorOpenedAt < EDITOR_OPEN_COOLDOWN) return;
      lastEditorOpenedAt = now;

      // This handler runs directly from a user key press, so browsers permit the new tab.
      const editorUrl = new URL('./editor.html', document.baseURI).href;
      window.open(editorUrl, '_blank', 'noopener,noreferrer');
    }
    return;
  }

  // A new ↑ can begin a fresh sequence after an incorrect key.
  if (event.code === EDITOR_SEQUENCE[0]) {
    sequenceIndex = 1;
    sequenceStartedAt = now;
    event.preventDefault();
  } else {
    resetEditorSequence();
  }
});
