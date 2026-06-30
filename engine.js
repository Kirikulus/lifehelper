/* LifeHelper — движок: состояние, XP/уровни, кадансы, сборка дня. */
window.LH = window.LH || {};
(function (LH) {
  'use strict';

  var KEY = 'lifehelper.v1';
  var PRIORITY_RANK = { must: 0, high: 1, normal: 2, flex: 3 };

  /* ---------- даты ---------- */
  function ymd(d) {
    return d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  }
  function parseYmd(s) { var p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function todayStr() { return ymd(new Date()); }
  function daysBetween(a, b) { return Math.round((parseYmd(b) - parseYmd(a)) / 86400000); }
  function addDays(s, n) { var d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); }
  function mondayOf(s) { var d = parseYmd(s); var dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); return ymd(d); }

  /* ---------- время «в моменте» ---------- */
  function nowMinutes() { var d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
  function minutesUntilDayEnd() { return Math.max(0, (S.settings.dayEndHour != null ? S.settings.dayEndHour : 23) * 60 - nowMinutes()); }
  // авто-бюджет = min(полный день, остаток до конца дня) − занятое время
  function autoBudgetMinutes(busyMin) { return Math.max(0, Math.min(S.settings.defaultBudgetMin, minutesUntilDayEnd()) - (busyMin || 0)); }
  function fmtClock() { var d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }

  /* ---------- кривые уровней ---------- */
  // стоимость перехода level k -> k+1
  function levelStep(k, base, inc) { return base + inc * (k - 1); }
  function totalXpForLevel(L, base, inc) { var xp = 0; for (var k = 1; k < L; k++) xp += levelStep(k, base, inc); return xp; }
  function levelInfo(xp, base, inc) {
    base = base || 100; inc = inc || 50;
    var L = 1;
    while (totalXpForLevel(L + 1, base, inc) <= xp) L++;
    var lo = totalXpForLevel(L, base, inc), hi = totalXpForLevel(L + 1, base, inc);
    return { level: L, into: xp - lo, span: hi - lo, toNext: hi - xp, pct: Math.round(100 * (xp - lo) / (hi - lo)) };
  }
  function skillLevelInfo(xp) { return levelInfo(xp, 60, 30); }

  /* ---------- состояние ---------- */
  var S = null;

  function blankState() {
    return {
      version: 1,
      createdAt: todayStr(),
      onboarded: false,
      settings: JSON.parse(JSON.stringify(LH.DEFAULTS.settings)),
      activities: JSON.parse(JSON.stringify(LH.DEFAULTS.activities)),
      skillsMeta: JSON.parse(JSON.stringify(LH.DEFAULTS.skills)),
      reading: LH.DEFAULTS.reading.map(function (r) { return Object.assign({ done: false, doneDate: null }, r); }),
      song: { current: '', startedDate: null, checkpoints: [], history: [] },
      tree: {},          // nodeId: { grade:0-4, baseHours, active, confidence }
      treeSeeded: false,
      articlesRead: {},  // articleId: dateRead
      articlesExtra: [], // импортированные статьи (поверх стартовых LH.ARTICLES)
      history: {} // 'YYYY-MM-DD': { budgetMin, items:{id:{status,est,minutes,xp,skill}}, deferred:[ids], note }
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      S = raw ? JSON.parse(raw) : null;
    } catch (e) { S = null; }
    if (!S) { S = blankState(); save(); }
    // миграции со старых версий состояния
    if (!S.settings) S.settings = JSON.parse(JSON.stringify(LH.DEFAULTS.settings));
    if (S.settings.dayEndHour == null) S.settings.dayEndHour = 23;
    if (S.settings.defaultBudgetMin == null) S.settings.defaultBudgetMin = 330;
    if (S.settings.vaultName == null) S.settings.vaultName = 'Obsidian Vault';
    if (S.onboarded === undefined) S.onboarded = Object.keys(S.history || {}).length > 0;
    if (!S.tree) S.tree = {};
    if (!S.treeSeeded && window.LH.TREE) { seedTree(); S.treeSeeded = true; }
    if (!S.articlesRead) S.articlesRead = {};
    if (!S.articlesExtra) S.articlesExtra = [];
    save();
    return S;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function state() { return S; }

  function activity(id) { for (var i = 0; i < S.activities.length; i++) if (S.activities[i].id === id) return S.activities[i]; return null; }
  function skillMeta(id) { for (var i = 0; i < S.skillsMeta.length; i++) if (S.skillsMeta[i].id === id) return S.skillsMeta[i]; return { id: id, name: id, icon: '⭐' }; }

  /* ---------- история / статистика ---------- */
  function dayEntry(date, create) {
    if (!S.history[date] && create) S.history[date] = { budgetMin: autoBudgetMinutes(0), busyMin: 0, budgetMode: 'auto', items: {}, deferred: [], note: '' };
    return S.history[date];
  }
  function migrateDay(e) {
    if (e.budgetMode === undefined) e.budgetMode = 'auto';
    if (e.busyMin === undefined) e.busyMin = 0;
    if (e.budgetMin === undefined) e.budgetMin = S.settings.defaultBudgetMin;
  }
  function statusOn(date, id) { var e = S.history[date]; return e && e.items[id] ? e.items[id].status : null; }
  function isActed(st) { return st === 'done' || st === 'partial'; }

  // последняя дата (строго до beforeDate, или включительно), где активность сделана
  function lastCompletedBefore(id, beforeDate) {
    var best = null;
    for (var d in S.history) {
      if (d >= beforeDate) continue;
      var it = S.history[d].items[id];
      if (it && isActed(it.status)) { if (!best || d > best) best = d; }
    }
    return best;
  }
  function weekCount(id, weekKey) {
    var c = 0;
    for (var d in S.history) {
      if (mondayOf(d) !== weekKey) continue;
      var it = S.history[d].items[id];
      if (it) { if (it.status === 'done') c += 1; else if (it.status === 'partial') c += 0.5; } // частично = пол-занятия
    }
    return c;
  }
  function weekMinutes(id, weekKey) {
    var m = 0;
    for (var d in S.history) {
      if (mondayOf(d) !== weekKey) continue;
      var it = S.history[d].items[id];
      if (it && isActed(it.status)) m += (it.minutes || 0);
    }
    return m;
  }

  // Сводка недельной цели для активности (для прогресс-баров)
  function weeklyGoal(act, date) {
    var wk = mondayOf(date), c = act.cadence;
    if (c.type === 'timesPerWeek') return { kind: 'count', have: weekCount(act.id, wk), need: c.n, unit: 'раз' };
    if (c.type === 'weekly') return { kind: 'count', have: weekCount(act.id, wk), need: c.n || 1, unit: 'раз' };
    if (c.type === 'hoursPerWeek') return { kind: 'hours', have: weekMinutes(act.id, wk) / 60, need: c.hours, unit: 'ч' };
    if (c.type === 'everyOtherDay') return { kind: 'count', have: weekCount(act.id, wk), need: 3, unit: 'раз' };
    if (c.type === 'daily') return { kind: 'count', have: weekCount(act.id, wk), need: 7, unit: 'дн' };
    return null;
  }

  /* ---------- "положено ли сегодня" ---------- */
  function isDue(act, date) {
    if (statusOn(date, act.id)) return false; // уже отмечено сегодня (done/partial/skip)
    var c = act.cadence, wk = mondayOf(date);
    switch (c.type) {
      case 'daily': return true;
      case 'everyOtherDay': {
        var last = lastCompletedBefore(act.id, date);
        if (!last) return true;
        return daysBetween(last, date) >= 2;
      }
      case 'timesPerWeek': return weekCount(act.id, wk) < c.n;
      case 'weekly': return weekCount(act.id, wk) < (c.n || 1);
      case 'hoursPerWeek': return weekMinutes(act.id, wk) < c.hours * 60;
      default: return true;
    }
  }

  // насколько «горит» (для сортировки внутри приоритета): чем больше — тем нужнее сегодня
  function urgency(act, date) {
    var wk = mondayOf(date), c = act.cadence;
    var dow = (parseYmd(date).getDay() + 6) % 7;       // 0=Пн .. 6=Вс
    var daysLeft = 7 - dow;                             // включая сегодня
    if (c.type === 'timesPerWeek' || c.type === 'weekly') {
      var need = (c.n || 1) - weekCount(act.id, wk);
      return need <= 0 ? 0 : need / daysLeft;           // >1 => надо чаще раза в день
    }
    if (c.type === 'hoursPerWeek') {
      var deficit = c.hours * 60 - weekMinutes(act.id, wk);
      return deficit <= 0 ? 0 : (deficit / 60) / daysLeft;
    }
    if (c.type === 'everyOtherDay') {
      var last = lastCompletedBefore(act.id, date);
      return last ? Math.min(3, daysBetween(last, date)) : 3;
    }
    return 0.5;
  }

  /* ---------- сборка дня (умный авто-движок) ---------- */
  // Пересобирает ТОЛЬКО незавершённые задачи (todo), сохраняя уже отмеченные.
  function generate(date, budgetMin) {
    var e = dayEntry(date, true);
    if (typeof budgetMin === 'number') e.budgetMin = budgetMin;
    budgetMin = e.budgetMin;

    // вычистить прежние todo, КРОМЕ зафиксированных вручную (locked) — их сохраняем
    for (var id in e.items) if (e.items[id].status === 'todo' && !e.items[id].locked) delete e.items[id];

    // занятое время = сделанное + зафиксированные вручную todo (вычитаются из бюджета)
    var used = 0;
    for (var id2 in e.items) {
      var it = e.items[id2], a0 = activity(id2);
      if (a0 && a0.budget) { if (isActed(it.status)) used += (it.minutes || 0); else if (it.status === 'todo' && it.locked) used += (it.est || 0); }
    }
    var remaining = Math.max(0, budgetMin - used);

    // кандидаты: активные, положенные сегодня, ещё не размещённые (исключаем locked/отмеченные)
    var cands = S.activities.filter(function (a) { return a.active !== false && !e.items[a.id] && isDue(a, date); });

    var free = cands.filter(function (a) { return !a.budget; });
    var budgeted = cands.filter(function (a) { return a.budget; });

    budgeted.sort(function (a, b) {
      var pr = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (pr) return pr;
      var ur = urgency(b, date) - urgency(a, date);
      if (ur) return ur;
      return b.xp - a.xp;
    });

    var MIN_SESSION = 25; // минимальный осмысленный сеанс для «сокращённого» варианта
    var deferred = [];
    function place(a, est, reduced) {
      var baseXp = reduced && a.est > 0 ? Math.max(5, Math.round(a.xp * est / a.est)) : a.xp;
      e.items[a.id] = { status: 'todo', est: est, baseXp: baseXp, minutes: 0, xp: 0, skill: a.skill, reduced: !!reduced };
    }

    free.forEach(function (a) { place(a, a.est, false); });

    budgeted.forEach(function (a) {
      if (a.priority === 'must') { place(a, a.est, false); remaining -= a.est; return; }
      if (a.est <= remaining) { place(a, a.est, false); remaining -= a.est; return; }
      // целиком не влезает: важной задаче отдаём остаток времени сокращённым сеансом,
      // чтобы глубокая работа не уступала мелочи
      if (a.priority === 'high' && remaining >= MIN_SESSION) {
        var red = Math.min(a.est, remaining);
        place(a, red, true); remaining -= red; return;
      }
      deferred.push(a.id);
    });
    e.deferred = deferred;
    save();
    return e;
  }

  function recomputeAuto(date) {
    var e = dayEntry(date, true);
    if (e.budgetMode === 'auto') e.budgetMin = autoBudgetMinutes(e.busyMin || 0);
    return e;
  }
  function ensureToday() {
    var t = todayStr();
    var e = S.history[t]; var fresh = false;
    if (!e) { e = dayEntry(t, true); fresh = true; }
    migrateDay(e);
    var hasItems = e.items && Object.keys(e.items).length > 0;
    if (e.budgetMode === 'auto') {
      var nb = autoBudgetMinutes(e.busyMin || 0);     // подстраиваемся под текущее время
      if (fresh || !hasItems || nb !== e.budgetMin) { e.budgetMin = nb; return generate(t); }
    } else if (!hasItems) { return generate(t); }
    save();
    return e;
  }

  /* ---------- отметки ---------- */
  function mark(date, id, status) {
    var act = activity(id);
    var e = dayEntry(date, true);
    var prev = e.items[id] || {};
    // берём запланированные est/xp из задачи (учитывает сокращённые сеансы), иначе из шаблона
    var estPlan = prev.est != null ? prev.est : (act ? act.est : 0);
    var base = prev.baseXp != null ? prev.baseXp : (act ? act.xp : 0);
    var skill = prev.skill != null ? prev.skill : (act ? act.skill : null);
    var minutes = 0, xp = 0;
    if (status === 'done') { minutes = estPlan; xp = base; }
    else if (status === 'partial') { minutes = Math.round(estPlan / 2); xp = Math.floor(base / 2); }
    // skip => 0/0
    e.items[id] = { status: status, est: estPlan, baseXp: base, minutes: minutes, xp: xp, skill: skill, reduced: prev.reduced || false };
    save();
  }
  function clearMark(date, id) {
    var e = S.history[date]; if (!e) return;
    var act = activity(id);
    var prev = e.items[id] || {};
    // сохраняем запланированные параметры (в т.ч. сокращённую сессию), а не сбрасываем в полную
    e.items[id] = {
      status: 'todo',
      est: prev.est != null ? prev.est : (act ? act.est : 0),
      baseXp: prev.baseXp != null ? prev.baseXp : (act ? act.xp : 0),
      minutes: 0, xp: 0,
      skill: prev.skill != null ? prev.skill : (act ? act.skill : null),
      reduced: prev.reduced || false
    };
    save();
  }
  function setBudget(date, budgetMin) { generate(date, budgetMin); }
  function setBusyHours(date, h) { var e = dayEntry(date, true); e.busyMin = Math.max(0, Math.round((h || 0) * 60)); e.budgetMode = 'auto'; e.budgetMin = autoBudgetMinutes(e.busyMin); return generate(date); }
  function setManualMinutes(date, min) { var e = dayEntry(date, true); e.budgetMode = 'manual'; e.busyMin = 0; e.budgetMin = Math.max(0, Math.round(min)); return generate(date); }
  function adjustBudget(date, delta) { var e = dayEntry(date, true); e.budgetMode = 'manual'; e.budgetMin = Math.max(0, e.budgetMin + delta); return generate(date); }
  function useRemainingOfDay(date) { var e = dayEntry(date, true); e.budgetMode = 'auto'; e.busyMin = 0; e.budgetMin = autoBudgetMinutes(0); return generate(date); }
  function useFullDay(date) { var e = dayEntry(date, true); e.budgetMode = 'manual'; e.busyMin = 0; e.budgetMin = S.settings.defaultBudgetMin; return generate(date); }
  // правка времени конкретного дела на сегодня → фиксируем (locked) и пересобираем остальное
  function setTaskTime(date, id, newMin) {
    var a = activity(id), e = dayEntry(date, true), it = e.items[id];
    if (it && it.status !== 'todo') return e;            // завершённые не трогаем
    if (!it) it = e.items[id] = { status: 'todo', skill: a ? a.skill : null };
    newMin = Math.max(0, Math.round(newMin));
    var nom = (a && a.est) ? a.est : (newMin || 1);
    it.est = newMin; it.locked = true; it.minutes = 0; it.xp = 0; it.status = 'todo';
    it.reduced = !!(a && a.est && newMin < a.est);
    it.baseXp = a ? Math.max(5, Math.round(a.xp * Math.min(newMin, nom) / nom)) : (it.baseXp || 0); // XP не раздувается выше номинала
    return generate(date);
  }
  function unlockTask(date, id) { var e = dayEntry(date, true); if (e.items[id] && e.items[id].status === 'todo') { delete e.items[id]; } return generate(date); }
  function completeOnboarding(opts) {
    opts = opts || {};
    if (opts.budgetMin != null) S.settings.defaultBudgetMin = Math.max(30, Math.round(opts.budgetMin));
    if (opts.dayEndHour != null) S.settings.dayEndHour = opts.dayEndHour;
    S.onboarded = true; save();
    var t = todayStr(); var e = dayEntry(t, true); e.budgetMode = 'auto'; e.busyMin = 0; e.budgetMin = autoBudgetMinutes(0);
    return generate(t);
  }
  function isOnboarded() { return !!S.onboarded; }

  /* ---------- производные XP / уровни / стрики ---------- */
  var READING_XP = 15;

  function deriveXP() {
    var total = 0, skills = {};
    function add(skill, n) { if (skill) skills[skill] = (skills[skill] || 0) + n; total += n; }
    for (var d in S.history) {
      var items = S.history[d].items;
      for (var id in items) { var it = items[id]; if (it.xp) add(it.skill, it.xp); }
    }
    S.reading.forEach(function (r) {
      if (!r.done) return;
      add('reading', READING_XP);
      var topicSkill = r.topic === 'Писательство' ? 'writing' : (r.topic === 'Геймдизайн' || r.topic === 'Левелдизайн' ? 'gamedev' : null);
      if (topicSkill) add(topicSkill, Math.round(READING_XP / 2));
    });
    for (var aid in (S.articlesRead || {})) add('reading', 20);   // +20 за прочитанную статью
    total += treeXP();   // бонусы за градации дерева навыков → общий уровень
    return { total: total, skills: skills };
  }

  function pointsOn(date) {
    var e = S.history[date]; if (!e) return 0; var p = 0;
    for (var id in e.items) p += (e.items[id].xp || 0);
    return p;
  }

  // день «закрыт» (для стрика). В обычный день — все обязательные (must daily) сделаны.
  // В «занятый»/защищённый день (мало времени) достаточно хотя бы одного обязательного — стрик не рвём.
  function dayComplete(date) {
    var e = S.history[date]; if (!e) return false;
    var musts = S.activities.filter(function (a) { return a.active !== false && a.priority === 'must' && a.cadence.type === 'daily'; });
    if (!musts.length) return false;
    var acted = 0, meaningfulActed = 0;
    for (var i = 0; i < musts.length; i++) {
      var m = musts[i], it = e.items[m.id];
      if (it && isActed(it.status)) { acted++; if (m.budget || m.xp >= 15) meaningfulActed++; } // не считаем «Отдых»
    }
    var protectedDay = (e.budgetMin != null && e.budgetMin <= 90); // короткий/занятой день
    return protectedDay ? meaningfulActed >= 1 : acted === musts.length;
  }
  function streak() {
    var t = todayStr(), n = 0;
    // если сегодня уже закрыт — считаем с сегодня; иначе со вчера (сегодня ещё можно добить — не рвём)
    var cur = dayComplete(t) ? t : addDays(t, -1);
    while (dayComplete(cur)) { n++; cur = addDays(cur, -1); }
    return n;
  }

  /* ---------- чтение ---------- */
  function toggleReading(idx) {
    var r = S.reading[idx]; if (!r) return;
    r.done = !r.done; r.doneDate = r.done ? todayStr() : null; save();
  }
  function obsidianURI(path) {
    return 'obsidian://open?vault=' + encodeURIComponent(S.settings.vaultName) + '&file=' + encodeURIComponent(path);
  }
  function nextReading() { for (var i = 0; i < S.reading.length; i++) if (!S.reading[i].done) return Object.assign({ idx: i }, S.reading[i]); return null; }

  /* ---------- песня недели ---------- */
  function startSong(name) {
    if (S.song.current) finishSong(false);
    S.song.current = name;
    S.song.startedDate = todayStr();
    S.song.checkpoints = LH.DEFAULTS.songCheckpoints.map(function (l) { return { label: l, done: false }; });
    save();
  }
  function toggleCheckpoint(i) { var c = S.song.checkpoints[i]; if (c) { c.done = !c.done; save(); } }
  function finishSong(addToHistory) {
    if (S.song.current && addToHistory !== false) S.song.history.push({ name: S.song.current, date: todayStr() });
    S.song.current = ''; S.song.startedDate = null; S.song.checkpoints = []; save();
  }

  /* ---------- активности (редактирование) ---------- */
  function upsertActivity(a) {
    for (var i = 0; i < S.activities.length; i++) if (S.activities[i].id === a.id) { S.activities[i] = a; save(); return; }
    S.activities.push(a); save();
  }
  function removeActivity(id) { S.activities = S.activities.filter(function (a) { return a.id !== id; }); save(); }
  function toggleActivity(id) { var a = activity(id); if (a) { a.active = a.active === false; save(); } }

  /* ---------- ДЕРЕВО НАВЫКОВ ---------- */
  function TR() { return window.LH.TREE; }
  function treeNode(id) { return TR() ? TR().node(id) : null; }
  function nodeGrade(id) { return (S.tree[id] && S.tree[id].grade) || 0; }
  // часы из узла = ручная база (сид/лог) + выведенные из истории дел, привязанных к узлу (без двойного счёта при переотметках)
  function taskHoursForNode(id) {
    var m = 0;
    for (var d in S.history) { var items = S.history[d].items; for (var iid in items) { var a = activity(iid); if (a && a.node === id && isActed(items[iid].status)) m += (items[iid].minutes || 0); } }
    return m / 60;
  }
  function nodeHours(id) { return ((S.tree[id] && S.tree[id].baseHours) || 0) + taskHoursForNode(id); }
  function hoursForGrade(node, grade) { var b = (TR().BANDS[node.size] || TR().BANDS.M); return b[Math.max(0, Math.min(3, grade - 1))]; }
  function canAdvance(id) { var nd = treeNode(id); if (!nd) return false; var g = nodeGrade(id); if (g >= 4) return false; if (g < 1) return true; return nodeHours(id) >= hoursForGrade(nd, g + 1); }
  function prereqMet(id) { var nd = treeNode(id); if (!nd) return true; return (nd.prereq || []).every(function (p) { return nodeGrade(p) >= 2; }); }
  function ensureProg(id) { if (!S.tree[id]) S.tree[id] = { grade: 0, baseHours: 0 }; return S.tree[id]; }
  function startNode(id) { var p = ensureProg(id); if (p.grade < 1) p.grade = 1; p.active = true; save(); }
  function advanceNode(id) { var nd = treeNode(id); if (!nd) return false; var g = nodeGrade(id); if (g >= 1 && !canAdvance(id)) return false; if (g >= 4) return false; ensureProg(id).grade = g + 1; ensureProg(id).active = true; save(); return true; }
  function regressNode(id) { var p = ensureProg(id); p.grade = Math.max(0, p.grade - 1); save(); }
  function setGrade(id, grade) { var p = ensureProg(id); p.grade = Math.max(0, Math.min(4, grade)); if (p.grade >= 1) p.active = true; save(); }
  function toggleActiveNode(id) { var p = ensureProg(id); p.active = !p.active; if (p.active && p.grade < 1) p.grade = 1; save(); }
  function logNodeHours(id, h) { var p = ensureProg(id); p.baseHours = (p.baseHours || 0) + (h || 0); if (p.grade < 1) p.grade = 1; save(); }
  function treeXP() { var x = 0; for (var id in S.tree) { var g = S.tree[id].grade || 0; for (var gr = 2; gr <= g; gr++) x += (TR().GRADE_BONUS[gr] || 0); } return x; }
  function activeNodes() { var r = []; for (var id in S.tree) { if (S.tree[id].active && nodeGrade(id) < 4 && treeNode(id)) r.push(id); } return r; }
  function domainStats(domId) {
    var ns = TR().byDomain(domId), got = 0, tot = ns.length * 4;
    ns.forEach(function (nd) { got += nodeGrade(nd.id); });
    return { nodes: ns.length, grades: got, max: tot, pct: tot ? Math.round(100 * got / tot) : 0 };
  }
  function seedTree() {
    function set(id, grade) { var nd = TR().node(id); if (!nd) return; S.tree[id] = { grade: grade, baseHours: grade >= 2 ? hoursForGrade(nd, grade) : 0, active: false, confidence: 'low' }; }
    ['gd.what', 'gd.magic', 'gd.concept', 'gd.elements', 'gd.coreloop', 'gd.mechanics', 'gd.balance', 'gd.genres', 'gd.prisms'].forEach(function (id) { set(id, 2); });
    ['wr.story', 'wr.premise', 'wr.incite', 'wr.structure', 'wr.act', 'wr.scene', 'wr.dialogue', 'wr.char'].forEach(function (id) { set(id, 2); });
    ['wr.designprin', 'wr.22steps', 'wr.worldbuilding', 'wr.symbolweb'].forEach(function (id) { set(id, 1); });
    ['ld.fundamentals', 'ld.anatomy', 'ld.vislang', 'ld.prepro', 'ld.blockout', 'ld.scale', 'ld.wayfinding'].forEach(function (id) { set(id, 2); });
    ['ld.combat', 'ld.mp', 'ld.horror'].forEach(function (id) { set(id, 1); });
    set('kb.posture', 2); set('kb.notes', 2); set('kb.chords', 2); set('kb.rhythm', 1); set('kb.intervals', 1);
    set('eng.grammar', 3); set('eng.vocab', 3); set('eng.listening', 2); set('eng.speaking', 2); set('eng.reading', 2); set('eng.pronunciation', 1); set('eng.writing', 1);
    set('bl.ui', 1); set('bl.modeling', 1);
    ['gd.coreloop', 'gd.mechanics', 'wr.scene', 'wr.dialogue', 'ld.blockout'].forEach(function (id) { if (S.tree[id]) S.tree[id].active = true; });
  }

  /* ---------- СТАТЬИ ---------- */
  function allArticles() { return (window.LH.ARTICLES || []).concat(S.articlesExtra || []); }
  function articleRead(id) { return !!(S.articlesRead && S.articlesRead[id]); }
  function markArticle(id) { if (!S.articlesRead) S.articlesRead = {}; if (S.articlesRead[id]) delete S.articlesRead[id]; else S.articlesRead[id] = todayStr(); save(); }
  function todayFocusDomains() {
    var t = todayStr(), e = S.history[t], doms = {};
    if (e) for (var id in e.items) { var a = activity(id); if (a && a.node) doms[a.node.split('.')[0]] = true; }
    activeNodes().forEach(function (nid) { doms[nid.split('.')[0]] = true; });
    return doms;
  }
  function articleScore(art, focusDoms, activeSet) {
    var s = 0; (art.topics || []).forEach(function (tp) { if (activeSet[tp]) s += 3; });
    if (focusDoms[art.domain]) s += 2; if (articleRead(art.id)) s -= 100; return s;
  }
  function articlesSorted() {
    var fd = todayFocusDomains(), act = {}; activeNodes().forEach(function (n) { act[n] = true; });
    return allArticles().map(function (a) { return { a: a, s: articleScore(a, fd, act) }; })
      .sort(function (x, y) { return y.s - x.s; }).map(function (o) { return o.a; });
  }
  function buildBrief() {
    var act = activeNodes().map(function (n) { var x = treeNode(n); return x ? x.title : n; });
    var fd = Object.keys(todayFocusDomains());
    var known = []; for (var id in S.tree) { if ((S.tree[id].grade || 0) >= 3) { var x = treeNode(id); if (x) known.push(x.title); } }
    var read = []; allArticles().forEach(function (a) { if (articleRead(a.id)) read.push(a.url); });
    return { generatedFor: todayStr(), lang: 'ru,en', focusNodes: act, focusDomains: fd, alreadyMastered: known.slice(0, 40), excludeUrls: read, want: '≤10 интересных, НЕ банальных статей/видео под фокус; вернуть как массив JSON в формате articles.js (поля id,title,url,source,lang,domain,topics,difficulty,est,xp,whyNow)' };
  }
  function importArticles(text) {
    var arr; try { arr = JSON.parse(text); } catch (e) { throw new Error('Не похоже на JSON'); }
    if (!Array.isArray(arr)) throw new Error('Ожидался массив статей [ {…} ]');
    if (!S.articlesExtra) S.articlesExtra = [];
    var have = {}; allArticles().forEach(function (a) { have[a.url] = true; });
    var added = 0, skipped = 0;
    arr.forEach(function (o) {
      if (!o || !o.title || !o.url) { skipped++; return; }
      if (have[o.url]) { skipped++; return; }
      o.id = o.id || ('imp-' + Object.keys(have).length + '-' + (o.title.length));
      o.xp = o.xp || 20; o.domain = o.domain || ''; o.topics = o.topics || [];
      S.articlesExtra.push(o); have[o.url] = true; added++;
    });
    save(); return { added: added, skipped: skipped };
  }

  /* ---------- импорт/экспорт/сброс ---------- */
  function exportJSON() { return JSON.stringify(S, null, 2); }
  function importJSON(text) { var obj = JSON.parse(text); if (!obj || !obj.activities) throw new Error('Не похоже на бэкап LifeHelper'); S = obj; save(); }
  function reset() { S = blankState(); save(); }

  /* ---------- утилиты времени ---------- */
  function fmtMin(m) {
    m = Math.round(m); if (m <= 0) return '0 мин';
    var h = Math.floor(m / 60), mm = m % 60;
    return (h ? h + ' ч' : '') + (h && mm ? ' ' : '') + (mm ? mm + ' мин' : '');
  }

  LH.store = {
    load: load, save: save, state: state, activity: activity, skillMeta: skillMeta,
    todayStr: todayStr, ymd: ymd, parseYmd: parseYmd, addDays: addDays, mondayOf: mondayOf, daysBetween: daysBetween,
    levelInfo: levelInfo, skillLevelInfo: skillLevelInfo,
    isDue: isDue, urgency: urgency, generate: generate, ensureToday: ensureToday, setBudget: setBudget,
    nowMinutes: nowMinutes, minutesUntilDayEnd: minutesUntilDayEnd, autoBudgetMinutes: autoBudgetMinutes, fmtClock: fmtClock,
    setBusyHours: setBusyHours, setManualMinutes: setManualMinutes, adjustBudget: adjustBudget,
    useRemainingOfDay: useRemainingOfDay, useFullDay: useFullDay, recomputeAuto: recomputeAuto,
    setTaskTime: setTaskTime, unlockTask: unlockTask,
    completeOnboarding: completeOnboarding, isOnboarded: isOnboarded,
    dayEntry: dayEntry, weeklyGoal: weeklyGoal, weekCount: weekCount, weekMinutes: weekMinutes,
    mark: mark, clearMark: clearMark, deriveXP: deriveXP, pointsOn: pointsOn, dayComplete: dayComplete, streak: streak,
    toggleReading: toggleReading, obsidianURI: obsidianURI, nextReading: nextReading,
    startSong: startSong, toggleCheckpoint: toggleCheckpoint, finishSong: finishSong,
    upsertActivity: upsertActivity, removeActivity: removeActivity, toggleActivity: toggleActivity,
    exportJSON: exportJSON, importJSON: importJSON, reset: reset, fmtMin: fmtMin,
    PRIORITY_RANK: PRIORITY_RANK,
    // дерево навыков
    treeNode: treeNode, nodeGrade: nodeGrade, nodeHours: nodeHours, hoursForGrade: hoursForGrade,
    canAdvance: canAdvance, prereqMet: prereqMet, startNode: startNode, advanceNode: advanceNode,
    regressNode: regressNode, setGrade: setGrade, toggleActiveNode: toggleActiveNode, logNodeHours: logNodeHours,
    treeXP: treeXP, activeNodes: activeNodes, domainStats: domainStats,
    // статьи
    allArticles: allArticles, articleRead: articleRead, markArticle: markArticle,
    articlesSorted: articlesSorted, buildBrief: buildBrief, importArticles: importArticles
  };
})(window.LH);
