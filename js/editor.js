const icon = (name) => `<i class="icon-${name}" aria-hidden="true"></i>`;
const esc = (value) => String(value ?? '').replace(/[&<>"']/g,(char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const clamp = (value,min,max) => Math.min(max,Math.max(min,Number(value)||0));
const uid = (prefix='el') => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`;
const fontChoices = ['Inter','Arial','Georgia','Times New Roman','Verdana','Trebuchet MS','Courier New','monospace','serif','sans-serif'];
const radiusChoices = [{label:'Острая',value:0},{label:'Мягкая',value:12},{label:'Карточка',value:24},{label:'Таблетка',value:999},{label:'Круглая',value:50}];

export class SiteEditor {
  constructor({ getPages, setPages, getCurrentPageId, navigate, render, notify, askConfirm, saveAllPages, removePage, uploadAsset, signOut, defaultPages }) {
    Object.assign(this,{getPages,setPages,getCurrentPageId,navigate,notify,askConfirm,saveAllPages,removePage,uploadAsset,signOut,defaultPages});
    this.renderSite = render;
    this.active = false;
    this.selectedId = null;
    this.dragState = null;
    this.icons = [];
    this.iconsLoaded = false;
    this.chromeReady = false;
    this.hasUnsavedChanges = false;
    this.saveTimer = null;
    this.autoSaving = false;
    this.changeVersion = 0;
    this.pendingUploadType = 'image';
    this.onCanvasPointerDown = this.onCanvasPointerDown.bind(this);
    this.onCanvasPointerMove = this.onCanvasPointerMove.bind(this);
    this.onCanvasPointerUp = this.onCanvasPointerUp.bind(this);
    this.onCanvasDoubleClick = this.onCanvasDoubleClick.bind(this);
  }
  get currentPage() { return this.getPages().find((page) => page.id === this.getCurrentPageId()) || null; }
  get selectedElement() { return this.currentPage?.elements?.find((item) => item.id === this.selectedId) || null; }

  ensureChrome() {
    if (this.chromeReady) return;
    this.layer = document.createElement('section');
    this.layer.className = 'editor-layer';
    this.layer.hidden = true;
    this.layer.innerHTML = `
      <header class="editor-topbar">
        <div class="editor-brand"><span class="editor-brand-mark">${icon('command')}</span><span>STUDIO<small>VISUAL EDITOR</small></span></div>
        <div class="editor-toolbar-groups">
          <div class="editor-tool-group" aria-label="Добавить элементы">
            <button type="button" data-add="text">${icon('type')} Текст</button>
            <button type="button" data-add="button">${icon('mouse-pointer-click')} Кнопка</button>
            <button type="button" data-add="buttonRow">${icon('columns-2')} Ряд</button>
            <button type="button" data-add="image">${icon('image-plus')} Фото</button>
            <button type="button" data-add="video">${icon('video')} Видео</button>
            <button type="button" data-add="document">${icon('file-text')} Документ</button>
            <button type="button" data-add="quote">${icon('quote')} Цитата</button>
            <button type="button" data-add="article">${icon('notebook-pen')} Статья</button>
            <button type="button" data-add="audio">${icon('audio-lines')} Аудио</button>
            <button type="button" data-add="gallery">${icon('images')} Галерея</button>
          </div>
          <div class="editor-tool-group">
            <button type="button" data-action="icons">${icon('shapes')} Иконки</button>
            <button type="button" data-action="center">${icon('align-center-horizontal')} По центру</button>
          </div>
          <div class="editor-tool-group">
            <button type="button" class="tool-primary" data-action="save">${icon('cloud-upload')} Сохранить</button>
            <button type="button" data-action="publish-demo">${icon('database')} Демо</button>
            <button type="button" class="tool-exit" data-action="exit">${icon('log-out')} Выйти</button>
          </div>
        </div>
      </header>
      <div class="editor-grid">
        <aside class="editor-pages-panel">
          <div class="editor-panel-head"><h3>СТРАНИЦЫ / СЛАЙДЫ</h3><span data-page-count>0</span></div>
          <div class="editor-page-list" id="editorPageList"></div>
          <div class="editor-page-actions">
            <button type="button" data-action="new-page">${icon('plus')} Новая страница</button>
            <button type="button" data-action="duplicate-page">${icon('copy')} Копировать</button>
            <button type="button" data-action="delete-page">${icon('trash-2')} Удалить</button>
          </div>
          <div class="editor-page-settings">
            <h4>НАСТРОЙКИ ХОЛСТА</h4>
            <div class="inspector-field"><label for="pageBackground">Фон / CSS-градиент</label><input id="pageBackground" type="text" placeholder="#1c1917 или linear-gradient(...)" data-page-prop="background"></div>
            <div class="inspector-field"><label for="pageHeight">Высота холста · px</label><input id="pageHeight" type="number" min="620" max="6000" step="20" value="1200" data-page-prop="canvasHeight"></div>
            <div class="inspector-field"><label for="pageTitle">Название страницы</label><input id="pageTitle" type="text" data-page-prop="title" placeholder="Название"></div>
          </div>
        </aside>
        <main class="editor-stage">
          <div class="editor-stage-head"><strong id="editorCurrentPage">Главная</strong><div class="editor-stage-controls"><span>МАСШТАБ</span><button type="button" data-action="zoom-out" aria-label="Уменьшить">−</button><button type="button" data-action="zoom-reset" aria-label="Сбросить масштаб">100%</button><button type="button" data-action="zoom-in" aria-label="Увеличить">+</button></div></div>
          <div class="editor-canvas-scroll" id="editorCanvasScroll"><div class="editor-canvas-host" id="editorCanvasHost"></div></div>
        </main>
        <aside class="editor-inspector">
          <div class="editor-panel-head"><h3>ИНСПЕКТОР</h3><span id="inspectorType">Свойства</span></div>
          <div id="inspectorContent"><div class="inspector-empty">Выберите объект на холсте, чтобы изменить его содержимое, стиль и расположение.</div></div>
        </aside>
      </div>
      <input class="editor-upload-input" id="editorFileInput" type="file">
      <div class="editor-icon-dialog" id="editorIconDialog" hidden>
        <div class="icon-picker-panel">
          <div class="icon-picker-head"><strong>Галерея SVG-иконок</strong><input id="iconPickerSearch" type="search" placeholder="Поиск иконки…"><button type="button" data-action="close-icons" aria-label="Закрыть">${icon('x')}</button></div>
          <div class="icon-picker-grid" id="iconPickerGrid"></div>
        </div>
      </div>`;
    document.body.append(this.layer);
    this.toolbar = this.layer.querySelector('.editor-toolbar-groups');
    this.pageList = this.layer.querySelector('#editorPageList');
    this.inspector = this.layer.querySelector('#inspectorContent');
    this.canvasHost = this.layer.querySelector('#editorCanvasHost');
    this.canvasScroll = this.layer.querySelector('#editorCanvasScroll');
    this.iconDialog = this.layer.querySelector('#editorIconDialog');
    this.fileInput = this.layer.querySelector('#editorFileInput');
    this.layer.addEventListener('click',(event) => this.handleClick(event));
    this.layer.addEventListener('change',(event) => this.handleChange(event));
    this.layer.addEventListener('dragstart',(event) => this.onPageDragStart(event));
    this.layer.addEventListener('dragover',(event) => this.onPageDragOver(event));
    this.layer.addEventListener('drop',(event) => this.onPageDrop(event));
    this.canvasHost.addEventListener('pointerdown',this.onCanvasPointerDown);
    this.canvasHost.addEventListener('pointermove',this.onCanvasPointerMove);
    this.canvasHost.addEventListener('pointerup',this.onCanvasPointerUp);
    this.canvasHost.addEventListener('pointercancel',this.onCanvasPointerUp);
    this.canvasHost.addEventListener('dblclick',this.onCanvasDoubleClick);
    this.fileInput.addEventListener('change',(event) => this.onFileInput(event));
    this.layer.querySelector('#iconPickerSearch').addEventListener('input',() => this.renderIconGrid());
    this.chromeReady = true;
  }

  activate() {
    this.ensureChrome();
    this.active = true;
    this.lastSavedPages = JSON.parse(JSON.stringify(this.getPages()));
    this.layer.hidden = false;
    document.body.classList.add('editor-active');
    const frame = document.querySelector('#canvasFrame');
    if (frame && frame.parentElement !== this.canvasHost) this.canvasHost.append(frame);
    this.updatePageList();
    this.decorateCanvas();
    this.updatePageSettings();
    this.buildInspector();
    this.notify('Редактор открыт. Выберите объект на холсте или добавьте новый блок.','success');
    requestAnimationFrame(() => this.resizeCanvas());
  }

  async deactivate() {
    window.clearTimeout(this.saveTimer); this.saveTimer = null;
    if (this.hasUnsavedChanges) {
      const save = await this.askConfirm('Есть несохранённые изменения. Сохранить их перед выходом?','Несохранённые изменения','Сохранить и выйти');
      if (save) {
        try { await this.saveAllPages(this.getPages()); this.hasUnsavedChanges = false; this.lastSavedPages = JSON.parse(JSON.stringify(this.getPages())); }
        catch (error) { this.notify(`Не удалось сохранить: ${error.message || error}`,'error'); return; }
      } else {
        const discard = await this.askConfirm('Несохранённые изменения будут потеряны. Выйти без сохранения?','Отменить изменения','Выйти без сохранения');
        if (!discard) return;
        if (this.lastSavedPages) this.setPages(JSON.parse(JSON.stringify(this.lastSavedPages)));
        this.hasUnsavedChanges = false;
      }
    }
    this.active = false;
    this.selectedId = null;
    this.dragState = null;
    document.body.classList.remove('editor-active');
    const frame = document.querySelector('#canvasFrame');
    const shell = document.querySelector('#pageShell');
    const footer = document.querySelector('#pageFooter');
    if (frame && shell) shell.insertBefore(frame,footer || null);
    this.layer.hidden = true;
    this.render();
    this.signOut?.().catch?.(() => {});
  }

  changed(message = '') {
    this.hasUnsavedChanges = true;
    this.changeVersion += 1;
    if (message) this.notify(message,'success');
    const status = document.querySelector('#syncStatus');
    if (status && this.active) status.textContent = 'Изменения · автосохранение…';
    window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => this.autoSave(),1100);
  }
  async autoSave() {
    if (!this.active || !this.hasUnsavedChanges) return;
    if (this.autoSaving) {
      this.saveTimer = window.setTimeout(() => this.autoSave(),700);
      return;
    }
    this.autoSaving = true;
    const version = this.changeVersion;
    try {
      await this.saveAllPages(this.getPages());
      if (version === this.changeVersion) {
        this.hasUnsavedChanges = false;
        this.lastSavedPages = JSON.parse(JSON.stringify(this.getPages()));
        const status = document.querySelector('#syncStatus');
        if (status && this.active) status.textContent = 'Firebase · автосохранено';
      } else {
        this.saveTimer = window.setTimeout(() => this.autoSave(),450);
      }
    } catch (error) {
      const status = document.querySelector('#syncStatus');
      if (status && this.active) status.textContent = 'Не удалось сохранить · нажмите «Сохранить»';
      this.notify(`Автосохранение не удалось: ${error.message || error}`,'error');
    } finally {
      this.autoSaving = false;
      if (this.hasUnsavedChanges && !this.saveTimer && version !== this.changeVersion) this.saveTimer = window.setTimeout(() => this.autoSave(),450);
    }
  }
  updatePageList() {
    if (!this.pageList) return;
    const pages = this.getPages().slice().sort((a,b) => Number(a.order || 0)-Number(b.order || 0));
    this.pageList.innerHTML = pages.map((page) => {
      const bg = /^#[0-9a-f]{3,8}$/i.test(String(page.background || '')) ? page.background : 'var(--surface)';
      const previewItems = (page.elements || []).slice().sort((a,b) => Number(a.zIndex || 1)-Number(b.zIndex || 1)).slice(0,9).map((item) => {
        const color = /^#[0-9a-f]{3,8}$/i.test(String(item.bg || '')) ? item.bg : (/^#[0-9a-f]{3,8}$/i.test(String(item.color || '')) ? item.color : 'var(--accent-dark)');
        const x = Math.max(0,Math.min(96,Number(item.x || 0)/1120*100));
        const y = Math.max(0,Math.min(94,Number(item.y || 0)/Math.max(620,Number(page.canvasHeight || 900))*100));
        const w = Math.max(2,Math.min(100-x,Number(item.w || 80)/1120*100));
        const h = Math.max(3,Math.min(100-y,Number(item.h || 30)/Math.max(620,Number(page.canvasHeight || 900))*100));
        return `<i style="left:${x}%;top:${y}%;width:${w}%;height:${h}%;background:${color}"></i>`;
      }).join('');
      return `
      <div class="editor-page-card ${page.id === this.getCurrentPageId() ? 'active' : ''}" data-page-id="${esc(page.id)}" draggable="true" tabindex="0">
        <div class="editor-page-preview" style="background:${bg}"><div class="editor-preview-canvas">${previewItems}</div></div><strong>${esc(page.title || page.id)}</strong><small>#${esc(page.slug || page.id)}</small>
        <div class="editor-page-quick"><button type="button" data-page-action="rename" data-page-id="${esc(page.id)}" title="Переименовать">${icon('pencil')}</button><button type="button" data-page-action="duplicate" data-page-id="${esc(page.id)}" title="Копировать">${icon('copy')}</button></div>
      </div>`;
    }).join('');
    this.layer.querySelector('[data-page-count]').textContent = String(pages.length);
    this.layer.querySelector('#editorCurrentPage').textContent = this.currentPage?.title || 'Страница';
  }
  updatePageSettings() {
    const page = this.currentPage;
    if (!page || !this.layer) return;
    const bg = this.layer.querySelector('#pageBackground');
    bg.value = page.background || '';
    this.layer.querySelector('#pageHeight').value = page.canvasHeight || 900;
    this.layer.querySelector('#pageTitle').value = page.title || page.id;
  }
  decorateCanvas() {
    if (!this.active) return;
    const wrappers = this.canvasHost.querySelectorAll('.canvas-element');
    wrappers.forEach((wrapper) => {
      wrapper.classList.toggle('is-selected',wrapper.dataset.id === this.selectedId);
      wrapper.querySelectorAll('.resize-handle').forEach((handle) => handle.remove());
      if (wrapper.dataset.id !== this.selectedId) return;
      ['nw','n','ne','e','se','s','sw','w'].forEach((position) => {
        const handle = document.createElement('button');
        handle.type = 'button'; handle.className = `resize-handle ${position}`; handle.dataset.resize = position;
        handle.setAttribute('aria-label',`Изменить размер: ${position}`);
        wrapper.append(handle);
      });
    });
  }
  resizeCanvas() {
    const frame = this.canvasHost.querySelector('#canvasFrame');
    const canvas = this.canvasHost.querySelector('#siteCanvas');
    if (!frame || !canvas) return;
    const available = Math.max(260,this.canvasScroll.clientWidth - 36);
    const scale = Math.min(1,available / 1120);
    canvas.style.transform = `scale(${scale})`;
    frame.style.width = `${1120 * scale}px`;
    frame.style.height = `${Number(canvas.dataset.canvasHeight || 900) * scale}px`;
  }
  render() {
    this.renderPageNow();
    this.updatePageList();
    this.updatePageSettings();
    this.buildInspector();
  }
  renderPageNow() {
    this.renderSite();
  }

  field(label,prop,value,type='text',extra='') {
    const safeVal = esc(value ?? '');
    if (type === 'textarea') return `<div class="inspector-field"><label>${esc(label)}</label><textarea data-prop="${esc(prop)}" ${extra}>${safeVal}</textarea></div>`;
    if (type === 'select') return `<div class="inspector-field"><label>${esc(label)}</label><select data-prop="${esc(prop)}" ${extra}>${extra.includes('data-font-options') ? '' : ''}${value === undefined ? '' : ''}</select></div>`;
    return `<div class="inspector-field"><label>${esc(label)}</label><input type="${type}" data-prop="${esc(prop)}" value="${safeVal}" ${extra}></div>`;
  }
  selectField(label,prop,value,options) {
    return `<div class="inspector-field"><label>${esc(label)}</label><select data-prop="${esc(prop)}">${options.map((option) => `<option value="${esc(option.value)}" ${String(value)===String(option.value)?'selected':''}>${esc(option.label)}</option>`).join('')}</select></div>`;
  }
  buildInspector() {
    if (!this.inspector || !this.active) return;
    const item = this.selectedElement;
    if (!item) {
      this.inspector.innerHTML = `<div class="inspector-empty">Выберите объект на холсте, чтобы изменить его содержимое, шрифт, цвета, ссылки, геометрию и положение.</div>`;
      this.layer.querySelector('#inspectorType').textContent = 'Свойства';
      return;
    }
    const typeLabels = {text:'Текст',badge:'Метка',button:'Кнопка',buttonRow:'Ряд кнопок',image:'Фото',video:'Видео',document:'Документ',quote:'Цитата',article:'Статья',audio:'Аудио',gallery:'Галерея',stat:'Статистика',panel:'Панель',icon:'Иконка'};
    this.layer.querySelector('#inspectorType').textContent = typeLabels[item.type] || item.type;
    let html = '';
    const contentFields = {
      text:[['Текст','text','textarea']], badge:[['Текст метки','text','text']], button:[['Текст кнопки','text','text']],
      quote:[['Текст цитаты','text','textarea'],['Автор','author','text']],
      article:[['Заголовок','title','text'],['Метка','tag','text'],['Дата','date','text'],['Краткое описание','excerpt','textarea'],['Основной текст','body','textarea'],['Обложка URL','cover','text']],
      image:[['URL изображения','src','text'],['Описание изображения','alt','text']],
      video:[['Название видео','title','text'],['YouTube / MP4 URL','src','text']],
      audio:[['Название трека','title','text'],['Исполнитель','artist','text'],['URL аудио','src','text'],['Обложка URL','cover','text']],
      document:[['Название файла','title','text'],['URL документа','url','text']],
      stat:[['Значение','value','text'],['Подпись','label','text']],
      panel:[['Надпись сверху','label','text'],['Заголовок','title','text'],['Описание','description','textarea']],
      badge:[['Текст метки','text','text']],
      gallery:[['Заголовок галереи','title','text']]
    };
    const fields = contentFields[item.type] || [];
    if (fields.length || item.type === 'buttonRow') {
      html += `<section class="inspector-section"><h4>Содержимое</h4>`;
      for (const [label,prop,type] of fields) html += this.field(label,prop,item[prop],type);
      if (item.type === 'buttonRow') {
        (item.items || []).forEach((button,index) => {
          html += `<div class="inspector-row"><div class="inspector-field"><label>Кнопка ${index+1}</label><input data-prop="items.${index}.text" value="${esc(button.text)}"></div><div class="inspector-field"><label>Ссылка</label><input data-prop="items.${index}.link" value="${esc(button.link)}"></div></div>`;
        });
      }
      if (item.type === 'document') html += this.selectField('Режим отображения','mode',item.mode || 'card',[{value:'card',label:'Карточка для скачивания'},{value:'preview',label:'Предпросмотр PDF'}]);
      if (item.type === 'image') html += this.selectField('Обрезка изображения','objectFit',item.objectFit || 'cover',[{value:'cover',label:'Заполнить блок'},{value:'contain',label:'Вписать целиком'}]);
      if (item.type === 'gallery') {
        html += `<p class="inspector-label">Фотографий: ${(item.items || []).length}</p><button class="inspector-button" type="button" data-action="add-gallery-images">${icon('images')} Добавить фотографии</button>`;
      }
      if (item.type === 'article') {
        html += `<button class="inspector-button" type="button" data-action="upload-article-cover">${icon('image-up')} Загрузить обложку в Storage</button>`;
      }
      html += `</section>`;
    }
    if (['text','button','buttonRow','image','article'].includes(item.type)) {
      html += `<section class="inspector-section"><h4>Ссылки</h4>`;
      if (item.type !== 'buttonRow') {
        const linkType = item.linkType || (String(item.link || '').startsWith('#')?'internal':'external');
        html += this.selectField('Тип ссылки','linkType',linkType,[{value:'internal',label:'Страница сайта'},{value:'external',label:'Внешняя ссылка / Якорь'}]);
        if (linkType === 'internal') {
          const pageOptions = this.getPages().map((page) => ({value:`#${page.slug || page.id}`,label:page.title || page.id}));
          html += this.selectField('Страница сайта','link',item.link || '#home',pageOptions);
        } else html += this.field('Внешняя ссылка / якорь','link',item.link || '', 'text','placeholder="https://… / mailto: / tel: / #section"');
        html += `<label class="inspector-check"><input type="checkbox" data-prop="openInNewTab" ${item.openInNewTab?'checked':''}> Открывать в новой вкладке</label>`;
      }
      html += `</section>`;
    }
    html += `<section class="inspector-section"><h4>Типографика</h4><div class="inspector-field"><label>Шрифт</label><select data-prop="fontFamily">${fontChoices.map((font) => `<option value="${esc(font)}" style="font-family:${esc(font)}" ${(item.fontFamily||'Inter')===font?'selected':''}>${esc(font)}</option>`).join('')}</select></div><div class="inspector-row"><div class="inspector-field"><label>Размер · px</label><input type="number" min="6" max="180" data-prop="fontSize" value="${esc(item.fontSize || 16)}"></div><div class="inspector-field"><label>Насыщенность</label><select data-prop="fontWeight">${[300,400,500,600,700,750,800,900].map((v)=>`<option value="${v}" ${Number(item.fontWeight||400)===v?'selected':''}>${v}</option>`).join('')}</select></div></div><div class="inspector-row"><div class="inspector-field"><label>Межстрочный</label><input type="number" min=".7" max="3" step=".05" data-prop="lineHeight" value="${esc(item.lineHeight || 1.3)}"></div>${this.selectField('Выравнивание','textAlign',item.textAlign||'left',[{value:'left',label:'Слева'},{value:'center',label:'По центру'},{value:'right',label:'Справа'},{value:'justify',label:'По ширине'}])}</div><div class="inspector-row"><label class="inspector-check"><input type="checkbox" data-prop="fontItalic" ${item.fontStyle==='italic'?'checked':''}> Курсив</label><label class="inspector-check"><input type="checkbox" data-prop="fontUnderline" ${item.textDecoration==='underline'?'checked':''}> Подчёркивание</label></div></section>`;
    html += `<section class="inspector-section"><h4>Цвета и оформление</h4><div class="inspector-row"><div class="inspector-field"><label>Цвет текста</label><input type="color" data-prop="color" value="${this.colorValue(item.color,'#1c1917')}"></div><div class="inspector-field"><label>Фон блока</label><input type="color" data-prop="bg" value="${this.colorValue(item.bg,'#f5f5f4')}"></div></div><div class="inspector-row"><div class="inspector-field"><label>Цвет акцента</label><input type="color" data-prop="accentColor" value="${this.colorValue(item.accentColor,'#a16207')}"></div><div class="inspector-field"><label>Цвет рамки</label><input type="color" data-prop="borderColor" value="${this.colorValue(item.borderColor,'#d6d3d1')}"></div></div><div class="inspector-field"><label>Форма блока</label><div class="inspector-chips">${radiusChoices.map((r)=>`<button type="button" data-radius="${r.value}">${r.label}</button>`).join('')}</div></div><div class="inspector-field"><label>Скругление · <span data-radius-value>${item.borderRadius ?? 18}px</span></label><input type="range" min="0" max="999" step="1" data-prop="borderRadius" value="${item.borderRadius ?? 18}"></div><div class="inspector-field"><label>Обводка</label><select data-prop="border"><option value="none" ${!item.border||item.border==='none'?'selected':''}>Без обводки</option><option value="1px solid var(--card-border)" ${item.border==='1px solid var(--card-border)'?'selected':''}>Тонкая</option><option value="2px solid var(--accent-dark)" ${item.border==='2px solid var(--accent-dark)'?'selected':''}>Акцентная</option></select></div><div class="inspector-field"><label>Тень · интенсивность</label><input type="range" min="0" max="5" data-prop="shadowLevel" value="${item.shadowLevel ?? (item.shadow ? 2 : 0)}"></div></section>`;
    if (['button','badge','icon'].includes(item.type)) html += `<section class="inspector-section"><h4>Иконка</h4><button type="button" class="inspector-button" data-action="icons">${icon('shapes')} Выбрать иконку</button><div class="inspector-field" style="margin-top:8px"><label>Имя иконки Lucide</label><input data-prop="icon" value="${esc(item.icon || '')}" placeholder="sparkles"></div></section>`;
    html += `<section class="inspector-section"><h4>Положение и размер · px</h4><div class="inspector-row"><div class="inspector-field"><label>X</label><input type="number" data-prop="x" value="${esc(item.x || 0)}"></div><div class="inspector-field"><label>Y</label><input type="number" data-prop="y" value="${esc(item.y || 0)}"></div></div><div class="inspector-row"><div class="inspector-field"><label>W</label><input type="number" min="10" data-prop="w" value="${esc(item.w || 220)}"></div><div class="inspector-field"><label>H</label><input type="number" min="10" data-prop="h" value="${esc(item.h || 60)}"></div></div><div class="inspector-actions"><button type="button" data-action="center-x">По центру X</button><button type="button" data-action="center-y">По центру Y</button><button type="button" data-action="front">На передний план</button><button type="button" data-action="forward">Выше</button><button type="button" data-action="backward">Ниже</button><button type="button" data-action="back">На задний план</button></div></section>`;
    html += `<section class="inspector-section"><div class="inspector-actions"><button type="button" data-action="duplicate-element">${icon('copy')} Дублировать</button><button type="button" data-action="delete-element">${icon('trash-2')} Удалить объект</button></div></section>`;
    this.inspector.innerHTML = html;
  }
  colorValue(value,fallback) { return /^#[0-9a-f]{6}$/i.test(String(value||'')) ? value : fallback; }

  setPath(object,path,value) {
    const parts = path.split('.');
    let target = object;
    for (let i=0;i<parts.length-1;i++) {
      const key = parts[i];
      if (target[key] == null) target[key] = /^\d+$/.test(parts[i+1]) ? [] : {};
      target = target[key];
    }
    target[parts.at(-1)] = value;
  }
  applyInspectorValue(input) {
    const item = this.selectedElement;
    if (!item) return;
    const prop = input.dataset.prop;
    if (!prop) return;
    let value;
    if (input.type === 'checkbox') {
      value = input.checked;
      if (prop === 'fontItalic') item.fontStyle = value ? 'italic' : 'normal';
      else if (prop === 'fontUnderline') item.textDecoration = value ? 'underline' : 'none';
      else item[prop] = value;
    } else if (input.type === 'number' || input.type === 'range') {
      value = Number(input.value);
      if (!Number.isFinite(value)) return;
      if (prop === 'shadowLevel') {
        item.shadowLevel = clamp(value,0,5);
        item.shadow = value ? `0 8px ${8 + value*5}px rgba(0,0,0,${(.06 + value*.035).toFixed(2)})` : 'none';
      } else this.setPath(item,prop,value);
    } else {
      value = input.value;
      this.setPath(item,prop,value);
    }
    if (prop === 'borderColor') item.border = `1px solid ${input.value}`;
    if (prop === 'linkType' && item.type !== 'buttonRow') {
      if (value === 'internal' && !String(item.link||'').startsWith('#')) item.link = '#home';
      if (value === 'external' && String(item.link||'').startsWith('#')) item.link = 'https://';
    }
    this.changed();
    this.render();
  }

  handleClick(event) {
    const actionButton = event.target.closest('[data-action]');
    const addButton = event.target.closest('[data-add]');
    const pageCard = event.target.closest('.editor-page-card');
    const pageAction = event.target.closest('[data-page-action]');
    const radius = event.target.closest('[data-radius]');
    const iconChoice = event.target.closest('[data-icon-name]');
    if (iconChoice) { this.chooseIcon(iconChoice.dataset.iconName); return; }
    if (radius) { const item = this.selectedElement; if (item) { item.borderRadius = Number(radius.dataset.radius); this.changed(); this.render(); } return; }
    if (addButton) { this.addByType(addButton.dataset.add); return; }
    if (pageAction) {
      event.stopPropagation();
      if (pageAction.dataset.pageAction === 'rename') this.renamePage(pageAction.dataset.pageId);
      if (pageAction.dataset.pageAction === 'duplicate') this.duplicatePage(pageAction.dataset.pageId);
      return;
    }
    if (actionButton) { this.runAction(actionButton.dataset.action); return; }
    if (pageCard) {
      const id = pageCard.dataset.pageId;
      if (id && id !== this.getCurrentPageId()) { this.selectedId = null; this.navigate(id); this.updatePageList(); this.buildInspector(); }
    }
  }
  handleChange(event) {
    const input = event.target;
    if (input.matches('[data-prop]')) { this.applyInspectorValue(input); return; }
    if (input.matches('[data-page-prop]')) {
      const page = this.currentPage; if (!page) return;
      const prop = input.dataset.pageProp;
      page[prop] = prop === 'canvasHeight' ? clamp(input.value,620,6000) : input.value;
      this.changed(); this.render(); return;
    }
    if (input === this.fileInput) return;
  }
  runAction(action) {
    const item = this.selectedElement;
    switch (action) {
      case 'save': this.save(); break;
      case 'publish-demo': this.publishDemo(); break;
      case 'exit': this.deactivate(); break;
      case 'new-page': this.createPage(); break;
      case 'duplicate-page': this.duplicatePage(this.getCurrentPageId()); break;
      case 'delete-page': this.deletePage(this.getCurrentPageId()); break;
      case 'icons': this.openIconDialog(); break;
      case 'close-icons': this.iconDialog.hidden = true; break;
      case 'center': if (item) { item.x = Math.round((1120-item.w)/2); this.changed(); this.render(); } break;
      case 'center-x': if (item) { item.x = Math.round((1120-item.w)/2); this.changed(); this.render(); } break;
      case 'center-y': if (item) { item.y = Math.round((Number(this.currentPage.canvasHeight||900)-item.h)/2); this.changed(); this.render(); } break;
      case 'front': if (item) { item.zIndex = Math.max(1,...this.currentPage.elements.map((entry)=>Number(entry.zIndex||1)))+1; this.changed(); this.render(); } break;
      case 'forward': if (item) { item.zIndex = Number(item.zIndex||1)+1; this.changed(); this.render(); } break;
      case 'backward': if (item) { item.zIndex = Math.max(0,Number(item.zIndex||1)-1); this.changed(); this.render(); } break;
      case 'back': if (item) { item.zIndex = Math.min(0,...this.currentPage.elements.filter((entry)=>entry.id!==item.id).map((entry)=>Number(entry.zIndex||1)))-1; this.changed(); this.render(); } break;
      case 'delete-element': if (item) this.deleteElement(item); break;
      case 'duplicate-element': if (item) this.duplicateElement(item); break;
      case 'add-gallery-images': this.pickFiles('gallery',true); break;
      case 'upload-article-cover': this.pickFiles('articleCover'); break;
      case 'zoom-out': this.changeZoom(-.1); break;
      case 'zoom-in': this.changeZoom(.1); break;
      case 'zoom-reset': this.setZoom(1); break;
    }
  }
  setZoom(value) {
    this.zoom = clamp(value,.35,1.3);
    const canvas = this.canvasHost.querySelector('#siteCanvas');
    const frame = this.canvasHost.querySelector('#canvasFrame');
    if (!canvas || !frame) return;
    const scale = Math.min(this.zoom,Math.max(.25,(this.canvasScroll.clientWidth-36)/1120));
    canvas.style.transform = `scale(${scale})`;
    frame.style.width = `${1120*scale}px`;
    frame.style.height = `${Number(canvas.dataset.canvasHeight||900)*scale}px`;
    this.layer.querySelector('[data-action="zoom-reset"]').textContent = `${Math.round(scale*100)}%`;
  }
  changeZoom(delta) { this.setZoom((this.zoom || 1)+delta); }

  addByType(type) {
    if (['image','document','audio','gallery'].includes(type)) { this.pickFiles(type,type==='gallery'); return; }
    if (type === 'video') {
      const url = window.prompt('Вставьте ссылку на YouTube или видео MP4. Нажмите Отмена, чтобы загрузить видеофайл.','');
      if (url === null) { this.pickFiles('video'); return; }
      this.addElement('video',{title:'Новое видео',src:url.trim(),w:460,h:270}); return;
    }
    const defaults = {
      text:{text:'Новый текстовый блок',fontSize:24,fontWeight:600,w:420,h:80},
      button:{text:'Новая кнопка',link:'#home',variant:'primary',icon:'arrow-up-right',w:190,h:48},
      buttonRow:{items:[{text:'Действие',link:'#home',variant:'primary',icon:'arrow-up-right'},{text:'Подробнее',link:'#about',variant:'secondary',icon:'info'}],w:420,h:52},
      quote:{text:'Текст цитаты',author:'Автор',fontSize:20,w:420,h:130},
      article:{title:'Новая статья',tag:'ЗАМЕТКА',date:new Date().toLocaleDateString('ru-RU'),excerpt:'Краткое описание статьи.',body:'Основной текст статьи. Добавьте здесь подробности.',w:350,h:360},
      icon:{icon:'sparkles',w:70,h:70},
      badge:{text:'НОВАЯ МЕТКА',icon:'sparkles',w:180,h:32},
      stat:{value:'100%',label:'Подпись',w:150,h:90},
      panel:{label:'НОВЫЙ БЛОК',title:'Заголовок',description:'Краткое описание',w:270,h:260}
    };
    this.addElement(type,defaults[type] || {});
  }
  addElement(type,properties={}) {
    const page = this.currentPage; if (!page) return;
    const offset = (page.elements.length % 8) * 18;
    const item = { id:uid(type),type,x:80+offset,y:120+offset,w:properties.w||280,h:properties.h||90,zIndex:Math.max(1,...page.elements.map((entry)=>Number(entry.zIndex||1)))+1,...properties };
    page.elements.push(item); this.selectedId = item.id; this.changed(); this.render();
    this.notify('Блок добавлен на холст.','success');
  }
  deleteElement(item) {
    this.currentPage.elements = this.currentPage.elements.filter((entry)=>entry.id!==item.id);
    this.selectedId = null; this.changed(); this.render();
  }
  duplicateElement(item) {
    const copy = JSON.parse(JSON.stringify(item)); copy.id = uid(item.type); copy.x = Number(item.x||0)+24; copy.y = Number(item.y||0)+24; copy.zIndex = Math.max(1,...this.currentPage.elements.map((entry)=>Number(entry.zIndex||1)))+1;
    this.currentPage.elements.push(copy); this.selectedId = copy.id; this.changed(); this.render();
  }
  async save() {
    window.clearTimeout(this.saveTimer); this.saveTimer = null;
    try {
      await this.saveAllPages(this.getPages());
      this.hasUnsavedChanges = false;
      this.lastSavedPages = JSON.parse(JSON.stringify(this.getPages()));
      const status = document.querySelector('#syncStatus'); if (status) status.textContent = 'Firebase · сохранено';
      this.notify('Все страницы сохранены в Firebase Firestore.','success');
    } catch (error) { this.notify(`Ошибка сохранения: ${error?.message || error}`,'error'); }
  }
  async publishDemo() {
    const ok = await this.askConfirm('Заменить текущий набор страниц демонстрационными данными и отправить их в Firebase?','Загрузить демо-страницы','Загрузить демо');
    if (!ok) return;
    const demo = this.defaultPages(); this.setPages(demo); this.selectedId = null;
    try { await this.saveAllPages(demo); this.hasUnsavedChanges = false; this.lastSavedPages = JSON.parse(JSON.stringify(demo)); this.render(); this.notify('Демонстрационные страницы опубликованы.','success'); }
    catch (error) { this.hasUnsavedChanges = true; this.render(); this.notify(`Демо загружено локально, но Firebase вернул ошибку: ${error.message || error}`,'error'); }
  }
  createPage() {
    const title = window.prompt('Название новой страницы:','Новая страница');
    if (!title?.trim()) return;
    const slugRaw = window.prompt('URL-идентификатор (латиницей):',title.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''));
    if (!slugRaw?.trim()) return;
    const id = slugRaw.trim().toLowerCase().replace(/[^a-z0-9-]+/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'');
    if (!id || this.getPages().some((page)=>page.id===id)) { this.notify('Укажите уникальный корректный ID страницы.','error'); return; }
    const page = { id,slug:id,title:title.trim(),order:this.getPages().length,background:'',canvasHeight:900,elements:[{id:uid('title'),type:'text',text:title.trim(),x:80,y:100,w:660,h:90,fontSize:56,fontWeight:750,color:'var(--text-main)',zIndex:2}] };
    this.getPages().push(page); this.selectedId = null; this.changed(); this.navigate(id); this.render();
  }
  renamePage(pageId) {
    const page = this.getPages().find((entry)=>entry.id===pageId); if (!page) return;
    const title = window.prompt('Новое название страницы:',page.title||page.id);
    if (title?.trim()) { page.title = title.trim(); this.changed(); this.render(); }
  }
  duplicatePage(pageId) {
    const source = this.getPages().find((entry)=>entry.id===pageId); if (!source) return;
    const idRaw = window.prompt('ID копии страницы:',`${source.id}-copy`); if (!idRaw?.trim()) return;
    const id = idRaw.trim().toLowerCase().replace(/[^a-z0-9-]+/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'');
    if (!id || this.getPages().some((entry)=>entry.id===id)) { this.notify('Такой ID уже существует или некорректен.','error'); return; }
    const copy = JSON.parse(JSON.stringify(source)); copy.id=id; copy.slug=id; copy.title=`${source.title} — копия`; copy.order=this.getPages().length; copy.elements.forEach((entry)=>entry.id=uid(entry.type));
    this.getPages().push(copy); this.changed(); this.navigate(id); this.render();
  }
  async deletePage(pageId) {
    if (pageId === 'home') { this.notify('Главную страницу удалить нельзя.','error'); return; }
    const page = this.getPages().find((entry)=>entry.id===pageId); if (!page) return;
    const ok = await this.askConfirm(`Удалить страницу «${page.title || pageId}»? Это действие нельзя отменить.`,'Удалить страницу','Удалить');
    if (!ok) return;
    const next = this.getPages().filter((entry)=>entry.id!==pageId); this.setPages(next); this.selectedId=null; this.changed();
    try { await this.removePage(pageId); } catch (error) { this.notify(`Страница удалена локально; Firebase: ${error.message || error}`,'error'); }
    if (this.getCurrentPageId()===pageId) this.navigate('home');
    this.render();
  }
  onPageDragStart(event) {
    const card = event.target.closest('.editor-page-card'); if (!card) return;
    this.dragPageId = card.dataset.pageId; event.dataTransfer.effectAllowed='move'; event.dataTransfer.setData('text/plain',this.dragPageId);
  }
  onPageDragOver(event) { if (event.target.closest('.editor-page-card')) { event.preventDefault(); event.dataTransfer.dropEffect='move'; } }
  onPageDrop(event) {
    const target = event.target.closest('.editor-page-card'); if (!target || !this.dragPageId) return;
    event.preventDefault(); const sourceId=this.dragPageId,targetId=target.dataset.pageId; this.dragPageId=null;
    const pages=this.getPages(); const from=pages.findIndex((p)=>p.id===sourceId),to=pages.findIndex((p)=>p.id===targetId);
    if (from<0||to<0||from===to) return;
    const [moved]=pages.splice(from,1); pages.splice(to,0,moved); pages.forEach((p,index)=>p.order=index); this.changed(); this.updatePageList(); this.notify('Порядок страниц изменён. Сохраните изменения.','success');
  }

  pickFiles(type,multiple=false) {
    this.pendingUploadType=type;
    const accepts = {image:'image/*',articleCover:'image/*',document:'.pdf,.doc,.docx,.zip,.txt,.ppt,.pptx,.xls,.xlsx',audio:'audio/*',video:'video/*',gallery:'image/*'};
    this.fileInput.accept=accepts[type] || '*/*'; this.fileInput.multiple=multiple; this.fileInput.value=''; this.fileInput.click();
  }
  async onFileInput(event) {
    const files=[...(event.target.files||[])]; if (!files.length) return;
    const type=this.pendingUploadType; const items=[];
    this.notify('Загружаем файлы в Firebase Storage…');
    for (const file of files) {
      try {
        const uploaded=await this.uploadAsset(file,this.currentPage?.id||'shared');
        items.push({...uploaded});
      } catch (error) {
        this.notify(`Не удалось загрузить «${file.name}»: ${error.message || error}`,'error');
        return;
      }
    }
    if (type==='gallery') {
      const gallery = this.selectedElement?.type==='gallery' ? this.selectedElement : null;
      if (gallery) gallery.items=[...(gallery.items||[]),...items.map((entry)=>({src:entry.url,caption:entry.name}))];
      else this.addElement('gallery',{title:'Новая галерея',items:items.map((entry)=>({src:entry.url,caption:entry.name})),w:470,h:350});
      this.changed(); this.render(); this.notify('Фотографии добавлены в галерею.','success'); return;
    }
    const entry=items[0];
    if (type==='image') this.addElement('image',{src:entry.url,storagePath:entry.path,alt:entry.name,w:360,h:260,borderRadius:18});
    if (type==='articleCover') { const article=this.selectedElement?.type==='article' ? this.selectedElement : null; if (!article) { this.notify('Выберите статью перед загрузкой обложки.','error'); return; } article.cover=entry.url; article.coverStoragePath=entry.path; this.changed(); this.render(); this.notify('Обложка статьи загружена.','success'); }
    if (type==='document') this.addElement('document',{title:entry.name,name:entry.name,url:entry.url,storagePath:entry.path,size:entry.size,fileType:entry.type,mode:'card',w:340,h:78});
    if (type==='audio') this.addElement('audio',{title:entry.name.replace(/\.[^.]+$/,''),artist:'Аудиофайл',src:entry.url,storagePath:entry.path,w:440,h:220});
    if (type==='video') this.addElement('video',{title:entry.name,src:entry.url,storagePath:entry.path,w:480,h:280});
  }

  async openIconDialog() {
    if (!this.selectedElement) { this.notify('Сначала выберите элемент на холсте.','error'); return; }
    this.iconDialog.hidden=false;
    if (!this.iconsLoaded) {
      try { const response=await fetch('assets/icons/icons-index.json'); if (!response.ok) throw new Error('Не удалось загрузить список SVG-иконок.'); this.icons=await response.json(); this.iconsLoaded=true; }
      catch (error) { this.notify(error.message,'error'); return; }
    }
    this.renderIconGrid(); this.layer.querySelector('#iconPickerSearch').focus();
  }
  renderIconGrid() {
    if (!this.iconsLoaded) return;
    const search=(this.layer.querySelector('#iconPickerSearch').value||'').trim().toLowerCase();
    const filtered=this.icons.filter((name)=>name.includes(search)).slice(0,180);
    const grid=this.layer.querySelector('#iconPickerGrid');
    grid.innerHTML=filtered.map((name)=>`<button class="icon-picker-item" type="button" data-icon-name="${esc(name)}" title="${esc(name)}"><img src="assets/icons/${esc(name)}.svg" alt="" loading="lazy"><span>${esc(name)}</span></button>`).join('') || '<p class="inspector-empty">Иконки не найдены.</p>';
  }
  chooseIcon(name) {
    const item=this.selectedElement; if (!item) return;
    item.icon=name; this.iconDialog.hidden=true; this.changed(); this.render();
  }

  onCanvasPointerDown(event) {
    if (!this.active) return;
    const handle=event.target.closest('[data-resize]');
    const wrapper=event.target.closest('.canvas-element');
    if (!wrapper) return;
    const item=this.currentPage?.elements?.find((entry)=>entry.id===wrapper.dataset.id); if (!item) return;
    this.selectedId=item.id; this.decorateCanvas(); this.buildInspector();
    if (event.target.closest('button,input,video,iframe') && !handle) { event.preventDefault(); return; }
    event.preventDefault();
    const canvas=this.canvasHost.querySelector('#siteCanvas');
    const scale=Number((canvas.style.transform.match(/scale\(([^)]+)\)/)||[])[1])||1;
    this.dragState={ id:item.id,mode:handle?'resize':'move',direction:handle?.dataset.resize||'',startX:event.clientX,startY:event.clientY,x:Number(item.x||0),y:Number(item.y||0),w:Number(item.w||220),h:Number(item.h||60),scale };
    this.canvasHost.setPointerCapture?.(event.pointerId);
  }
  snapPosition(item,x,y) {
    const page=this.currentPage; const threshold=6; const canvasWidth=1120; const canvasHeight=Number(page.canvasHeight||900); const lines=[];
    let nextX=x,nextY=y;
    const xTargets=[{value:canvasWidth/2-item.w/2,line:canvasWidth/2}];
    const yTargets=[{value:canvasHeight/2-item.h/2,line:canvasHeight/2}];
    page.elements.filter((entry)=>entry.id!==item.id).forEach((entry)=>{
      const ex=Number(entry.x||0),ey=Number(entry.y||0),ew=Number(entry.w||0),eh=Number(entry.h||0);
      xTargets.push({value:ex,line:ex},{value:ex+ew-item.w,line:ex+ew},{value:ex+ew/2-item.w/2,line:ex+ew/2});
      yTargets.push({value:ey,line:ey},{value:ey+eh-item.h,line:ey+eh},{value:ey+eh/2-item.h/2,line:ey+eh/2});
    });
    const bestX=xTargets.map((target)=>({...target,diff:Math.abs(target.value-x)})).sort((a,b)=>a.diff-b.diff)[0];
    const bestY=yTargets.map((target)=>({...target,diff:Math.abs(target.value-y)})).sort((a,b)=>a.diff-b.diff)[0];
    if (bestX?.diff<threshold) { nextX=bestX.value; lines.push({axis:'vertical',pos:bestX.line}); }
    if (bestY?.diff<threshold) { nextY=bestY.value; lines.push({axis:'horizontal',pos:bestY.line}); }
    return {x:Math.max(0,nextX),y:Math.max(0,nextY),lines};
  }
  onCanvasPointerMove(event) {
    const state=this.dragState; if (!state) return;
    const item=this.currentPage?.elements?.find((entry)=>entry.id===state.id); if (!item) return;
    const dx=(event.clientX-state.startX)/state.scale,dy=(event.clientY-state.startY)/state.scale;
    if (state.mode==='move') {
      const snap=this.snapPosition(item,state.x+dx,state.y+dy); item.x=snap.x; item.y=snap.y; this.drawSnapLines(snap.lines);
    } else {
      const dir=state.direction; let x=state.x,y=state.y,w=state.w,h=state.h;
      if (dir.includes('e')) w=Math.max(24,state.w+dx);
      if (dir.includes('s')) h=Math.max(24,state.h+dy);
      if (dir.includes('w')) { w=Math.max(24,state.w-dx); x=state.x+(state.w-w); }
      if (dir.includes('n')) { h=Math.max(24,state.h-dy); y=state.y+(state.h-h); }
      item.x=Math.max(0,x); item.y=Math.max(0,y); item.w=w; item.h=h; this.clearSnapLines();
    }
    const wrapper=this.canvasHost.querySelector(`.canvas-element[data-id="${CSS.escape(item.id)}"]`);
    if (wrapper) { wrapper.style.left=`${item.x}px`; wrapper.style.top=`${item.y}px`; wrapper.style.width=`${item.w}px`; wrapper.style.height=`${item.h}px`; }
  }
  onCanvasPointerUp() {
    if (!this.dragState) return;
    this.dragState=null; this.clearSnapLines(); this.changed(); this.buildInspector(); this.decorateCanvas();
  }
  drawSnapLines(lines) {
    this.clearSnapLines();
    const canvas=this.canvasHost.querySelector('#siteCanvas'); if (!canvas) return;
    lines.forEach((line)=>{
      const div=document.createElement('div'); div.className=`snap-line ${line.axis}`;
      if (line.axis==='vertical') div.style.left=`${line.pos}px`; else div.style.top=`${line.pos}px`;
      canvas.append(div);
    });
  }
  clearSnapLines() { this.canvasHost.querySelectorAll('.snap-line').forEach((line)=>line.remove()); }
  onCanvasDoubleClick(event) {
    const target=event.target.closest('[data-editable="true"]'); if (!target) return;
    const wrapper=target.closest('.canvas-element'); const item=this.currentPage?.elements?.find((entry)=>entry.id===wrapper?.dataset.id); if (!item) return;
    const field=target.dataset.field || 'text';
    target.setAttribute('contenteditable','true'); target.focus();
    const finish=() => {
      target.removeAttribute('contenteditable');
      if (field.startsWith('item-')) {
        const match=field.match(/^item-(\d+)-(.+)$/); if (match && item.items?.[Number(match[1])]) item.items[Number(match[1])][match[2]]=target.innerText.trim();
      } else item[field]=target.innerText.trim();
      this.changed(); this.buildInspector();
    };
    target.addEventListener('blur',finish,{once:true});
    target.addEventListener('keydown',(keyEvent)=>{ if (keyEvent.key==='Enter'&&(keyEvent.ctrlKey||keyEvent.metaKey)) { keyEvent.preventDefault(); target.blur(); } });
  }
}
