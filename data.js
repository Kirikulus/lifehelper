/* LifeHelper — стартовые данные.
   Всё это можно менять в приложении (вкладка «Активности») и переживёт обновления,
   т.к. хранится в localStorage. Здесь — только дефолты при первом запуске. */
window.LH = window.LH || {};

LH.DEFAULTS = {
  settings: {
    defaultBudgetMin: 330,      // «полный день» дискреционного времени, мин (5 ч 30 мин)
    dayEndHour: 23,             // во сколько заканчивается твой активный день (для учёта времени «в моменте»)
    vaultName: 'Obsidian Vault' // для ссылок obsidian://
  },

  /* Навыки — у каждого свой уровень (качаются от связанных активностей и чтения) */
  skills: [
    { id: 'health',   name: 'Здоровье',   icon: '💪' },
    { id: 'english',  name: 'Английский', icon: '🇬🇧' },
    { id: 'synth',    name: 'Синтезатор', icon: '🎹' },
    { id: 'writing',  name: 'Писательство', icon: '✍️' },
    { id: 'reading',  name: 'Чтение',     icon: '📚' },
    { id: 'gamedev',  name: 'Геймдев',    icon: '🎮' },
    { id: 'blender',  name: 'Blender',    icon: '🧊' },
    { id: 'docs',     name: 'Документация', icon: '📄' },
    { id: 'practice', name: 'Практика',   icon: '💼' }
  ],

  /* Активности (шаблоны с кадансом).
     cadence.type: daily | everyOtherDay | timesPerWeek (n) | hoursPerWeek (hours) | weekly (n)
     priority: must | high | normal | flex  (по этому порядку режется день под бюджет)
     budget: true  — занимает блок времени и считается в бюджете дня
             false — фоновое/обязательное, не урезается (шаги, отдых) */
  activities: [
    { id:'steps',    name:'Шаги 10–15к',          icon:'🚶', skill:'health',   priority:'must',   cadence:{type:'daily'},                est:0,   xp:30, budget:false, note:'Каждый день, фоном — 10–15 тыс. шагов' },
    { id:'english',  name:'Английский',            icon:'🇬🇧', skill:'english', priority:'must',   cadence:{type:'daily'},                est:30,  xp:25, budget:true,  node:'eng.grammar', note:'Минимум 30 минут в день' },
    { id:'rest',     name:'Отдых / восстановление', icon:'☕', skill:'health',   priority:'must',   cadence:{type:'daily'},                est:0,   xp:10, budget:false, note:'Поесть, отдохнуть, не выгорать' },
    { id:'gym',      name:'Зал',                   icon:'🏋️', skill:'health',   priority:'high',   cadence:{type:'everyOtherDay'},        est:90,  xp:40, budget:true,  note:'Через день · ~1 ч + дорога и переодевание' },
    { id:'practice', name:'Практика (проекты)',     icon:'💼', skill:'practice', priority:'high',   cadence:{type:'timesPerWeek', n:5},    est:90,  xp:35, budget:true,  node:'dev.unity', note:'2 проекта · 1–2 ч · 5 дней в неделю' },
    { id:'tutor',    name:'Английский с репетитором', icon:'👩‍🏫', skill:'english', priority:'high', cadence:{type:'timesPerWeek', n:2},   est:60,  xp:30, budget:true,  node:'eng.speaking', note:'1 ч · 2× в неделю · график плавает — отметь в дни занятий' },
    { id:'synth',    name:'Синтезатор',            icon:'🎹', skill:'synth',    priority:'high',   cadence:{type:'timesPerWeek', n:5},    est:40,  xp:35, budget:true,  node:'kb.chords', note:'Цель: 1 новая песня в неделю' },
    { id:'writing',  name:'Писательство',          icon:'✍️', skill:'writing',  priority:'high',   cadence:{type:'timesPerWeek', n:4},    est:45,  xp:35, budget:true,  node:'wr.scene', note:'Книги, сценарии, сюжеты' },
    { id:'proRead',  name:'Проф. чтение',          icon:'📚', skill:'reading',  priority:'normal', cadence:{type:'timesPerWeek', n:5},    est:30,  xp:25, budget:true,  note:'ГД / левелдизайн / писательство — из vault' },
    { id:'gamedev',  name:'Геймдев (свои проекты)', icon:'🎮', skill:'gamedev', priority:'normal', cadence:{type:'timesPerWeek', n:4},    est:45,  xp:30, budget:true,  node:'gd.prototyping', note:'Брейнштормы, тесты, разбор задач' },
    { id:'fiction',  name:'Сценарии / худлит',     icon:'📖', skill:'reading',  priority:'flex',   cadence:{type:'timesPerWeek', n:4},    est:30,  xp:20, budget:true,  note:'Чтение для удовольствия и насмотренности' },
    { id:'blender',  name:'Blender',               icon:'🧊', skill:'blender',  priority:'normal', cadence:{type:'hoursPerWeek', hours:4},est:60,  xp:30, budget:true,  node:'bl.modeling', note:'3–5 ч в неделю · вернуть навык' },
    { id:'docs',     name:'Документация',          icon:'📄', skill:'docs',     priority:'normal', cadence:{type:'hoursPerWeek', hours:2.5},est:45,xp:25, budget:true,  node:'doc.feature', note:'2–3 ч в неделю · писать доки' },
    { id:'chores',   name:'Уборка / помощь по дому', icon:'🧹', skill:'health', priority:'normal', cadence:{type:'weekly', n:1},          est:75,  xp:25, budget:true,  note:'~1–1.5 ч раз в неделю' }
  ],

  /* Очередь чтения — РЕАЛЬНЫЕ заметки из твоего vault.
     Тап по «Открыть» откроет заметку в Obsidian на телефоне (obsidian://).
     Дополнять/обновлять можно, попросив меня — я пройдусь по vault. */
  reading: [
    { topic:'Писательство', title:'Сценарное дело',                      path:'Писательство/Сценарное дело', est:15 },
    { topic:'Писательство', title:'Метод работы сценариста',             path:'Писательство/Метод работы сценариста', est:15 },
    { topic:'Писательство', title:'Замысел',                             path:'Писательство/Анатомия истории/Замысел', est:15 },
    { topic:'Писательство', title:'Семь ключевых этапов создания истории',path:'Писательство/Анатомия истории/Семь ключевых этапов создания истории', est:20 },
    { topic:'Писательство', title:'Структура акта',                      path:'Писательство/Акт/Структура акта', est:15 },
    { topic:'Писательство', title:'Прогрессия усложнений',               path:'Писательство/Акт/Прогрессия усложнений', est:15 },
    { topic:'Писательство', title:'Диалог',                              path:'Писательство/Диалоги/Диалог', est:15 },
    { topic:'Писательство', title:'Архетипы',                            path:'Писательство/Анатомия истории/Герои и персонажи/Архетипы', est:15 },
    { topic:'Писательство', title:'Сотворение героя',                    path:'Писательство/Анатомия истории/Герои и персонажи/Сотворение героя', est:15 },
    { topic:'Геймдизайн',   title:'Что такое геймдизайн',                path:'Геймдизайн/Основы геймдизайна/Что такое геймдизайн', est:12 },
    { topic:'Геймдизайн',   title:'Игра начинается с идеи',             path:'Геймдизайн/Основы геймдизайна/Игра начинается с идеи', est:12 },
    { topic:'Геймдизайн',   title:'Дизайнер создает опыт',              path:'Геймдизайн/Дизайн и опыт игрока/Дизайнер создает опыт', est:12 },
    { topic:'Геймдизайн',   title:'Игроком движет его мотивация',       path:'Геймдизайн/Дизайн и опыт игрока/Игроком движет его мотивация', est:12 },
    { topic:'Геймдизайн',   title:'Какие навыки нужны геймдизайнеру',   path:'Геймдизайн/Навыки и процессы геймдизайнера/Какие навыки нужны геймдизайнеру', est:12 },
    { topic:'Левелдизайн',  title:'Четыре шага планирования',           path:'Левелдизайн/Основные принципы/Процесс производства/Планирование уровня/Четыре шага планирования', est:12 },
    { topic:'Левелдизайн',  title:'Основные элементы уровня',           path:'Левелдизайн/Основные принципы/Пространство и масштаб/Анатомия игрового пространства/Основные элементы уровня', est:12 },
    { topic:'Левелдизайн',  title:'Источники вдохновения',              path:'Левелдизайн/Основные принципы/Идея и вдохновение/Идеи уровней и вдохновение/Источники вдохновения', est:10 }
  ],

  /* Трек «1 новая песня в неделю» на синтезаторе */
  songCheckpoints: ['Разобрать (ноты / аккорды)', 'Правая рука', 'Левая рука', 'Собрать вместе', 'Сыграть целиком']
};
