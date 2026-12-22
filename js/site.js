import { firebaseConfig, FIREBASE_ENABLED } from './firebase.js';
const $=s=>document.querySelector(s);
const KEY='lemon-site-project-v1';
const defaults={pages:[{id:'home',title:'Главная',elements:[]}],media:[],memories:[],searchConfig:{placeholder:'Название, описание, тег…',fields:['title','description','tags','location'],types:['photo','video','memory','audio'],mode:'contains',tag:''}};
function load(){try{return {...defaults,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch{return structuredClone(defaults)}}
const data=load();
const menu=$('#mainNav');$('#menuToggle')?.addEventListener('click',()=>menu.classList.toggle('open'));
$('#mainNav')?.addEventListener('click',e=>{if(e.target.closest('a'))menu.classList.remove('open')});
$('#themeToggle')?.addEventListener('click',()=>{const t=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=t;localStorage.setItem('lemon-theme',t)});
const savedTheme=localStorage.getItem('lemon-theme');if(savedTheme)document.documentElement.dataset.theme=savedTheme;
const config=data.searchConfig||defaults.searchConfig;
const records=[...(data.media||[]).map(x=>({...x,type:x.type||x.mediaType||'photo'})),...(data.memories||[]).map(x=>({...x,type:'memory'}))];
const search=$('#siteSearch'),type=$('#searchType'),results=$('#searchResults');
if(search){search.placeholder=config.placeholder||search.placeholder;const opts=[...type.options];opts.forEach(o=>{if(o.value!=='all'&&!config.types.includes(o.value))o.hidden=true});
function run(){const q=search.value.trim().toLocaleLowerCase('ru');const t=type.value;if(!q){results.innerHTML='';return}const fields=config.fields||['title','description','tags','location'];const found=records.filter(r=>(t==='all'?config.types.includes(r.type):r.type===t)&&fields.some(f=>{let v=r[f];if(Array.isArray(v))v=v.join(' ');v=String(v??'').toLocaleLowerCase('ru');return config.mode==='exact'?v===q:config.mode==='starts'?v.startsWith(q):v.includes(q)})&&(!config.tag||(r.tags||[]).includes(config.tag)));results.innerHTML=found.length?found.slice(0,12).map(r=>`<div class="search-result"><strong>${esc(r.title||'Без названия')}</strong><span>${esc(label(r.type))} · ${esc((r.tags||[]).join(', '))}</span></div>`).join(''):'<div class="search-result"><strong>Ничего не найдено</strong><span>Попробуй изменить запрос или фильтр.</span></div>'}
search.addEventListener('input',run);type.addEventListener('change',run);$('#searchClear').addEventListener('click',()=>{search.value='';run();search.focus()});}
function label(t){return ({photo:'Фото',video:'Видео',memory:'Воспоминание',audio:'Аудио'})[t]||'Материал'}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
const grid=$('#galleryGrid');const photos=(data.media||[]).filter(x=>x.type==='photo');if(photos.length&&grid){grid.innerHTML=photos.slice(0,9).map((p,i)=>`<article class="gallery-card"><div class="media-thumb" style="height:${i===0?310:255}px;border-radius:22px;overflow:hidden;background:var(--surface)"><img src="${p.url}" alt="${esc(p.title)}" style="width:100%;height:100%;object-fit:cover"></div><div class="card-meta"><strong>${esc(p.title||'Без названия')}</strong><span>${esc(p.description||'')}</span></div></article>`).join('')}
const videos=(data.media||[]).filter(x=>x.type==='video');if(videos.length){const target=$('#videos .media-panel');target.innerHTML=videos.slice(0,3).map(v=>`<div class="media-icon">▶</div><div><strong>${esc(v.title||'Видео')}</strong><span>${esc(v.description||'')}</span></div>`).join('')}
const mems=data.memories||[];if(mems.length){const box=$('.memory-empty');box.innerHTML=mems.slice(0,4).map(m=>`<article style="padding:12px;border-bottom:1px solid var(--card-border)"><h3>${esc(m.title)}</h3><p>${esc(m.description||'')} · ${esc(m.date||'')}</p><span class="muted small">${esc((m.tags||[]).join(' · '))}</span></article>`).join('')}
const dlg=$('#mediaDialog');$('#dialogClose')?.addEventListener('click',()=>dlg.close());
// Public read-only hydration: visitors can load the owner's published Firestore project.
if(FIREBASE_ENABLED){(async()=>{try{const [{initializeApp,getApps},{getFirestore,doc,getDoc}]=await Promise.all([import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js')]);const app=getApps().length?getApps()[0]:initializeApp(firebaseConfig);const snap=await getDoc(doc(getFirestore(app),'siteData','main'));if(snap.exists()&&snap.data().project){const remote=JSON.stringify(snap.data().project);if(localStorage.getItem(KEY)!==remote){localStorage.setItem(KEY,remote);location.reload()}}}catch(err){/* Public site remains usable with its local/default content. */}})()}

// Hidden editor entry: ↑, ↓, ←, →, A, B within 3 seconds total.
const EDITOR_SEQUENCE = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyA', 'KeyB'];
const EDITOR_SEQUENCE_TIMEOUT = 3000;
let editorSequenceIndex = 0;
let editorSequenceStartedAt = 0;

function resetEditorSequence() {
  editorSequenceIndex = 0;
  editorSequenceStartedAt = 0;
}

document.addEventListener('keydown', (event) => {
  // Don't intercept typing in fields or key combinations used by the browser.
  const target = event.target;
  if (event.repeat) return;
  if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) {
    resetEditorSequence();
    return;
  }
  if (event.altKey || event.ctrlKey || event.metaKey) {
    resetEditorSequence();
    return;
  }

  const now = performance.now();
  if (editorSequenceIndex > 0 && now - editorSequenceStartedAt > EDITOR_SEQUENCE_TIMEOUT) {
    resetEditorSequence();
  }

  const expectedCode = EDITOR_SEQUENCE[editorSequenceIndex];
  if (event.code === expectedCode) {
    if (editorSequenceIndex === 0) editorSequenceStartedAt = now;
    if (event.code.startsWith('Arrow')) event.preventDefault();
    editorSequenceIndex += 1;

    if (editorSequenceIndex === EDITOR_SEQUENCE.length) {
      resetEditorSequence();
      window.location.assign(new URL('editor.html', window.location.href).href);
    }
    return;
  }

  // A fresh ↑ starts the sequence again after any incorrect key.
  if (event.code === EDITOR_SEQUENCE[0]) {
    editorSequenceIndex = 1;
    editorSequenceStartedAt = now;
    event.preventDefault();
  } else {
    resetEditorSequence();
  }
});
