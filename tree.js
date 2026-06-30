/* LifeHelper — дерево навыков (статичный контент). Проверено Codex.
   Прогресс пользователя хранится отдельно в state.tree (engine). */
window.LH = window.LH || {};
LH.TREE = (function () {
  // часы (кумулятивно) по размеру: [начал, изучил, применил, мастер]
  var BANDS = { S: [0, 2, 8, 40], M: [0, 3, 12, 80], L: [0, 5, 20, 120], XL: [0, 8, 40, 200] };
  var GRADE_BONUS = { 2: 40, 3: 120, 4: 300 };            // XP за достижение градации
  var GRADE_LABEL = ['—', 'начал', 'изучил', 'применил', 'мастер'];
  var GRADE_ICON = ['', '🌱', '📖', '🛠', '👑'];
  var TIER_LABEL = ['', 'Старт', 'База', 'Глубже', 'Продвинутое', 'Мастерство'];

  var domains = [], nodes = [], cur = null;
  function dom(id, title, icon, color) { cur = id; domains.push({ id: id, title: title, icon: icon, color: color }); }
  function rid(x) { return x.indexOf('.') >= 0 ? x : cur + '.' + x; }
  function refs(s) { return s ? s.split(/\s+/).map(rid) : []; }
  function n(t, id, title, size, prereq, supports) {
    nodes.push({ id: cur + '.' + id, domain: cur, tier: t, title: title, size: size, prereq: refs(prereq), supports: refs(supports) });
  }

  dom('gd', 'Геймдизайн', '🎮', '#6c8cff');
  n(1, 'what', 'Что такое ГД и опыт', 'S');
  n(1, 'magic', 'Магический круг', 'S');
  n(1, 'concept', 'Концепт и пиллары', 'S');
  n(2, 'elements', 'Формальные элементы игры', 'S', 'what');
  n(2, 'coreloop', 'Кор-цикл (core loop)', 'M', 'elements');
  n(2, 'mechanics', 'Механики (7 элементов)', 'M', 'coreloop');
  n(2, 'genres', 'Жанры и конвенции', 'S');
  n(3, 'balance', 'Типы баланса', 'M', 'mechanics');
  n(3, 'prisms', 'Призмы Шелла (анализ)', 'M', 'elements');
  n(3, 'motivation', 'Мотивация игрока', 'M', '', 'psy.sdt');
  n(3, 'theme', 'Единая тема и резонанс', 'M');
  n(3, 'feedback', 'Петли обратной связи', 'M', 'coreloop');
  n(3, 'riskreward', 'Риск / награда', 'M', 'balance');
  n(3, 'onboarding', 'Онбординг и туториалы', 'M');
  n(4, 'economy', 'Экономика и ресурсы', 'L', 'mechanics');
  n(4, 'progression', 'Прогрессия и награды', 'L', 'economy');
  n(4, 'horror', 'Ужас как дизайн опыта', 'L', 'genres', 'psy.fear');
  n(4, 'prototyping', 'Прототипирование', 'M', 'coreloop');
  n(4, 'playtesting', 'Плейтест и итерации', 'M', 'prototyping');
  n(5, 'systems', 'Системный дизайн / эмерджентность', 'XL', 'mechanics');
  n(5, 'tuning', 'Балансировка чисел', 'L', 'balance');
  n(5, 'quests', 'Динамическая квест-система', 'L', 'systems');
  n(5, 'feature', '🏁 Артефакт: фича → мини-GDD', 'L', 'mechanics balance prisms');

  dom('wr', 'Писательство', '✍️', '#ff9d5c');
  n(1, 'story', 'Что такое история', 'S');
  n(1, 'premise', 'Замысел / предпосылка', 'S');
  n(1, 'incite', 'Побуждающее происшествие', 'M', 'story');
  n(2, 'structure', 'Структура истории (3 акта)', 'M', 'incite');
  n(2, 'act', 'Структура акта', 'M', 'structure');
  n(2, 'scene', 'Сцена и поворотный пункт', 'M', 'structure');
  n(2, 'dialogue', 'Основы диалога', 'M', 'scene');
  n(2, 'analysis', 'Разбор чужих работ', 'S');
  n(3, 'char', 'Многомерность персонажа', 'M', 'premise');
  n(3, 'wantneed', 'Желание / потребность / рана', 'M', 'char');
  n(3, 'conflict', 'Закон конфликта, антагонизм', 'M', 'structure');
  n(3, 'subtext', 'Текст и подтекст', 'M', 'scene');
  n(3, 'pov', 'Точка зрения и голос', 'M', 'char');
  n(3, 'exposition', 'Экспозиция', 'M', 'scene');
  n(4, '7steps', 'Семь ключевых этапов (Труби)', 'M', 'premise');
  n(4, 'progression', 'Прогрессия усложнений', 'M', 'act');
  n(4, 'subplot', 'Подсюжеты', 'M', 'act');
  n(4, 'archetypes', 'Архетипы и состав лиц', 'M', 'char');
  n(4, 'composition', 'Композиция (ритм, темп)', 'M', 'structure');
  n(4, 'genre', 'Конвенции жанров', 'M', 'structure');
  n(4, 'theme', 'Тема', 'M', 'structure');
  n(4, 'craftscene', '🏁 Артефакт: короткая сцена', 'M', 'scene dialogue char');
  n(5, 'designprin', 'Конструирующий принцип', 'L', '7steps');
  n(5, '22steps', '22 шага сюжета', 'L', '7steps');
  n(5, 'worldbuilding', 'Мир истории', 'L', 'premise');
  n(5, 'symbolweb', 'Сеть символов', 'L', 'worldbuilding');
  n(5, 'obligscene', 'Обязательная сцена / кризис', 'M', 'structure');
  n(5, 'style', 'Стиль прозы', 'M', 'scene');
  n(5, 'revision', 'Ревизия и редактура', 'M', 'craftscene');
  n(5, 'draft', '🏁 Артефакт: полный черновик + правки', 'XL', 'craftscene revision');

  dom('ld', 'Левелдизайн', '🗺️', '#5ccf9e');
  n(1, 'fundamentals', 'Основы и пайплайн LD', 'S');
  n(1, 'anatomy', 'Анатомия пространства', 'M', 'fundamentals');
  n(1, 'vislang', 'Визуальный язык', 'M');
  n(2, 'prepro', 'Препродакшн уровня', 'M', 'fundamentals');
  n(2, 'metrics', 'Метрики и стандарты мира', 'M', 'anatomy');
  n(2, 'blockout', 'Блокаут / greybox', 'M', 'prepro');
  n(2, 'scale', 'Масштаб и пропорции', 'M', 'anatomy');
  n(2, 'wayfinding', 'Навигация / сигнпостинг', 'M', 'vislang');
  n(3, 'flow', 'Движение и флоу', 'M', 'wayfinding');
  n(3, 'criticalpath', 'Критический путь', 'M', 'flow');
  n(3, 'sightlines', 'Линии видимости, ориентиры', 'M', 'wayfinding');
  n(3, 'explore', 'Поощрение исследования', 'M', 'flow');
  n(3, 'atmo', 'Атмосфера и достоверность', 'M', 'anatomy');
  n(3, 'readability', 'Читаемость и доступность', 'M', 'vislang');
  n(4, 'perception', 'Психология восприятия (свет/цвет)', 'L', 'atmo');
  n(4, 'envstory', 'Сюжет через окружение', 'M', 'atmo', 'wr.structure');
  n(4, 'setpieces', 'Постановочные моменты, пейсинг', 'M', 'flow');
  n(4, 'mechspace', 'Среда под механики', 'L', 'metrics', 'gd.coreloop');
  n(4, 'encounter', 'Дизайн столкновений', 'L', 'flow');
  n(5, 'combat', 'Боевой опыт (укрытия, фокус)', 'L', 'encounter');
  n(5, 'mp', 'Мультиплеерные планировки', 'L', 'combat');
  n(5, 'horror', 'Психология ужаса в LD', 'L', 'perception', 'psy.fear');
  n(5, 'playtesting', 'Плейтест и валидация', 'M', 'blockout');
  n(5, 'production', 'Продакшн: прототип → финал', 'L', 'blockout');
  n(5, 'level', '🏁 Артефакт: играбельный уровень', 'XL', 'blockout flow atmo');

  dom('ai', 'ИИ в играх', '🤖', '#b78cff');
  n(1, 'fsm', 'Конечные автоматы (FSM)', 'S');
  n(2, 'bt', 'Поведенческие деревья', 'M', '', 'fsm');
  n(2, 'navmesh', 'Навмеш и следование пути', 'M');
  n(2, 'pathfind', 'Pathfinding (A*)', 'M');
  n(3, 'steering', 'Steering-поведения', 'M', '', 'pathfind');
  n(3, 'sensing', 'Сенсоры (видимость/слух)', 'M');
  n(3, 'blackboard', 'Blackboard-архитектура', 'M', '', 'bt');
  n(4, 'utility', 'Utility AI', 'L', '', 'bt');
  n(4, 'goap', 'GOAP', 'L', '', 'bt');
  n(4, 'htn', 'HTN-планирование', 'L', '', 'bt');
  n(4, 'influence', 'Карты влияния', 'L');
  n(5, 'tactical', 'Тактический / squad AI', 'L');
  n(5, 'director', 'AI Director / драм-менеджер', 'L', '', 'utility');
  n(5, 'stalker', 'Преследователь в хорроре', 'L', '', 'ld.horror');
  n(5, 'animint', 'Интеграция с анимацией', 'M');

  dom('dev', 'Разработка / Unity', '💻', '#7aa2ff');
  n(1, 'unity', 'Редактор Unity', 'M');
  n(1, 'csharp', 'Основы C#', 'M');
  n(2, 'mono', 'Жизненный цикл MonoBehaviour', 'M', 'csharp');
  n(2, 'prefabs', 'Префабы', 'M', 'unity');
  n(2, 'input', 'Система ввода', 'M', 'unity');
  n(2, 'physics', 'Физика и коллизии', 'M', 'unity');
  n(3, 'coroutines', 'Корутины и события', 'M', 'csharp');
  n(3, 'so', 'ScriptableObjects', 'M', 'mono');
  n(3, 'ui', 'UI / UX в Unity', 'M', 'unity');
  n(3, 'scenes', 'Управление сценами', 'S', 'unity');
  n(3, 'animation', 'Анимация', 'M', 'unity');
  n(4, 'debug', 'Отладка и профайлинг', 'M', 'csharp');
  n(4, 'opt2d', 'Оптимизация 2D', 'M', 'debug');
  n(4, 'opt3d', 'Оптимизация 3D', 'L', 'debug');
  n(4, 'builds', 'Сборки и контроль версий', 'S');
  n(5, 'procedural', 'Процедурная генерация', 'L', 'csharp');
  n(5, 'worlds', 'Большие миры и стриминг', 'L', 'procedural');
  n(5, 'netcode', 'Сетевой код / мультиплеер', 'XL', 'csharp');

  dom('doc', 'Документация', '📑', '#ffc25a');
  n(1, 'pitch', 'Питч / one-liner', 'S');
  n(1, 'deck', 'Питч-дек', 'S');
  n(2, 'onepager', 'One-pager', 'M', 'pitch');
  n(2, 'vision', 'Вижн и пиллары', 'M', 'pitch');
  n(2, 'mechspec', 'Спека механики', 'M');
  n(3, 'feature', 'Детальный фич-док', 'M', 'vision');
  n(3, 'ldd', 'Документ уровня', 'M');
  n(3, 'narrative', 'Нарративная библия', 'M', '', 'wr.worldbuilding');
  n(4, 'gdd', 'GDD', 'L', 'vision', 'gd.feature');
  n(4, 'tdd', 'Технический дизайн-док', 'L', '', 'dev.unity');
  n(4, 'roadmap', 'Роадмап / бэклог', 'M');
  n(5, 'marketing', 'Маркетинг-материалы', 'M');
  n(5, 'changelog', 'Чейнджлог', 'S');
  n(5, 'postmortem', 'Постмортем', 'S');

  dom('math', 'Математика', '🔢', '#8ad0ff');
  n(1, 'algebra', 'Алгебра и функции', 'M');
  n(1, 'sets', 'Множества', 'S');
  n(2, 'geometry', 'Геометрия', 'M');
  n(2, 'trig', 'Тригонометрия', 'M');
  n(2, 'combinatorics', 'Комбинаторика', 'M');
  n(3, 'vectors', 'Векторы', 'M', 'geometry');
  n(3, 'probability', 'Вероятность', 'M', '', 'gd.balance');
  n(3, 'statistics', 'Статистика', 'M', 'probability');
  n(4, 'linalg', 'Линейная алгебра', 'L', 'vectors');
  n(4, 'graphs', 'Графы', 'M');
  n(5, 'gametheory', 'Теория игр', 'L', 'probability');

  dom('psy', 'Психология', '🧠', '#ff8ab3');
  n(1, 'system12', 'Система 1/2 (Канеман)', 'S');
  n(1, 'gestalt', 'Гештальт и аффордансы', 'S');
  n(2, 'heuristics', 'Эвристики и искажения', 'M', 'system12');
  n(2, 'attention', 'Внимание', 'M');
  n(2, 'memory', 'Память и когн. нагрузка', 'M');
  n(3, 'flow', 'Поток', 'M');
  n(3, 'sdt', 'Самодетерминация (SDT)', 'M');
  n(3, 'prospect', 'Теория перспектив', 'M', 'heuristics');
  n(3, 'reinforce', 'Обучение и подкрепление', 'M');
  n(4, 'perception', 'Восприятие, возбуждение', 'M');
  n(4, 'fear', 'Страх и реакция испуга', 'M', 'perception');

  dom('kb', 'Клавишные', '🎹', '#9be36b');
  n(1, 'posture', 'Посадка и аппликатура', 'S');
  n(1, 'notes', 'Чтение нот и аккордов', 'M');
  n(2, 'intervals', 'Интервалы', 'S', 'notes');
  n(2, 'scales', 'Гаммы', 'M', 'notes');
  n(2, 'chords', 'Базовые аккорды', 'M', 'notes');
  n(2, 'rhythm', 'Ритм и тайминг', 'M');
  n(3, 'changes', 'Смена аккордов, паттерны', 'M', 'chords');
  n(3, 'handind', 'Независимость рук', 'L', 'rhythm');
  n(3, 'ear', 'Подбор на слух', 'L', 'chords');
  n(4, 'improv', 'Импровизация', 'L', 'ear');
  n(4, 'synthesis', 'Синтез звука (осц/фильтры/LFO)', 'L');
  n(4, 'midi', 'MIDI и DAW', 'M');
  n(5, 'repertoire', '🎵 Репертуар (1 песня/нед)', 'L', 'changes');

  dom('eng', 'Английский', '🇬🇧', '#7ad9ff');  // параллельные направления (tier условно)
  n(2, 'grammar', 'Грамматика', 'M');
  n(2, 'vocab', 'Лексика и коллокации', 'M');
  n(2, 'pronunciation', 'Произношение', 'M');
  n(3, 'reading', 'Чтение', 'M');
  n(3, 'listening', 'Аудирование', 'M');
  n(4, 'speaking', 'Разговорная беглость', 'L');
  n(4, 'writing', 'Письмо и структура', 'M');
  n(3, 'gamevocab', 'Лексика геймдева', 'S');

  dom('bl', 'Blender', '🧊', '#9ad0c0');
  n(1, 'ui', 'Интерфейс и навигация', 'S');
  n(1, 'modeling', 'Базовое моделирование', 'M', 'ui');
  n(2, 'topology', 'Топология и нормали', 'M', 'modeling');
  n(2, 'modifiers', 'Модификаторы', 'M', 'modeling');
  n(3, 'uv', 'UV-развёртка', 'M', 'modeling');
  n(3, 'texturing', 'PBR-текстуры и запекание', 'L', 'uv');
  n(3, 'shading', 'Материалы и шейдинг', 'L', 'uv');
  n(4, 'lighting', 'Освещение', 'M');
  n(4, 'render', 'Рендер', 'M', 'lighting');
  n(4, 'sculpt', 'Скульптинг', 'L', 'modeling');
  n(5, 'retopo', 'Ретопология', 'L', 'sculpt');
  n(5, 'rigging', 'Риггинг и анимация', 'L', 'modeling');
  n(5, 'export', 'Экспорт в Unity, LOD', 'M', 'modeling');

  function node(id) { for (var i = 0; i < nodes.length; i++) if (nodes[i].id === id) return nodes[i]; return null; }
  function byDomain(d) { return nodes.filter(function (x) { return x.domain === d; }); }
  return { BANDS: BANDS, GRADE_BONUS: GRADE_BONUS, GRADE_LABEL: GRADE_LABEL, GRADE_ICON: GRADE_ICON, TIER_LABEL: TIER_LABEL, domains: domains, nodes: nodes, node: node, byDomain: byDomain };
})();
