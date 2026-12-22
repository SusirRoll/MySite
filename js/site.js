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

let audioQueue = [];
let activeAudioIndex = 0;
let audioFrame = 0;

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

function renderMediaPlayers() {
  const host = $('#mediaLibrary');
  if (!host) return;
  const media = Array.isArray(project.media) ? project.media : [];
  const audios = media.filter((item) => (item.type || item.mediaType) === 'audio' && item.url);
  const videos = media.filter((item) => (item.type || item.mediaType) === 'video' && item.url);
  audioQueue = audios;
  if (!audios.length && !videos.length) {
    host.innerHTML = `<div class="media-empty glass"><div class="media-icon">♫</div><div><strong>Твоя медиатека пока пуста</strong><span>Добавь аудио и видео в редакторе — здесь появятся плееры.</span></div></div>`;
    return;
  }

  const audioMarkup = audios.length ? `
    <section class="audio-library" aria-label="Музыкальный плеер">
      <div class="m3-player" id="m3Player">
        <div class="m3-player-bg"></div>
        <div class="m3-track-head"><div class="m3-cover">♫</div><div class="m3-track-copy"><strong id="audioTitle">${escapeHTML(audios[0].title || 'Без названия')}</strong><span id="audioArtist">${escapeHTML(audios[0].description || 'Моя музыка')}</span></div><span class="m3-live" id="audioStatus">ГОТОВО</span></div>
        <audio id="mainAudio" preload="metadata"></audio>
        <div class="m3-wave-wrap"><svg class="m3-wave" id="audioWave" viewBox="0 0 300 24" role="slider" tabindex="0" aria-label="Позиция воспроизведения" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><path id="audioWaveBase" d="M0 12H300" fill="none" stroke="currentColor" stroke-opacity=".22" stroke-width="2"/><path id="audioWaveActive" d="M0 12H0" fill="none" stroke="var(--accent-dark)" stroke-width="2.6" stroke-linecap="round"/><circle id="waveThumb" cx="0" cy="12" r="5" fill="var(--accent-dark)"/></svg></div>
        <div class="m3-times"><span id="audioCurrent">0:00</span><span id="audioDuration">0:00</span></div>
        <div class="m3-controls"><button class="m3-control m3-prev" type="button" data-audio-action="prev" aria-label="Предыдущий трек">Ⅱ◀</button><button class="m3-control m3-play" type="button" data-audio-action="toggle" aria-label="Воспроизвести">▶</button><button class="m3-control m3-next" type="button" data-audio-action="next" aria-label="Следующий трек">▶Ⅱ</button></div>
        ${audios.length > 1 ? `<div class="audio-track-list">${audios.map((track, i) => `<button type="button" class="audio-track${i === 0 ? ' active' : ''}" data-audio-index="${i}"><span>${String(i + 1).padStart(2, '0')}</span><span>${escapeHTML(track.title || 'Без названия')}</span><span>♫</span></button>`).join('')}</div>` : ''}
      </div>
    </section>` : '';

  const videoMarkup = videos.length ? `<section class="video-library" aria-label="Видеоплееры">${videos.map((video, i) => `
    <article class="video-card">
      <div class="yt-player" data-video-player>
        <video class="yt-video" preload="metadata" playsinline src="${escapeHTML(video.url)}" aria-label="${escapeHTML(video.title || 'Видео')}"></video>
        <div class="yt-topbar"><strong>${escapeHTML(video.title || 'Видео')}</strong><span class="yt-status">Пауза</span></div>
        <button class="yt-big-play" type="button" aria-label="Воспроизвести">▶</button>
        <div class="yt-controls">
          <input class="yt-seek" type="range" min="0" max="1000" value="0" aria-label="Перемотка видео">
          <div class="yt-control-row"><button type="button" class="yt-play" aria-label="Воспроизвести">▶</button><span class="yt-time">0:00 / 0:00</span><span class="yt-spacer"></span><button type="button" class="yt-extra yt-back" title="Назад на 10 секунд">−10</button><button type="button" class="yt-extra yt-forward" title="Вперёд на 10 секунд">+10</button><label class="yt-extra yt-volume-label" aria-label="Громкость">◖<input class="yt-volume" type="range" min="0" max="1" step="0.05" value="1"></label><select class="yt-extra yt-speed" aria-label="Скорость"><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select><button type="button" class="yt-extra yt-pip" title="Картинка в картинке">▣</button><button type="button" class="yt-fullscreen" title="На весь экран">⛶</button></div>
        </div>
      </div>
      ${video.description ? `<p class="video-description">${escapeHTML(video.description)}</p>` : ''}
    </article>`).join('')}</section>` : '';
  host.innerHTML = `${audioMarkup}${videoMarkup}`;
  initAudioPlayer();
  initVideoPlayers();
}

