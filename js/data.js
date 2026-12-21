export const defaultPages = [
  {
    id: 'home', title: 'Главная', order: 0, background: '', canvasHeight: 1500,
    elements: [
      { id:'home-badge', type:'badge', text:'ПОРТФОЛИО · 2026', icon:'sparkles', x:80, y:70, w:210, h:30, zIndex:4 },
      { id:'home-title-1', type:'text', text:'Создаю цифровые', x:80, y:135, w:740, h:76, fontSize:58, fontWeight:700, color:'var(--text)', zIndex:2 },
      { id:'home-title-2', type:'text', text:'продукты с характером.', x:80, y:203, w:850, h:78, fontSize:58, fontWeight:700, color:'var(--yellow)', zIndex:2 },
      { id:'home-copy', type:'text', text:'Соединяю стратегию, дизайн и технологии, чтобы превращать сложные идеи в понятные и полезные цифровые решения.', x:82, y:315, w:540, h:70, fontSize:15, fontWeight:400, color:'var(--muted-strong)', className:'body-copy', zIndex:2 },
      { id:'home-cta-projects', type:'button', text:'Смотреть проекты', icon:'arrow-up-right', link:'#projects', variant:'primary', x:80, y:425, w:190, h:46, zIndex:3 },
      { id:'home-cta-contact', type:'button', text:'Связаться', icon:'mail', link:'#contacts', variant:'secondary', x:285, y:425, w:150, h:46, zIndex:3 },
      { id:'home-panel', type:'panel', label:'ТЕКУЩИЙ ФОКУС', title:'От идеи до результата', description:'Дизайн · Разработка · Запуск', icon:'layers', x:855, y:130, w:300, h:340, zIndex:2 },
      { id:'home-stat-1', type:'stat', value:'12+', label:'реализованных проектов', x:80, y:575, w:210, h:70, zIndex:2 },
      { id:'home-stat-2', type:'stat', value:'4', label:'ключевых направления', x:325, y:575, w:210, h:70, zIndex:2 },
      { id:'home-stat-3', type:'stat', value:'100%', label:'внимание к деталям', x:570, y:575, w:210, h:70, zIndex:2 },
      { id:'home-divider', type:'divider', x:80, y:695, w:1070, h:1, zIndex:1 },
      { id:'home-projects-eyebrow', type:'badge', text:'ИЗБРАННОЕ', icon:'grid-2x2', x:80, y:745, w:145, h:28, zIndex:2 },
      { id:'home-projects-title', type:'text', text:'Работы, которыми\nя горжусь', x:80, y:795, w:540, h:104, fontSize:40, fontWeight:700, color:'var(--text)', zIndex:2 },
      { id:'home-project-card-1', type:'card', category:'WEB DESIGN', title:'Northstar', description:'Цифровая платформа с продуманной навигацией и ясной визуальной системой.', icon:'compass', art:'art-slate', meta:'2026 · Веб-платформа', link:'#projects', x:80, y:930, w:330, h:360, zIndex:2 },
      { id:'home-project-card-2', type:'card', category:'PRODUCT DESIGN', title:'Finflow', description:'Интерфейс финансового продукта с акцентом на данные и удобство.', icon:'chart-no-axes-combined', art:'art-green', meta:'2026 · Продуктовый дизайн', link:'#projects', x:435, y:930, w:330, h:360, zIndex:2 },
      { id:'home-project-card-3', type:'card', category:'DEVELOPMENT', title:'Orbit', description:'Лёгкое рабочее пространство для команд и личных задач.', icon:'orbit', art:'art-blue', meta:'2025 · Разработка', link:'#projects', x:790, y:930, w:330, h:360, zIndex:2 },
      { id:'home-bottom-copy', type:'text', text:'Есть идея? Давайте превратим её в работающий продукт.', x:80, y:1360, w:760, h:48, fontSize:24, fontWeight:600, color:'var(--text)', zIndex:2 },
      { id:'home-bottom-link', type:'button', text:'Обсудить задачу', icon:'arrow-up-right', link:'#contacts', variant:'primary', x:875, y:1350, w:190, h:46, zIndex:2 }
    ]
  },
  {
    id: 'projects', title: 'Проекты', order: 1, background: '', canvasHeight: 1030,
    elements: [
      { id:'projects-badge', type:'badge', text:'ПОДБОРКА РАБОТ', icon:'briefcase-business', x:80, y:70, w:180, h:30, zIndex:2 },
      { id:'projects-title', type:'text', text:'Проекты и\nэксперименты.', x:80, y:130, w:660, h:122, fontSize:58, fontWeight:700, color:'var(--text)', zIndex:2 },
      { id:'projects-copy', type:'text', text:'Здесь собраны концепции и решения, в которых стратегия, визуальный язык и инженерная часть работают как единое целое.', x:82, y:285, w:590, h:65, fontSize:14, color:'var(--muted-strong)', className:'body-copy', zIndex:2 },
      { id:'projects-card-1', type:'card', category:'WEB DESIGN', title:'Northstar', description:'Платформа, которая помогает быстро находить нужную информацию и двигаться к цели.', icon:'compass', art:'art-slate', meta:'2026 · UX/UI · Web', link:'#contacts', x:80, y:420, w:330, h:360, zIndex:2 },
      { id:'projects-card-2', type:'card', category:'PRODUCT DESIGN', title:'Finflow', description:'Финансовый интерфейс с понятной аналитикой, быстрыми действиями и ясной иерархией.', icon:'chart-no-axes-combined', art:'art-green', meta:'2026 · Product · UI', link:'#contacts', x:435, y:420, w:330, h:360, zIndex:2 },
      { id:'projects-card-3', type:'card', category:'DEVELOPMENT', title:'Orbit', description:'Рабочее пространство, в котором проекты, заметки и командные процессы собраны вместе.', icon:'orbit', art:'art-blue', meta:'2025 · Frontend', link:'#contacts', x:790, y:420, w:330, h:360, zIndex:2 },
      { id:'projects-note', type:'text', text:'Больше кейсов и подробностей — по запросу.', x:80, y:865, w:600, h:32, fontSize:13, color:'var(--muted)', zIndex:2 },
      { id:'projects-contact', type:'button', text:'Запросить портфолио', icon:'arrow-up-right', link:'#contacts', variant:'primary', x:80, y:920, w:210, h:46, zIndex:2 }
    ]
  },
  {
    id: 'about', title: 'Обо мне', order: 2, background: '', canvasHeight: 970,
    elements: [
      { id:'about-badge', type:'badge', text:'ПРИНЦИПЫ И ПОДХОД', icon:'user-round', x:80, y:75, w:205, h:30, zIndex:2 },
      { id:'about-title', type:'text', text:'Дизайн должен\nрешать задачи.', x:80, y:135, w:620, h:122, fontSize:58, fontWeight:700, color:'var(--text)', zIndex:2 },
      { id:'about-copy-1', type:'text', text:'Я работаю на пересечении дизайна и технологий. Для меня хороший интерфейс — не просто красивая оболочка, а инструмент, который помогает человеку быстрее и увереннее достигать результата.', x:82, y:295, w:595, h:105, fontSize:15, color:'var(--muted-strong)', className:'body-copy', zIndex:2 },
      { id:'about-copy-2', type:'text', text:'В каждом проекте начинаю с контекста и смысла, затем выстраиваю структуру, проверяю гипотезы и довожу детали до аккуратного финального состояния.', x:82, y:425, w:595, h:95, fontSize:14, color:'var(--muted-strong)', className:'body-copy', zIndex:2 },
      { id:'about-panel', type:'panel', label:'РАБОЧИЙ ПРОЦЕСС', title:'Думать системно.\nДелать просто.', description:'Исследование → Концепция → Прототип → Реализация', icon:'workflow', x:755, y:145, w:350, h:350, zIndex:2 },
      { id:'about-divider', type:'divider', x:80, y:590, w:1025, h:1, zIndex:1 },
      { id:'about-skills-title', type:'text', text:'Ключевые направления', x:80, y:640, w:350, h:36, fontSize:22, fontWeight:600, color:'var(--text)', zIndex:2 },
      { id:'about-skills', type:'chipList', items:['UX/UI дизайн','Веб-разработка','Дизайн-системы','Прототипирование','Адаптивные интерфейсы','Работа с данными'], x:80, y:710, w:760, h:90, zIndex:2 },
      { id:'about-bottom', type:'text', text:'Люблю ясные идеи, чистую архитектуру и решения, которые хорошо работают не только на макете.', x:80, y:865, w:850, h:32, fontSize:13, color:'var(--muted)', zIndex:2 }
    ]
  },
  {
    id: 'contacts', title: 'Контакты', order: 3, background: '', canvasHeight: 880,
    elements: [
      { id:'contacts-badge', type:'badge', text:'НА СВЯЗИ', icon:'message-circle', x:80, y:80, w:125, h:30, zIndex:2 },
      { id:'contacts-title', type:'text', text:'Давайте сделаем\nчто-то сильное.', x:80, y:145, w:760, h:130, fontSize:60, fontWeight:700, color:'var(--text)', zIndex:2 },
      { id:'contacts-copy', type:'text', text:'Расскажите о задаче, идее или команде. Обсудим контекст и найдём лучший способ двигаться дальше.', x:82, y:310, w:580, h:70, fontSize:15, color:'var(--muted-strong)', className:'body-copy', zIndex:2 },
      { id:'contacts-mail', type:'contact', title:'Электронная почта', value:'hello@example.com', icon:'mail', link:'mailto:hello@example.com', x:80, y:455, w:330, h:78, zIndex:2 },
      { id:'contacts-telegram', type:'contact', title:'Telegram', value:'Написать сообщение', icon:'send', link:'https://t.me/', x:435, y:455, w:330, h:78, zIndex:2 },
      { id:'contacts-github', type:'contact', title:'GitHub', value:'Проекты и исходный код', icon:'code', link:'https://github.com/', x:790, y:455, w:330, h:78, zIndex:2 },
      { id:'contacts-divider', type:'divider', x:80, y:600, w:1040, h:1, zIndex:1 },
      { id:'contacts-note', type:'text', text:'Обычно отвечаю в течение одного-двух рабочих дней.', x:80, y:650, w:570, h:38, fontSize:13, color:'var(--muted)', zIndex:2 },
      { id:'contacts-cta', type:'button', text:'Скопировать адрес почты', icon:'copy', link:'mailto:hello@example.com', variant:'primary', action:'copy-email', x:80, y:730, w:230, h:46, zIndex:2 }
    ]
  }
];

export function cloneDefaultPages() {
  return JSON.parse(JSON.stringify(defaultPages));
}
