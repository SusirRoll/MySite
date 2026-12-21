function icon(name) { return `<i class="icon-${name}" aria-hidden="true"></i>`; }
function safeText(value) { return String(value ?? '').replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])); }
function colorToHex(value, fallback) {
  if (!value) return fallback;
  const match = String(value).match(/^#[0-9a-f]{6}$/i);
  return match ? match[0] : fallback;
}

export class SiteEditor {
  constructor({ getPages, getCurrentPageId, navigate, render, notify, savePage, saveAllPages, removePage, signOut, defaultPages }) {
    this.getPages = getPages;
    this.getCurrentPageId = getCurrentPageId;
    this.navigate = navigate;
    this.render = render;
    this.notify = notify;
    this.savePage = savePage;
    this.saveAllPages = saveAllPages;
    this.removePage = removePage;
    this.signOut = signOut;
    this.defaultPages = defaultPages;
    this.active = false;
    this.selectedId = null;
    this.dragState = null;
    this.icons = [];
    this.iconsLoaded = false;
    this.chromeReady = false;
    this.onCanvasPointerDown = this.onCanvasPointerDown.bind(this);
    this.onCanvasDoubleClick = this.onCanvasDoubleClick.bind(this);
    this.onCanvasClick = this.onCanvasClick.bind(this);
    document.addEventListener('keydown', (event) => this.onKeyboard(event));
  }

  get currentPage() { return this.getPages().find((page) => page.id === this.getCurrentPageId()) || null; }
  get selectedElement() { return this.currentPage?.elements?.find((item) => item.id === this.selectedId) || null; }

  activate() {
    this.active = true;
    this.ensureChrome();
    document.body.classList.add('editor-active');
    this.chrome.hidden = false;
    this.sidebar.hidden = false;
    this.updatePageList();
    this.decorateCanvas();
    this.notify('Режим редактирования включён. Изменения сохраните в Firebase.', 'success');
  }

  async deactivate() {
    this.active = false;
    this.selectedId = null;
    document.body.classList.remove('editor-active');
    if (this.chrome) this.chrome.hidden = true;
    if (this.sidebar) this.sidebar.hidden = true;
    this.render();
    try { await this.signOut?.(); } catch (_) { /* Ignore sign-out UI noise. */ }
  }

  ensureChrome() {
    if (this.chromeReady) return;
    this.chrome = document.createElement('div');
    this.chrome.className = 'editor-toolbar';
    this.chrome.hidden = true;
    this.chrome.innerHTML = `
      <div class="tool-group">
        <button type="button" data-add="text" title="Добавить текст">${icon('type')} Текст</button>
        <button type="button" data-add="button" title="Добавить кнопку">${icon('mouse-pointer-click')} Кнопка</button>
        <button type="button" data-add="card" title="Добавить карточку">${icon('square')} Карточка</button>
        <button type="button" data-add="buttonRow" title="Добавить ряд кнопок">${icon('columns-2')} Ряд</button>
        <button type="button" data-add="icon" title="Добавить иконку">${icon('shapes')} Значок</button>
        <button type="button" data-add="image" title="Добавить изображение">${icon('image-plus')} Фото</button>
        <button type="button" data-action="icons" title="Выбрать иконку для элемента">${icon('shapes')} Иконка</button>
      </div>
      <div class="tool-group">
        <span class="tool-label">Шрифт</span>
        <select id="editorFont" aria-label="Шрифт"><option value="Inter">Inter</option><option value="Arial">Arial</option><option value="Georgia">Georgia</option><option value="monospace">Monospace</option></select>
        <input id="editorFontSize" type="number" min="8" max="120" value="18" aria-label="Размер шрифта">
        <input id="editorColor" type="color" value="#eaecef" title="Цвет текста" aria-label="Цвет текста">
        <input id="editorBackground" type="color" value="#1e2329" title="Цвет фона" aria-label="Цвет фона">
        <button type="button" data-format="bold" title="Жирный">${icon('bold')}</button>
        <button type="button" data-format="italic" title="Курсив">${icon('italic')}</button>
        <select id="editorAlign" aria-label="Выравнивание"><option value="left">Слева</option><option value="center">По центру</option><option value="right">Справа</option></select>
      </div>
      <div class="tool-group">
        <button type="button" data-action="link" title="Добавить ссылку">${icon('link')}</button>
        <button type="button" data-action="front" title="На передний план">${icon('layers')}</button>
        <button type="button" data-action="back" title="На задний план">${icon('layers-2')}</button>
        <button type="button" data-action="delete" class="danger-tool" title="Удалить элемент">${icon('trash')}</button>
      </div>
      <div class="tool-group">
        <button type="button" data-action="save" class="primary-tool">${icon('save')} Сохранить</button>
        <button type="button" data-action="exit">Выйти</button>
      </div>`;

    this.sidebar = document.createElement('aside');
    this.sidebar.className = 'editor-sidebar';
    this.sidebar.hidden = true;
    this.sidebar.innerHTML = `
      <div class="editor-sidebar-title"><span>СТРАНИЦЫ</span><span>${icon('panels-top-left')}</span></div>
      <div class="editor-page-list" id="editorPageList"></div>
      <div class="editor-sidebar-actions">
        <button type="button" data-action="new-page">${icon('plus')} Новая</button>
        <button type="button" data-action="publish">${icon('cloud-upload')} Демо</button>
      </div>
      <div class="editor-sidebar-note">Выберите элемент на холсте, чтобы переместить его, изменить размер или отредактировать содержимое двойным щелчком.</div>`;

    this.iconDialog = document.createElement('div');
    this.iconDialog.className = 'icon-picker-dialog';
    this.iconDialog.hidden = true;
    this.iconDialog.innerHTML = `
      <div class="icon-picker-panel" role="dialog" aria-modal="true" aria-label="Галерея иконок">
        <div class="icon-picker-header"><h3>Галерея иконок Lucide</h3><button type="button" data-action="close-icons" aria-label="Закрыть">${icon('x')}</button></div>
        <input class="icon-picker-search" id="iconPickerSearch" type="search" placeholder="Поиск иконки… например, arrow, home, mail">
        <div class="icon-picker-grid" id="iconPickerGrid"></div>
      </div>`;

    document.body.append(this.chrome, this.sidebar, this.iconDialog);
    this.canvasElements = document.getElementById('canvasElements');
    this.canvasElements?.addEventListener('pointerdown', this.onCanvasPointerDown);
    this.canvasElements?.addEventListener('dblclick', this.onCanvasDoubleClick);
    this.canvasElements?.addEventListener('click', this.onCanvasClick);
    this.chrome.addEventListener('click', (event) => this.onChromeClick(event));
    this.sidebar.addEventListener('click', (event) => this.onSidebarClick(event));
    this.chrome.addEventListener('change', (event) => this.onInspectorChange(event));
    this.chrome.addEventListener('input', (event) => this.onInspectorChange(event));
    this.iconDialog.addEventListener('click', (event) => this.onIconDialogClick(event));
    document.getElementById('iconPickerSearch').addEventListener('input', () => this.renderIconGrid());
    this.chromeReady = true;
  }

  onKeyboard(event) {
    if (!this.active || event.key !== 'Escape') return;
    if (!this.iconDialog.hidden) this.iconDialog.hidden = true;
    else if (this.selectedId) this.select(null);
  }

  updatePageList() {
    if (!this.sidebar) return;
    const container = this.sidebar.querySelector('#editorPageList');
    const pages = [...this.getPages()].sort((a,b) => (a.order ?? 0) - (b.order ?? 0));
    container.innerHTML = pages.map((page, index) => `
      <div class="editor-page-item ${page.id === this.getCurrentPageId() ? 'active' : ''}" data-page="${safeText(page.id)}">
        <span class="editor-page-number">${String(index + 1).padStart(2,'0')}</span>
        <span class="editor-page-name">${safeText(page.title || page.id)}</span>
        <span class="editor-page-actions">
          <button type="button" data-page-action="rename" data-page-id="${safeText(page.id)}" title="Переименовать">${icon('pencil')}</button>
          <button type="button" data-page-action="delete" data-page-id="${safeText(page.id)}" title="Удалить">${icon('x')}</button>
        </span>
      </div>`).join('');
  }

  decorateCanvas() {
    if (!this.active || !this.canvasElements) return;
    this.canvasElements.querySelectorAll('.canvas-element').forEach((node) => {
      node.classList.remove('editor-selected');
      node.removeAttribute('data-editor-label');
      node.querySelectorAll('.resize-handle').forEach((handle) => handle.remove());
      node.setAttribute('draggable', 'false');
      if (node.dataset.id === this.selectedId) {
        node.classList.add('editor-selected');
        const item = this.selectedElement;
        node.dataset.editorLabel = item?.type || 'Элемент';
        ['nw','ne','sw','se'].forEach((position) => {
          const handle = document.createElement('span');
          handle.className = `resize-handle ${position}`;
          handle.dataset.resize = position;
          node.append(handle);
        });
      }
    });
    this.updatePageList();
    this.updateInspector();
  }

  select(id) {
    this.selectedId = id;
    this.decorateCanvas();
  }

  onCanvasClick(event) {
    if (!this.active) return;
    const node = event.target.closest('.canvas-element');
    if (node) event.preventDefault();
  }

  onCanvasPointerDown(event) {
    if (!this.active || event.button !== 0) return;
    const node = event.target.closest('.canvas-element');
    if (!node) { this.select(null); return; }
    event.preventDefault();
    const item = this.currentPage?.elements?.find((entry) => entry.id === node.dataset.id);
    if (!item) return;
    this.select(item.id);
    const resizeHandle = event.target.closest('[data-resize]');
    this.dragState = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startLeft: Number(item.x || 0),
      startTop: Number(item.y || 0),
      startWidth: Number(item.w || node.offsetWidth || 180),
      startHeight: Number(item.h || node.offsetHeight || 50),
      mode: resizeHandle ? resizeHandle.dataset.resize : 'move',
      item, node
    };
    node.setPointerCapture?.(event.pointerId);
    const move = (moveEvent) => this.onDragMove(moveEvent);
    const end = (endEvent) => {
      if (endEvent.pointerId !== this.dragState?.pointerId) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      this.dragState = null;
      this.updateInspector();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  onDragMove(event) {
    const state = this.dragState;
    if (!state || event.pointerId !== state.pointerId) return;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (state.mode === 'move') {
      state.item.x = Math.max(0, Math.round(state.startLeft + dx));
      state.item.y = Math.max(0, Math.round(state.startTop + dy));
      // Snap to the center line of the 1200px design canvas.
      if (Math.abs((state.item.x + state.item.w / 2) - 600) < 6) state.item.x = Math.round(600 - state.item.w / 2);
      state.node.style.left = `${state.item.x}px`;
      state.node.style.top = `${state.item.y}px`;
    } else {
      const west = state.mode.includes('w');
      const north = state.mode.includes('n');
      const nextWidth = Math.max(48, Math.round(state.startWidth + (west ? -dx : dx)));
      const nextHeight = Math.max(28, Math.round(state.startHeight + (north ? -dy : dy)));
      state.item.w = nextWidth;
      state.item.h = nextHeight;
      if (west) {
        state.item.x = Math.max(0, Math.round(state.startLeft + state.startWidth - nextWidth));
        state.node.style.left = `${state.item.x}px`;
      }
      if (north) {
        state.item.y = Math.max(0, Math.round(state.startTop + state.startHeight - nextHeight));
        state.node.style.top = `${state.item.y}px`;
      }
      state.node.style.width = `${nextWidth}px`;
      state.node.style.height = `${nextHeight}px`;
    }
  }

  onCanvasDoubleClick(event) {
    if (!this.active) return;
    const node = event.target.closest('.canvas-element');
    if (!node) return;
    const item = this.currentPage?.elements?.find((entry) => entry.id === node.dataset.id);
    if (!item || !['text','button','badge','stat','card','contact'].includes(item.type)) return;
    const textNode = node.querySelector('[data-editable="true"]') || node;
    if (textNode.querySelector('.resize-handle')) return;
    textNode.contentEditable = 'true';
    textNode.classList.add('editor-editing-text');
    textNode.focus();
    const finish = () => {
      textNode.contentEditable = 'false';
      textNode.classList.remove('editor-editing-text');
      if (item.type === 'text') item.text = textNode.innerText.trim();
      else if (item.type === 'button' || item.type === 'badge') item.text = textNode.innerText.trim();
      else if (item.type === 'stat') item.value = textNode.innerText.trim();
      else if (item.type === 'card') item.title = textNode.innerText.trim();
      else if (item.type === 'contact') item.value = textNode.innerText.trim();
      textNode.removeEventListener('blur', finish);
      this.updateInspector();
    };
    textNode.addEventListener('blur', finish, { once: true });
  }

  onChromeClick(event) {
    const add = event.target.closest('[data-add]');
    if (add) { this.addElement(add.dataset.add); return; }
    const format = event.target.closest('[data-format]');
    if (format) { this.toggleFormat(format.dataset.format); return; }
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (!action) return;
    if (action === 'icons') this.openIconDialog();
    if (action === 'link') this.editLink();
    if (action === 'front') this.changeLayer(1);
    if (action === 'back') this.changeLayer(-1);
    if (action === 'delete') this.deleteSelected();
    if (action === 'save') this.saveCurrent();
    if (action === 'exit') this.deactivate();
  }

  onSidebarClick(event) {
    const pageAction = event.target.closest('[data-page-action]');
    if (pageAction) {
      event.stopPropagation();
      const pageId = pageAction.dataset.pageId;
      if (pageAction.dataset.pageAction === 'rename') this.renamePage(pageId);
      if (pageAction.dataset.pageAction === 'delete') this.deletePage(pageId);
      return;
    }
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action === 'new-page') this.createPage();
    if (action === 'publish') this.publishDefaults();
    const pageNode = event.target.closest('[data-page]');
    if (pageNode) {
      this.selectedId = null;
      this.navigate(pageNode.dataset.page);
      this.updatePageList();
    }
  }

  onInspectorChange(event) {
    const item = this.selectedElement;
    if (!item) return;
    const target = event.target;
    if (target.id === 'editorFont') item.fontFamily = target.value;
    if (target.id === 'editorFontSize') item.fontSize = Math.max(8, Math.min(120, Number(target.value || 18)));
    if (target.id === 'editorColor') item.color = target.value;
    if (target.id === 'editorBackground') item.bg = target.value;
    if (target.id === 'editorAlign') item.textAlign = target.value;
    this.updateElementStyles();
  }

  updateInspector() {
    if (!this.chrome) return;
    const item = this.selectedElement;
    const font = this.chrome.querySelector('#editorFont');
    const size = this.chrome.querySelector('#editorFontSize');
    const color = this.chrome.querySelector('#editorColor');
    const bg = this.chrome.querySelector('#editorBackground');
    const align = this.chrome.querySelector('#editorAlign');
    const controls = [font,size,color,bg,align];
    controls.forEach((control) => { if (control) control.disabled = !item; });
    if (!item) { size.value = '18'; color.value = '#eaecef'; bg.value = '#1e2329'; font.value = 'Inter'; align.value = 'left'; return; }
    font.value = ['Inter','Arial','Georgia','monospace'].includes(item.fontFamily) ? item.fontFamily : 'Inter';
    size.value = String(item.fontSize || 18);
    color.value = colorToHex(item.color, '#eaecef');
    bg.value = colorToHex(item.bg, '#1e2329');
    align.value = item.textAlign || 'left';
  }

  updateElementStyles() {
    const item = this.selectedElement;
    const node = this.canvasElements?.querySelector(`[data-id="${CSS.escape(item?.id || '')}"]`);
    if (!item || !node) return;
    const visual = node.querySelector('[data-visual="true"]') || node;
    visual.style.fontFamily = item.fontFamily || '';
    if (item.fontSize) visual.style.fontSize = `${item.fontSize}px`;
    if (item.color) visual.style.color = item.color;
    if (item.bg) visual.style.backgroundColor = item.bg;
    if (item.textAlign) visual.style.textAlign = item.textAlign;
  }

  addElement(type) {
    const page = this.currentPage;
    if (!page) return;
    page.elements ||= [];
    const count = page.elements.length;
    const id = `el-${Date.now()}-${Math.floor(Math.random()*1000)}`;
    const base = { id, x: 90 + (count % 4) * 28, y: 120 + (count % 7) * 24, w: 260, h: 60, zIndex: Math.max(1, ...page.elements.map((e) => Number(e.zIndex || 1))) + 1 };
    const additions = {
      text: { ...base, type:'text', text:'Новый текст', fontSize:24, fontWeight:600, color:'var(--text)' },
      button: { ...base, type:'button', text:'Новая кнопка', icon:'arrow-up-right', link:'#contacts', variant:'primary', w:190, h:46 },
      card: { ...base, type:'card', title:'Новая карточка', category:'КАТЕГОРИЯ', description:'Добавьте описание элемента.', icon:'layers', art:'art-slate', meta:'Проект · 2026', w:300, h:340 },
      buttonRow: { ...base, type:'buttonRow', w:430, h:48, items:[{text:'Основное действие',link:'#contacts',variant:'primary',icon:'arrow-up-right'},{text:'Подробнее',link:'#projects',variant:'secondary',icon:'layers'}] },
      icon: { ...base, type:'icon', icon:'sparkles', w:64, h:64 },
      image: { ...base, type:'image', src:'', alt:'Изображение', w:300, h:190 }
    };
    if (type === 'image') {
      const src = window.prompt('URL изображения (https://… или путь assets/…):');
      if (src === null) return;
      additions.image.src = src.trim();
    }
    page.elements.push(additions[type] || additions.text);
    this.selectedId = id;
    this.render();
    this.decorateCanvas();
    if (type === 'icon') this.openIconDialog();
  }

  toggleFormat(format) {
    const item = this.selectedElement;
    if (!item) return;
    if (format === 'bold') item.fontWeight = Number(item.fontWeight || 400) >= 600 ? 400 : 700;
    if (format === 'italic') item.fontStyle = item.fontStyle === 'italic' ? 'normal' : 'italic';
    const node = this.canvasElements.querySelector(`[data-id="${CSS.escape(item.id)}"]`);
    if (node) {
      const visual = node.querySelector('[data-visual="true"]') || node;
      visual.style.fontWeight = item.fontWeight || '';
      visual.style.fontStyle = item.fontStyle || '';
    }
  }

  editLink() {
    const item = this.selectedElement;
    if (!item) return;
    const value = window.prompt('Ссылка (например, #projects или https://example.com):', item.link || '#home');
    if (value !== null) {
      item.link = value.trim();
      this.render();
      this.decorateCanvas();
    }
  }

  changeLayer(direction) {
    const item = this.selectedElement;
    if (!item) return;
    const max = Math.max(1, ...this.currentPage.elements.map((element) => Number(element.zIndex || 1)));
    item.zIndex = direction > 0 ? max + 1 : Math.max(1, Number(item.zIndex || 1) - 1);
    this.render();
    this.decorateCanvas();
  }

  deleteSelected() {
    const page = this.currentPage;
    if (!page || !this.selectedId) return;
    page.elements = page.elements.filter((item) => item.id !== this.selectedId);
    this.selectedId = null;
    this.render();
    this.decorateCanvas();
  }

  async saveCurrent() {
    const page = this.currentPage;
    if (!page) return;
    try {
      await this.savePage(page);
      this.notify(`Страница «${page.title}» сохранена в Firebase.`, 'success');
    } catch (error) {
      this.notify(`Не удалось сохранить: ${error.message || error}`, 'error');
    }
  }

  async publishDefaults() {
    if (!window.confirm('Загрузить стартовые страницы в Firestore? Уже существующие страницы с такими ID будут обновлены.')) return;
    try {
      await this.saveAllPages(this.defaultPages());
      this.notify('Стартовые страницы опубликованы в Firebase.', 'success');
    } catch (error) {
      this.notify(`Публикация не выполнена: ${error.message || error}`, 'error');
    }
  }

  createPage() {
    const title = window.prompt('Название новой страницы:');
    if (!title?.trim()) return;
    let id = window.prompt('ID страницы для ссылки (латиницей, например services):', title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''));
    if (!id) return;
    id = id.toLowerCase().replace(/[^a-z0-9-]/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'');
    if (!id) { this.notify('Укажите корректный ID страницы.', 'error'); return; }
    if (this.getPages().some((page) => page.id === id)) { this.notify('Страница с таким ID уже существует.', 'error'); return; }
    const page = { id, title: title.trim(), order: this.getPages().length, background:'', canvasHeight:760, elements:[
      { id:`${id}-title`, type:'text', text:title.trim(), x:80, y:100, w:650, h:90, fontSize:56, fontWeight:700, color:'var(--text)', zIndex:2 },
      { id:`${id}-copy`, type:'text', text:'Добавьте содержимое этой страницы в редакторе.', x:82, y:220, w:580, h:70, fontSize:15, color:'var(--muted-strong)', className:'body-copy', zIndex:2 }
    ] };
    this.getPages().push(page);
    this.selectedId = null;
    this.navigate(id);
    this.updatePageList();
    this.notify('Новая страница создана. Не забудьте сохранить её в Firebase.', 'success');
  }

  renamePage(pageId) {
    const page = this.getPages().find((item) => item.id === pageId);
    if (!page) return;
    const title = window.prompt('Новое название страницы:', page.title || page.id);
    if (title?.trim()) { page.title = title.trim(); this.updatePageList(); this.render(); }
  }

  async deletePage(pageId) {
    if (pageId === 'home') { this.notify('Главную страницу удалить нельзя.', 'error'); return; }
    if (!window.confirm(`Удалить страницу «${pageId}»?`)) return;
    const pages = this.getPages();
    const index = pages.findIndex((item) => item.id === pageId);
    if (index < 0) return;
    pages.splice(index, 1);
    try { await this.removePage(pageId); } catch (error) { this.notify(`Удалено локально, но Firebase не обновлён: ${error.message || error}`, 'error'); }
    if (this.getCurrentPageId() === pageId) this.navigate('home');
    this.updatePageList();
    this.render();
  }

  async openIconDialog() {
    if (!this.selectedElement) { this.notify('Сначала выберите элемент на холсте.', 'error'); return; }
    this.iconDialog.hidden = false;
    if (!this.iconsLoaded) {
      try {
        const response = await fetch('assets/icons/icons-index.json');
        if (!response.ok) throw new Error('Не удалось загрузить список иконок');
        this.icons = await response.json();
        this.iconsLoaded = true;
      } catch (error) {
        this.notify(error.message, 'error');
        return;
      }
    }
    this.renderIconGrid();
    this.iconDialog.querySelector('#iconPickerSearch').focus();
  }

  renderIconGrid() {
    if (!this.iconsLoaded) return;
    const search = (this.iconDialog.querySelector('#iconPickerSearch').value || '').trim().toLowerCase();
    const filtered = this.icons.filter((name) => name.includes(search)).slice(0, 112);
    const grid = this.iconDialog.querySelector('#iconPickerGrid');
    grid.innerHTML = filtered.map((name) => `
      <button class="icon-picker-item" type="button" data-icon-name="${safeText(name)}" title="${safeText(name)}">
        <img src="assets/icons/${safeText(name)}.svg" alt="" loading="lazy"><span>${safeText(name)}</span>
      </button>`).join('') || '<p class="editor-empty-selection">Ничего не найдено.</p>';
  }

  onIconDialogClick(event) {
    if (event.target === this.iconDialog || event.target.closest('[data-action="close-icons"]')) { this.iconDialog.hidden = true; return; }
    const button = event.target.closest('[data-icon-name]');
    if (!button) return;
    const item = this.selectedElement;
    if (!item) return;
    item.icon = button.dataset.iconName;
    this.iconDialog.hidden = true;
    this.render();
    this.decorateCanvas();
  }
}