function initAudioPlayer() {
  const player = $('#m3Player');
  const audio = $('#mainAudio');
  if (!player || !audio || !audioQueue.length) return;
  activeAudioIndex = Math.min(activeAudioIndex, audioQueue.length - 1);
  const title = $('#audioTitle');
  const artist = $('#audioArtist');
  const status = $('#audioStatus');
  const playButton = player.querySelector('[data-audio-action="toggle"]');
  const wave = $('#audioWave');
  const activePath = $('#audioWaveActive');
  const thumb = $('#waveThumb');
  const current = $('#audioCurrent');
  const duration = $('#audioDuration');

  function loadTrack(index, autoplay = false) {
    if (!audioQueue.length) return;
    activeAudioIndex = (index + audioQueue.length) % audioQueue.length;
    const track = audioQueue[activeAudioIndex];
    audio.pause();
    audio.src = track.url;
    audio.load();
    title.textContent = track.title || 'Без названия';
    artist.textContent = track.description || 'Моя музыка';
    status.textContent = 'ГОТОВО';
    player.querySelectorAll('[data-audio-index]').forEach((button) => button.classList.toggle('active', Number(button.dataset.audioIndex) === activeAudioIndex));
    if (autoplay) audio.play().catch(() => { status.textContent = 'НАЖМИТЕ PLAY'; });
    updateAudioUI();
  }
  function updateAudioUI() {
    const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
    const progress = dur ? audio.currentTime / dur : 0;
    current.textContent = formatTime(audio.currentTime);
    duration.textContent = formatTime(dur);
    const x = progress * 300;
    const points = [];
    for (let px = 0; px <= x; px += 5) {
      const fade = Math.min(1, (x - px) / 24);
      const amp = audio.paused ? 0 : 4.2 * fade;
      const y = 12 + Math.sin(px * .12 + audio.currentTime * 5) * amp;
      points.push(`${px === 0 ? 'M' : 'L'}${px.toFixed(1)} ${y.toFixed(2)}`);
    }
    activePath.setAttribute('d', points.length ? points.join(' ') : 'M0 12');
    thumb.setAttribute('cx', x.toFixed(1));
    wave.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
    playButton.textContent = audio.paused ? '▶' : 'Ⅱ';
    playButton.setAttribute('aria-label', audio.paused ? 'Воспроизвести' : 'Пауза');
    player.classList.toggle('is-playing', !audio.paused);
    status.textContent = audio.paused ? 'ПАУЗА' : 'ИГРАЕТ';
  }
  function animateWave() {
    cancelAnimationFrame(audioFrame);
    const draw = () => {
      updateAudioUI();
      if (!audio.paused && !audio.ended) audioFrame = requestAnimationFrame(draw);
    };
    if (!audio.paused) audioFrame = requestAnimationFrame(draw);
  }
  player.addEventListener('click', (event) => {
    const action = event.target.closest('[data-audio-action]')?.dataset.audioAction;
    if (action === 'toggle') audio.paused ? audio.play().catch(() => {}) : audio.pause();
    if (action === 'prev') loadTrack(activeAudioIndex - 1, true);
    if (action === 'next') loadTrack(activeAudioIndex + 1, true);
    const trackButton = event.target.closest('[data-audio-index]');
    if (trackButton) loadTrack(Number(trackButton.dataset.audioIndex), true);
  });
  audio.addEventListener('loadedmetadata', updateAudioUI);
  audio.addEventListener('timeupdate', updateAudioUI);
  audio.addEventListener('play', animateWave);
  audio.addEventListener('pause', () => { cancelAnimationFrame(audioFrame); updateAudioUI(); });
  audio.addEventListener('ended', () => { if (activeAudioIndex < audioQueue.length - 1) loadTrack(activeAudioIndex + 1, true); else updateAudioUI(); });
  audio.addEventListener('error', () => { status.textContent = 'ФАЙЛ НЕДОСТУПЕН'; });
  const seek = (event) => {
    const rect = wave.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    if (Number.isFinite(audio.duration)) audio.currentTime = ratio * audio.duration;
  };
  wave.addEventListener('click', seek);
  wave.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      if (Number.isFinite(audio.duration)) audio.currentTime = Math.max(0, Math.min(audio.duration, audio.currentTime + (event.key === 'ArrowRight' ? 5 : -5)));
    }
  });
  loadTrack(activeAudioIndex, false);
}

