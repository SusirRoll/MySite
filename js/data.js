export const defaultPages = [
  {
    id: 'home', title: 'Главная', slug: 'home', order: 0, background: '', canvasHeight: 2080,
    elements: [
      { id:'home-kicker', type:'badge', text:'ПЕРСОНАЛЬНОЕ ПРОСТРАНСТВО · 2026', icon:'sparkles', x:76, y:64, w:310, h:34, zIndex:3 },
      { id:'home-title', type:'text', text:'Создаю опыт,\nкоторый хочется\nисследовать.', x:76, y:132, w:720, h:250, fontSize:68, fontWeight:750, lineHeight:1.02, color:'var(--text-main)', zIndex:2 },
      { id:'home-copy', type:'text', text:'Здесь живут проекты, идеи и материалы. Пространство, где дизайн встречается с технологиями, а сложное становится понятным.', x:80, y:420, w:570, h:88, fontSize:18, color:'var(--text-muted)', zIndex:2 },
      { id:'home-actions', type:'buttonRow', items:[{text:'Смотреть проекты',icon:'arrow-up-right',link:'#projects',variant:'primary'},{text:'Связаться',icon:'mail',link:'#contacts',variant:'secondary'}], x:78, y:548, w:450, h:54, zIndex:3 },
      { id:'home-orbit-card', type:'panel', label:'СЕЙЧАС В ФОКУСЕ', title:'Идея → прототип → запуск', description:'Исследование · Дизайн · Разработка', icon:'orbit', x:770, y:120, w:280, h:330, zIndex:2 },
      { id:'home-quote', type:'quote', text:'Хороший интерфейс не требует объяснений. Он просто помогает.', author:'Принцип работы', x:78, y:690, w:570, h:142, fontSize:21, color:'var(--text-main)', bg:'var(--surface)', accentColor:'var(--accent-dark)', zIndex:2 },
      { id:'home-stat-1', type:'stat', value:'12+', label:'проектов и экспериментов', x:720, y:700, w:150, h:100, zIndex:2 },
      { id:'home-stat-2', type:'stat', value:'4', label:'направления интереса', x:900, y:700, w:150, h:100, zIndex:2 },
      { id:'home-divider', type:'divider', x:78, y:885, w:975, h:2, zIndex:1 },
      { id:'home-article', type:'article', title:'От идеи к цифровому продукту', date:'22 декабря 2026', tag:'ЗАМЕТКА', excerpt:'Небольшой журнал о том, как рождаются интерфейсы, почему важны детали и как превратить концепцию в рабочий результат.', body:'Каждый проект начинается с вопроса. Сначала формулируется задача, затем строится понятная структура, проверяются гипотезы и только после этого появляется визуальная система. Такой порядок помогает не терять смысл за эффектами.', x:78, y:940, w:455, h:390, zIndex:2 },
      { id:'home-gallery', type:'gallery', title:'Визуальные заметки', items:[
        {src:'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1400&q=85',caption:'Рабочее пространство'},
        {src:'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=1400&q=85',caption:'Свет и композиция'},
        {src:'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1400&q=85',caption:'Детали интерфейса'},
        {src:'https://images.unsplash.com/photo-1497366412874-3415097a27e7?auto=format&fit=crop&w=1400&q=85',caption:'Тихий фокус'}
      ], x:570, y:940, w:485, h:390, zIndex:2 },
      { id:'home-audio', type:'audio', title:'Фокус и ритм', artist:'Мини-плеер · M3 Expressive', src:'', cover:'', x:78, y:1380, w:440, h:220, zIndex:2 },
      { id:'home-video', type:'video', title:'Пространство для идей', src:'', x:570, y:1380, w:485, h:280, zIndex:2 },
      { id:'home-bottom-title', type:'text', text:'Есть идея? Давай обсудим.', x:78, y:1740, w:620, h:60, fontSize:38, fontWeight:700, color:'var(--text-main)', zIndex:2 },
      { id:'home-bottom-button', type:'button', text:'Написать мне', icon:'arrow-up-right', link:'#contacts', variant:'primary', x:78, y:1830, w:200, h:52, zIndex:3 }
    ]
  },
  {
    id: 'projects', title: 'Проекты', slug: 'projects', order: 1, background: '', canvasHeight: 1120,
    elements: [
      { id:'projects-badge', type:'badge', text:'ИЗБРАННОЕ', icon:'grid-2x2', x:76, y:70, w:155, h:32, zIndex:2 },
      { id:'projects-title', type:'text', text:'Проекты и\nэксперименты.', x:76, y:140, w:670, h:150, fontSize:62, fontWeight:750, color:'var(--text-main)', zIndex:2 },
      { id:'projects-copy', type:'text', text:'Подборка цифровых решений, интерфейсов и идей, в которых содержание и визуальный язык работают вместе.', x:80, y:320, w:600, h:72, fontSize:17, color:'var(--text-muted)', zIndex:2 },
      { id:'projects-card-1', type:'article', title:'Northstar', date:'2026 · UX/UI', tag:'WEB DESIGN', excerpt:'Цифровая платформа с продуманной навигацией и ясной визуальной системой.', body:'Исследование структуры, прототипирование и создание адаптивного интерфейса.', x:78, y:455, w:300, h:430, zIndex:2 },
      { id:'projects-card-2', type:'article', title:'Finflow', date:'2026 · Product', tag:'PRODUCT DESIGN', excerpt:'Интерфейс финансового продукта с акцентом на данные и удобство.', body:'Работа с информационной архитектурой, таблицами, графиками и пользовательскими сценариями.', x:410, y:455, w:300, h:430, zIndex:2 },
      { id:'projects-card-3', type:'article', title:'Orbit', date:'2025 · Development', tag:'DEVELOPMENT', excerpt:'Лёгкое рабочее пространство для команд и личных задач.', body:'Компонентная система, адаптивная сетка и быстрые сценарии работы.', x:742, y:455, w:300, h:430, zIndex:2 }
    ]
  },
  {
    id: 'about', title: 'Обо мне', slug: 'about', order: 2, background: '', canvasHeight: 900,
    elements: [
      { id:'about-badge', type:'badge', text:'НЕМНОГО КОНТЕКСТА', icon:'user-round', x:76, y:72, w:220, h:32, zIndex:2 },
      { id:'about-title', type:'text', text:'Любопытство —\nмой главный инструмент.', x:76, y:150, w:850, h:155, fontSize:58, fontWeight:750, color:'var(--text-main)', zIndex:2 },
      { id:'about-copy', type:'text', text:'Мне интересно разбираться в сложных системах, находить простые решения и собирать из деталей цельный опыт. Люблю ясную типографику, аккуратную анимацию и интерфейсы, которые помогают сосредоточиться.', x:80, y:360, w:680, h:130, fontSize:18, color:'var(--text-muted)', zIndex:2 },
      { id:'about-quote', type:'quote', text:'Детали не просто дополняют продукт. Они и есть продукт.', author:'Заметка о дизайне', x:80, y:570, w:650, h:130, fontSize:22, color:'var(--text-main)', bg:'var(--surface)', accentColor:'var(--accent-dark)', zIndex:2 }
    ]
  },
  {
    id: 'contacts', title: 'Контакты', slug: 'contacts', order: 3, background: '', canvasHeight: 760,
    elements: [
      { id:'contacts-badge', type:'badge', text:'НА СВЯЗИ', icon:'message-circle', x:76, y:72, w:135, h:32, zIndex:2 },
      { id:'contacts-title', type:'text', text:'Давай создадим\nчто-нибудь классное.', x:76, y:150, w:900, h:155, fontSize:62, fontWeight:750, color:'var(--text-main)', zIndex:2 },
      { id:'contacts-copy', type:'text', text:'Расскажи о своей идее, задаче или проекте. Я открыт к интересным разговорам и новым экспериментам.', x:80, y:360, w:600, h:80, fontSize:18, color:'var(--text-muted)', zIndex:2 },
      { id:'contacts-email', type:'button', text:'hello@example.com', icon:'mail', link:'mailto:hello@example.com', variant:'primary', x:80, y:495, w:245, h:54, zIndex:2 },
      { id:'contacts-social', type:'buttonRow', items:[{text:'GitHub',icon:'github',link:'https://github.com',variant:'secondary'},{text:'Telegram',icon:'send',link:'https://t.me',variant:'secondary'}], x:80, y:580, w:340, h:52, zIndex:2 }
    ]
  }
];

export function cloneDefaultPages() {
  return JSON.parse(JSON.stringify(defaultPages));
}