function initVideoPlayers() {
  document.querySelectorAll('[data-video-player]').forEach((player) => {
    const video = player.querySelector('video');
    const play = player.querySelector('.yt-play');
    const bigPlay = player.querySelector('.yt-big-play');
    const seek = player.querySelector('.yt-seek');
    const time = player.querySelector('.yt-time');
    const status = player.querySelector('.yt-status');
    const controls = player.querySelector('.yt-controls');
    let hideTimer;
    function update() {
      const dur = Number.isFinite(video.duration) ? video.duration : 0;
      seek.value = dur ? String(Math.round(video.currentTime / dur * 1000)) : '0';
      time.textContent = `${formatTime(video.currentTime)} / ${formatTime(dur)}`;
      play.textContent = video.paused ? '▶' : 'Ⅱ';
      play.setAttribute('aria-label', video.paused ? 'Воспроизвести' : 'Пауза');
      status.textContent = video.paused ? 'Пауза' : 'Воспроизведение';
      player.classList.toggle('is-playing', !video.paused);
    }
    function flashAction() {
      bigPlay.textContent = video.paused ? '▶' : 'Ⅱ';
      bigPlay.classList.add('show');
      clearTimeout(bigPlay._timer);
      bigPlay._timer = setTimeout(() => bigPlay.classList.remove('show'), 580);
    }
    function showControls() {
      player.classList.remove('controls-hidden');
      clearTimeout(hideTimer);
      if (!video.paused) hideTimer = setTimeout(() => player.classList.add('controls-hidden'), 5000);
    }
    function toggle() {
      if (video.paused) video.play().catch(() => { status.textContent = 'Не удалось воспроизвести'; });
      else video.pause();
      flashAction();
    }
    play.addEventListener('click', toggle);
    bigPlay.addEventListener('click', toggle);
    video.addEventListener('click', () => { showControls(); toggle(); });
    video.addEventListener('play', () => { update(); showControls(); });
    video.addEventListener('pause', () => { update(); showControls(); });
    video.addEventListener('timeupdate', update);
    video.addEventListener('loadedmetadata', update);
    video.addEventListener('ended', () => { update(); player.classList.remove('controls-hidden'); });
    seek.addEventListener('input', () => { if (Number.isFinite(video.duration)) video.currentTime = Number(seek.value) / 1000 * video.duration; });
    player.querySelector('.yt-back').addEventListener('click', () => { video.currentTime = Math.max(0, video.currentTime - 10); showControls(); });
    player.querySelector('.yt-forward').addEventListener('click', () => { video.currentTime = Math.min(video.duration || Infinity, video.currentTime + 10); showControls(); });
    player.querySelector('.yt-volume').addEventListener('input', (event) => { video.volume = Number(event.target.value); video.muted = video.volume === 0; });
    player.querySelector('.yt-speed').addEventListener('change', (event) => { video.playbackRate = Number(event.target.value); });
    player.querySelector('.yt-fullscreen').addEventListener('click', async () => {
      try { if (document.fullscreenElement) await document.exitFullscreen(); else if (player.requestFullscreen) await player.requestFullscreen(); else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen(); } catch (error) { console.warn('Полноэкранный режим недоступен:', error); }
    });
    player.querySelector('.yt-pip').addEventListener('click', async () => {
      try { if (document.pictureInPictureElement) await document.exitPictureInPicture(); else if (document.pictureInPictureEnabled && video.requestPictureInPicture) await video.requestPictureInPicture(); } catch (error) { console.warn('Картинка в картинке недоступна:', error); }
    });
    player.addEventListener('pointermove', showControls);
    player.addEventListener('pointerdown', showControls);
    player.addEventListener('keydown', (event) => {
      if (event.code === 'Space' && !['INPUT','SELECT','BUTTON'].includes(event.target.tagName)) { event.preventDefault(); toggle(); }
    });
    update();
  });
}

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

  renderMediaPlayers();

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
