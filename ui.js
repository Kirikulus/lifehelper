/* LifeHelper — интерфейс. */
window.LH = window.LH || {};
(function (LH) {
  'use strict';
  var store = LH.store;
  var TAB = 'today';
  var TREE_DOM = 'gd';
  var OPEN_NODE = null;
  var app, view;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(sel, root) { return (root || document).querySelector(sel); }

  function greeting() {
    var h = new Date().getHours();
    if (h < 5) return 'Доброй ночи';
    if (h < 12) return 'Доброе утро';
    if (h < 18) return 'Добрый день';
    return 'Добрый вечер';
  }
  function dateLabel(s) {
    var d = store.parseYmd(s);
    var days = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
    var mon = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
    return days[d.getDay()] + ', ' + d.getDate() + ' ' + mon[d.getMonth()];
  }
  function cadenceLabel(a) {
    var c = a.cadence;
    if (c.type === 'daily') return 'каждый день';
    if (c.type === 'everyOtherDay') return 'через день';
    if (c.type === 'timesPerWeek') return c.n + '× в неделю';
    if (c.type === 'weekly') return (c.n || 1) + '× в неделю';
    if (c.type === 'hoursPerWeek') return c.hours + ' ч в неделю';
    return '';
  }
  var PRI_LABEL = { must: 'обязательно', high: 'важно', normal: 'обычное', flex: 'по желанию' };

  function bar(pct, cls) { return '<div class="bar"><div class="bar-fill ' + (cls || '') + '" style="width:' + Math.max(0, Math.min(100, pct)) + '%"></div></div>'; }
  function endLabel(h) { return (h >= 24 ? '00' : String(h).padStart(2, '0')) + ':00'; }

  // Вечерние итоги дня — мягкий рекап (показывается ближе к концу дня)
  function eveningSummary(t, e) {
    var s = store.state().settings;
    if (store.nowMinutes() < (s.dayEndHour - 3) * 60) return '';
    var ids = Object.keys(e.items); if (!ids.length) return '';
    var doneN = 0, partN = 0;
    ids.forEach(function (id) { var st = e.items[id].status; if (st === 'done') doneN++; else if (st === 'partial') partN++; });
    var deferred = (e.deferred || []).length;
    var pts = store.pointsOn(t);
    return '<div class="card evening">' +
      '<div class="ev-h">🌙 Итоги дня</div>' +
      '<div class="ev-main">Сделано <b>' + doneN + '</b>' + (partN ? ' (+' + partN + ' частично)' : '') + ' из ' + ids.length + ' · <b>+' + pts + ' XP</b></div>' +
      (deferred ? '<div class="muted small">Отложено ' + deferred + ' — вернётся завтра по графику, ничего не теряется.</div>'
                : '<div class="muted small">Всё запланированное закрыто. Красавчик 🎉</div>') +
    '</div>';
  }

  // «Сейчас» — одно понятное следующее действие (самая приоритетная незакрытая задача дня)
  function nextActionCard(e) {
    var ids = Object.keys(e.items).filter(function (id) {
      var a = store.activity(id); return a && a.budget && e.items[id].status === 'todo';
    });
    if (!ids.length) return '';
    ids.sort(function (x, y) {
      var ax = store.activity(x), ay = store.activity(y);
      var pr = store.PRIORITY_RANK[ax.priority] - store.PRIORITY_RANK[ay.priority];
      if (pr) return pr;
      return (e.items[y].baseXp || 0) - (e.items[x].baseXp || 0);
    });
    var id = ids[0], a = store.activity(id), it = e.items[id];
    var isReading = a.skill === 'reading';
    return '<div class="card next-action">' +
      '<div class="na-label">▶ Сейчас займись</div>' +
      '<div class="na-title">' + esc(a.icon) + ' ' + esc(a.name) + '</div>' +
      '<div class="muted small">~' + store.fmtMin(it.est) + (it.reduced ? ' · сокращённо' : '') + ' · +' + (it.baseXp || 0) + ' XP</div>' +
      '<div class="na-btns">' +
        (isReading ? '<button class="btn ghost" data-action="nav" data-tab="reading">К чтению</button>' : '') +
        '<button class="btn done" data-action="mark" data-id="' + esc(id) + '" data-status="done">✓ Сделал</button>' +
        '<button class="btn part" data-action="mark" data-id="' + esc(id) + '" data-status="partial">½</button>' +
      '</div>' +
    '</div>';
  }

  /* ---------- TOPBAR ---------- */
  function renderTop() {
    var xp = store.deriveXP();
    var li = store.levelInfo(xp.total);
    var t = store.todayStr();
    return '' +
      '<div class="topbar">' +
        '<div class="lvl-badge">' + li.level + '</div>' +
        '<div class="lvl-main">' +
          '<div class="lvl-row"><b>Уровень ' + li.level + '</b><span class="muted">' + xp.total + ' XP</span></div>' +
          bar(li.pct) +
          '<div class="lvl-sub muted">' + li.into + ' / ' + li.span + ' до следующего</div>' +
        '</div>' +
        '<div class="streak" title="Дней подряд с обязательным">🔥 ' + store.streak() + '</div>' +
      '</div>' +
      '<div class="today-pts">Сегодня: <b>+' + store.pointsOn(t) + ' XP</b></div>';
  }

  /* ---------- TODAY ---------- */
  function renderToday() {
    var t = store.todayStr();
    var e = store.ensureToday();
    var budget = e.budgetMin;

    // суммарно по бюджетным задачам
    var plannedMin = 0, usedMin = 0;
    var ids = Object.keys(e.items);
    ids.forEach(function (id) { var a = store.activity(id); var it = e.items[id]; if (a && a.budget) { plannedMin += (it.est != null ? it.est : a.est); if (it.status === 'done' || it.status === 'partial') usedMin += (it.minutes || 0); } });

    // разложить по группам
    var free = [], must = [], rest = [];
    ids.forEach(function (id) {
      var a = store.activity(id); if (!a) return;
      if (!a.budget) free.push(a);
      else if (a.priority === 'must') must.push(a);
      else rest.push(a);
    });
    function ord(a) { return store.PRIORITY_RANK[a.priority]; }
    rest.sort(function (a, b) { return ord(a) - ord(b); });

    var s = store.state().settings;
    var remNow = store.minutesUntilDayEnd();
    var reserve = budget - plannedMin;
    var busyH = Math.round((e.busyMin || 0) / 60 * 10) / 10;
    var modeHint = e.budgetMode === 'auto' ? 'подстроено под остаток дня' : 'задано вручную';

    var html = '';
    html += '<div class="hello">' + greeting() + '! <span class="muted">' + dateLabel(t) + '</span></div>';
    html += nextActionCard(e);
    html += eveningSummary(t, e);

    // бюджет с учётом времени суток
    html += '<div class="card budget">' +
      '<div class="cap-strip">' +
        '<div class="cap"><b>' + store.fmtMin(budget) + '</b><span>свободно</span></div>' +
        '<div class="cap"><b>' + store.fmtMin(plannedMin) + '</b><span>расписано</span></div>' +
        '<div class="cap' + (reserve < 0 ? ' over' : '') + '"><b>' + store.fmtMin(Math.abs(reserve)) + '</b><span>' + (reserve < 0 ? 'перебор' : 'резерв') + '</span></div>' +
      '</div>' +
      '<div class="muted small cap-sub">Сейчас ' + store.fmtClock() + ' · до ' + endLabel(s.dayEndHour) + ' ~' + store.fmtMin(remNow) + ' · ' + modeHint + '</div>' +
      '<div class="busy-row"><span class="busy-label">Буду занят сегодня</span>' +
        '<div class="stepper">' +
          '<button class="step" data-action="busy-step" data-delta="-0.5">−</button>' +
          '<input id="busy-input" class="busy-input" type="number" min="0" step="0.5" inputmode="decimal" value="' + busyH + '">' +
          '<span class="busy-unit">ч</span>' +
          '<button class="step" data-action="busy-step" data-delta="0.5">+</button>' +
        '</div>' +
      '</div>' +
      '<div class="budget-btns">' +
        '<button class="chip" data-action="use-remaining">Остаток дня</button>' +
        '<button class="chip" data-action="use-full">Полный день</button>' +
        '<button class="chip" data-action="budget-adj" data-delta="-30">−30м</button>' +
        '<button class="chip" data-action="budget-adj" data-delta="30">+30м</button>' +
        '<button class="chip ghost" data-action="regen">↻ Пересобрать</button>' +
      '</div>' +
    '</div>';

    // обязательное/фон
    if (free.length) {
      html += '<div class="section-h">Каждый день</div>';
      free.forEach(function (a) { html += itemCard(a, e.items[a.id], t); });
    }
    // план
    var planList = must.concat(rest);
    html += '<div class="section-h">План на сегодня <span class="muted">(' + planList.length + ')</span></div>';
    if (!planList.length) html += '<div class="card muted">На сегодня по кадансу ничего обязательного — отдохни или загляни в «Чтение».</div>';
    planList.forEach(function (a) { html += itemCard(a, e.items[a.id], t); });

    // отложено
    if (e.deferred && e.deferred.length) {
      html += '<div class="section-h">Отложено — не хватило времени</div>';
      e.deferred.forEach(function (id) {
        var a = store.activity(id); if (!a) return;
        html += '<div class="card item deferred">' +
          '<div class="item-main"><span class="ic">' + esc(a.icon) + '</span><div><div class="item-name">' + esc(a.name) + '</div><div class="muted small">' + store.fmtMin(a.est) + ' · ' + PRI_LABEL[a.priority] + '</div></div></div>' +
          '<button class="btn small" data-action="force" data-id="' + esc(a.id) + '">+ В день</button>' +
        '</div>';
      });
    }

    return html;
  }

  function itemCard(a, it, date) {
    var st = it ? it.status : 'todo';
    var estPlan = it && it.est != null ? it.est : a.est;
    var baseXp = it && it.baseXp != null ? it.baseXp : a.xp;
    var reduced = !!(it && it.reduced);
    var goal = store.weeklyGoal(a, date);
    var goalHtml = '';
    if (goal) {
      var have = goal.kind === 'hours' ? (Math.round(goal.have * 10) / 10) : goal.have;
      var pct = goal.need ? 100 * goal.have / goal.need : 0;
      goalHtml = '<div class="goal">' + bar(pct, pct >= 100 ? 'ok' : '') + '<span class="muted small">' + have + ' / ' + goal.need + ' ' + goal.unit + ' за неделю</span></div>';
    }
    var done = st === 'done', partial = st === 'partial', skip = st === 'skip';
    var locked = !!(it && it.locked);
    var cls = 'card item' + (done ? ' done' : '') + (partial ? ' partial' : '') + (skip ? ' skip' : '');
    // время показываем степпером (для todo-дел с бюджетом); в meta — только каданс, без дублей
    var meta = (a.budget && st !== 'todo' ? store.fmtMin(estPlan) + (reduced ? ' · сокращ.' : '') + ' · ' : '') + cadenceLabel(a);
    var nodeHint = (a.node && store.treeNode(a.node)) ? '<div class="muted small node-hint">🌳 качает: ' + esc(store.treeNode(a.node).title) + '</div>' : '';
    var timeRow = (a.budget && st === 'todo')
      ? '<div class="time-row"><button class="step sm" data-action="task-time" data-id="' + esc(a.id) + '" data-delta="-15">−</button>' +
        '<span class="time-val">' + store.fmtMin(estPlan) + (locked ? ' 🔒' : '') + (reduced ? ' · сокращ.' : '') + '</span>' +
        '<button class="step sm" data-action="task-time" data-id="' + esc(a.id) + '" data-delta="15">+</button>' +
        (locked ? '<button class="btn small ghost" data-action="task-unlock" data-id="' + esc(a.id) + '" title="Сбросить">авто</button>' : '') +
        '</div>'
      : '';
    var actions;
    if (st === 'todo') {
      actions = '<div class="item-actions">' +
        '<button class="btn done" data-action="mark" data-id="' + esc(a.id) + '" data-status="done" title="Сделано">✓ +' + baseXp + '</button>' +
        '<button class="btn part" data-action="mark" data-id="' + esc(a.id) + '" data-status="partial" title="Частично">½</button>' +
        '<button class="btn skip" data-action="mark" data-id="' + esc(a.id) + '" data-status="skip" title="Пропуск">✕</button>' +
      '</div>';
    } else {
      var lbl = done ? '✓ сделано +' + (it.xp || 0) : partial ? '½ частично +' + (it.xp || 0) : '✕ пропущено';
      actions = '<div class="item-actions"><span class="status-pill ' + st + '">' + lbl + '</span>' +
        '<button class="btn small ghost" data-action="unmark" data-id="' + esc(a.id) + '">↺</button></div>';
    }
    return '<div class="' + cls + '">' +
      '<div class="item-main"><span class="ic">' + esc(a.icon) + '</span>' +
        '<div class="item-body"><div class="item-name">' + esc(a.name) + '</div>' +
        '<div class="muted small">' + esc(meta) + '</div>' +
        (a.note ? '<div class="muted small note">' + esc(a.note) + '</div>' : '') +
        nodeHint +
        timeRow +
        goalHtml +
        '</div>' +
      '</div>' + actions +
    '</div>';
  }

  function songCard() {
    var s = store.state().song;
    if (!s.current) {
      return '<div class="card song"><div class="song-h">🎹 Песня недели</div>' +
        '<div class="muted small">Цель — каждую неделю играть новую песню. Начни разбор:</div>' +
        '<button class="btn" data-action="song-start">▶ Начать песню</button></div>';
    }
    var done = s.checkpoints.filter(function (c) { return c.done; }).length;
    var html = '<div class="card song"><div class="song-h">🎹 ' + esc(s.current) + ' <span class="muted small">' + done + '/' + s.checkpoints.length + '</span></div>';
    s.checkpoints.forEach(function (c, i) {
      html += '<label class="cp"><input type="checkbox" data-action="cp" data-i="' + i + '"' + (c.done ? ' checked' : '') + '><span>' + esc(c.label) + '</span></label>';
    });
    html += '<div class="song-btns"><button class="btn small ' + (done === s.checkpoints.length ? 'done' : 'ghost') + '" data-action="song-done">🏆 Готова (+60 XP)</button>' +
      '<button class="btn small ghost" data-action="song-start">Сменить</button></div></div>';
    return html;
  }

  /* ---------- PROGRESS ---------- */
  function renderProgress() {
    var xp = store.deriveXP();
    var li = store.levelInfo(xp.total);
    var t = store.todayStr();
    var html = '';
    html += '<div class="card big-lvl"><div class="big-num">' + li.level + '</div><div><div class="muted">Общий уровень</div><div>' + xp.total + ' XP · до след. ' + li.toNext + '</div>' + bar(li.pct) + '</div></div>';

    // 7 дней
    var days = [], maxp = 1;
    for (var i = 6; i >= 0; i--) { var d = store.addDays(t, -i); var p = store.pointsOn(d); days.push({ d: d, p: p }); if (p > maxp) maxp = p; }
    html += '<div class="card"><div class="section-h flat">Последние 7 дней</div><div class="spark">';
    days.forEach(function (x) {
      var h = Math.round(8 + 52 * x.p / maxp);
      var wd = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'][store.parseYmd(x.d).getDay()];
      html += '<div class="spark-col"><div class="spark-bar' + (x.d === t ? ' today' : '') + '" style="height:' + h + 'px" title="' + x.p + ' XP"></div><span class="muted small">' + wd + '</span></div>';
    });
    html += '</div></div>';

    // навыки
    html += '<div class="section-h">Навыки</div><div class="skills">';
    store.state().skillsMeta.forEach(function (sk) {
      var sx = xp.skills[sk.id] || 0; var sl = store.skillLevelInfo(sx);
      html += '<div class="card skill"><div class="skill-top"><span class="ic">' + sk.icon + '</span><div class="skill-name">' + esc(sk.name) + '</div><span class="pill">Lv ' + sl.level + '</span></div>' + bar(sl.pct) + '<div class="muted small">' + sx + ' XP</div></div>';
    });
    html += '</div>';

    // недельные цели
    html += '<div class="section-h">Цели недели</div>';
    store.state().activities.filter(function (a) { return a.active !== false && a.budget; }).forEach(function (a) {
      var g = store.weeklyGoal(a, t); if (!g) return;
      var have = g.kind === 'hours' ? Math.round(g.have * 10) / 10 : g.have;
      var pct = g.need ? 100 * g.have / g.need : 0;
      html += '<div class="card goal-row"><div class="goal-row-top"><span>' + esc(a.icon) + ' ' + esc(a.name) + '</span><span class="muted small">' + have + '/' + g.need + ' ' + g.unit + '</span></div>' + bar(pct, pct >= 100 ? 'ok' : '') + '</div>';
    });
    return html;
  }

  /* ---------- TREE (дерево навыков) ---------- */
  function tnodeCard(nd) {
    var T = LH.TREE, g = store.nodeGrade(nd.id), hours = store.nodeHours(nd.id);
    var met = store.prereqMet(nd.id), canAdv = store.canAdvance(nd.id);
    var p = store.state().tree[nd.id], active = !!(p && p.active);
    var dots = '';
    for (var gi = 1; gi <= 4; gi++) {
      var cls = gi <= g ? 'on' : (gi === g + 1 && (g < 1 || canAdv) ? 'next' : '');
      dots += '<span class="tg ' + cls + '" title="' + T.GRADE_LABEL[gi] + '">' + T.GRADE_ICON[gi] + '</span>';
    }
    var prog;
    if (g >= 1 && g < 4) {
      var need = store.hoursForGrade(nd, g + 1), pct = need ? 100 * hours / need : 0;
      prog = '<div class="tprog">' + bar(Math.min(100, pct), canAdv ? 'ok' : '') + '<span class="muted small">' + (Math.round(hours * 10) / 10) + ' / ' + need + ' ч до «' + T.GRADE_LABEL[g + 1] + '»</span></div>';
    } else if (g >= 4) prog = '<div class="muted small">👑 мастер · ' + (Math.round(hours * 10) / 10) + ' ч</div>';
    else prog = '<div class="muted small">не начато · размер ' + nd.size + '</div>';
    var btns = '';
    if (g === 0) btns += '<button class="btn small done" data-action="node-start" data-id="' + esc(nd.id) + '">Начать</button>';
    else if (g < 4) btns += '<button class="btn small ' + (canAdv ? 'done' : 'ghost') + '" data-action="node-adv" data-id="' + esc(nd.id) + '"' + (canAdv ? '' : ' disabled') + '>→ ' + T.GRADE_LABEL[g + 1] + '</button>';
    if (g >= 1) btns += '<button class="btn small ghost" data-action="node-log" data-id="' + esc(nd.id) + '" title="+1 час практики">+1ч</button>';
    btns += '<button class="btn small ghost' + (active ? ' staron' : '') + '" data-action="node-active" data-id="' + esc(nd.id) + '" title="Активный навык">' + (active ? '★' : '☆') + '</button>';
    if (g > 1) btns += '<button class="btn small ghost" data-action="node-down" data-id="' + esc(nd.id) + '" title="Понизить">↓</button>';
    var hint = met ? '' : '<div class="muted small tprereq">рекоменд. сначала: ' + nd.prereq.map(function (pid) { var x = store.treeNode(pid); return x ? x.title : pid; }).join(', ') + '</div>';
    return '<div class="tnode g' + g + (active ? ' active' : '') + '">' +
      '<div class="tnode-top"><span class="tnode-title">' + esc(nd.title) + '</span><span class="tnode-dots">' + dots + '</span></div>' +
      prog + hint + '<div class="tnode-btns">' + btns + '</div></div>';
  }
  function truncate(s, n) { return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function gradeColor(g) { return ['#3a4250', '#4a5f86', '#6c8cff', '#3ecf8e', '#ffc25a'][g] || '#3a4250'; }

  // Визуальное дерево домена: ствол по центру, узлы-ветви по сторонам, станции-тиры, флаг в конце
  function renderTreeSVG(domId) {
    var T = LH.TREE, ns = T.byDomain(domId);
    var W = 360, cx = W / 2, pad = 18, rowH = 60, boxW = 150, boxH = 46;
    var y = pad, body = '', lastNodeY = pad;
    for (var tier = 1; tier <= 5; tier++) {
      var arr = ns.filter(function (x) { return x.tier === tier; });
      if (!arr.length) continue;
      var stationY = y + 12;
      body += '<text x="' + cx + '" y="' + (y + 2) + '" text-anchor="middle" class="svg-tier">T' + tier + ' · ' + T.TIER_LABEL[tier] + '</text>';
      body += '<circle cx="' + cx + '" cy="' + stationY + '" r="6" class="svg-station"/>';
      y = stationY + 20;
      arr.forEach(function (nd, i) {
        var g = store.nodeGrade(nd.id), p = store.state().tree[nd.id], active = !!(p && p.active);
        var nodeY = y, midY = y + boxH / 2;
        var left = i % 2 === 0;
        var boxX = left ? (cx - 20 - boxW) : (cx + 20);
        var edgeX = left ? (cx - 20) : (cx + 20);
        var col = gradeColor(g);
        body += '<path d="M ' + cx + ' ' + midY + ' H ' + edgeX + '" class="svg-link"/>';
        body += '<g data-action="node-open" data-id="' + esc(nd.id) + '" class="svg-node">';
        body += '<rect x="' + boxX + '" y="' + nodeY + '" width="' + boxW + '" height="' + boxH + '" rx="10" fill="#161a21" stroke="' + col + '" stroke-width="' + (active ? 2.6 : 1.4) + '"/>';
        if (active) body += '<text x="' + (boxX + boxW - 9) + '" y="' + (nodeY + 16) + '" text-anchor="end" font-size="12">★</text>';
        body += '<text x="' + (boxX + 11) + '" y="' + (nodeY + 18) + '" class="svg-nt">' + esc(truncate(nd.title, 17)) + '</text>';
        for (var gi = 1; gi <= 4; gi++) body += '<circle cx="' + (boxX + 13 + (gi - 1) * 13) + '" cy="' + (nodeY + 33) + '" r="4.6" fill="' + (gi <= g ? gradeColor(gi) : '#222a36') + '"' + (gi === g + 1 ? ' stroke="#6c8cff" stroke-width="1.4"' : '') + '/>';
        body += '</g>';
        lastNodeY = midY;
        y += rowH;
      });
      y += 8;
    }
    var H = y + 18;
    var spine = '<line x1="' + cx + '" y1="' + pad + '" x2="' + cx + '" y2="' + lastNodeY + '" class="svg-spine"/>';
    var flag = '<text x="' + cx + '" y="' + (H - 2) + '" text-anchor="middle" font-size="22">🏁</text>';
    return '<svg class="treesvg" viewBox="0 0 ' + W + ' ' + H + '" width="100%" preserveAspectRatio="xMidYMin meet">' + spine + body + flag + '</svg>';
  }

  // Детальная карточка узла (модалка по тапу)
  function nodeFocusBody(id) {
    var T = LH.TREE, nd = store.treeNode(id); if (!nd) return '';
    var g = store.nodeGrade(id), hours = store.nodeHours(id), met = store.prereqMet(id), canAdv = store.canAdvance(id);
    var p = store.state().tree[id], active = !!(p && p.active);
    var dom = T.domains.filter(function (d) { return d.id === nd.domain; })[0];
    var h = '<h3>' + esc(nd.title) + '</h3>';
    h += '<div class="muted small">' + (dom ? dom.icon + ' ' + esc(dom.title) : '') + ' · T' + nd.tier + ' ' + T.TIER_LABEL[nd.tier] + ' · размер ' + nd.size + '</div>';
    h += '<div class="focus-grades">';
    for (var gi = 1; gi <= 4; gi++) {
      var need = store.hoursForGrade(nd, gi);
      var stt = gi <= g ? 'on' : (gi === g + 1 && (g < 1 || canAdv) ? 'next' : '');
      h += '<div class="fg ' + stt + '">' + T.GRADE_ICON[gi] + ' ' + T.GRADE_LABEL[gi] + '<span class="muted small">' + (gi === 1 ? 'старт' : need + ' ч') + '</span></div>';
    }
    h += '</div>';
    if (g >= 1 && g < 4) { var nn = store.hoursForGrade(nd, g + 1); h += '<div class="tprog">' + bar(Math.min(100, 100 * hours / nn), canAdv ? 'ok' : '') + '<span class="muted small">' + (Math.round(hours * 10) / 10) + ' / ' + nn + ' ч до «' + T.GRADE_LABEL[g + 1] + '»</span></div>'; }
    else if (g >= 4) h += '<div class="muted small">👑 мастер · ' + (Math.round(hours * 10) / 10) + ' ч</div>';
    if (!met) h += '<div class="muted small tprereq">рекоменд. сначала: ' + nd.prereq.map(function (pid) { var x = store.treeNode(pid); return x ? x.title : pid; }).join(', ') + '</div>';
    var b = '<div class="modal-btns">';
    if (g === 0) b += '<button class="btn done" data-action="node-start" data-id="' + esc(id) + '">🌱 Начать</button>';
    else if (g < 4) b += '<button class="btn ' + (canAdv ? 'done' : 'ghost') + '" data-action="node-adv" data-id="' + esc(id) + '"' + (canAdv ? '' : ' disabled') + '>→ ' + T.GRADE_LABEL[g + 1] + '</button>';
    b += '<button class="btn ghost" data-action="node-log" data-id="' + esc(id) + '">+1 ч</button></div><div class="modal-btns">';
    b += '<button class="btn ghost' + (active ? ' staron' : '') + '" data-action="node-active" data-id="' + esc(id) + '">' + (active ? '★ активный' : '☆ в фокус') + '</button>';
    if (g > 1) b += '<button class="btn ghost" data-action="node-down" data-id="' + esc(id) + '">↓ понизить</button>';
    b += '<button class="btn ghost" data-action="modal-close">Закрыть</button></div>';
    return h + b;
  }

  function renderTree() {
    var T = LH.TREE, html = '';
    var act = store.activeNodes();
    html += '<div class="section-h flat">Сейчас качаешь</div>';
    if (act.length) { html += '<div class="active-chips">'; act.forEach(function (id) { var nd = store.treeNode(id); if (nd) html += '<span class="achip">' + T.GRADE_ICON[store.nodeGrade(id)] + ' ' + esc(nd.title) + '</span>'; }); html += '</div>'; }
    else html += '<div class="muted small" style="margin:0 4px 10px">Отметь узлы звёздочкой ★ — это твой фокус месяца.</div>';
    html += '<div class="dom-chips">';
    T.domains.forEach(function (d) { var st = store.domainStats(d.id); html += '<button class="domchip' + (d.id === TREE_DOM ? ' on' : '') + '" data-action="tree-dom" data-id="' + d.id + '"><span>' + d.icon + ' ' + esc(d.title) + '</span><span class="dc-p">' + st.pct + '%</span></button>'; });
    html += '</div>';
    html += '<div class="muted small" style="margin:0 4px 6px">Тап по узлу — детали и отметка прогресса. Снизу — сложнее.</div>';
    html += renderTreeSVG(TREE_DOM);
    return html;
  }

  /* ---------- READING ---------- */
  function renderReading() {
    var arts = store.articlesSorted();
    var readN = arts.filter(function (a) { return store.articleRead(a.id); }).length;
    var html = '<div class="section-h flat">Что почитать · ' + readN + ' / ' + arts.length + ' прочитано</div>';
    html += '<div class="muted small" style="margin:0 4px 8px">Подобрано под твой фокус (дерево + план на сегодня). Прочитал → +20 XP.</div>';
    html += '<button class="btn add-btn" data-action="brief">🔄 Обновить подборку / импорт</button>';
    if (!arts.length) html += '<div class="card muted">Пусто. Нажми «Обновить подборку» — соберём бриф.</div>';
    arts.forEach(function (a) {
      var read = store.articleRead(a.id);
      var topics = (a.topics || []).map(function (t) { var x = store.treeNode(t); return x ? x.title : t; }).slice(0, 2).join(' · ');
      html += '<div class="card item read-item' + (read ? ' done' : '') + '"><div class="item-body" style="flex:1">' +
        '<div class="art-tags"><span class="art-dom">' + esc(a.source || a.domain || '') + '</span>' + (a.lang ? '<span class="art-lang">' + esc(a.lang.toUpperCase()) + '</span>' : '') + (a.difficulty ? '<span class="art-diff">' + esc(a.difficulty) + '</span>' : '') + '</div>' +
        '<div class="item-name">' + esc(a.title) + '</div>' +
        (a.whyNow ? '<div class="muted small note">' + esc(a.whyNow) + '</div>' : '') +
        (topics ? '<div class="muted small">🌳 ' + esc(topics) + (a.est ? ' · ~' + a.est + ' мин' : '') + '</div>' : '') +
        '<div class="read-btns"><a class="btn small" href="' + esc(a.url) + '" target="_blank" rel="noopener">Открыть ↗</a>' +
        '<button class="btn small ' + (read ? 'ghost' : 'done') + '" data-action="art-read" data-id="' + esc(a.id) + '">' + (read ? '✓ прочитано' : 'Прочитал +20') + '</button></div>' +
        '</div></div>';
    });
    return html;
  }
  function briefModal() {
    var text = JSON.stringify(store.buildBrief(), null, 2);
    var body = '<h3>Подборка статей</h3>' +
      '<p class="muted small">Скопируй бриф и пришли мне («обнови статьи по этому брифу») — верну новую подборку. Вставь её ниже → «Импортировать». Позже подключим авто-обновление (GitHub Pages).</p>' +
      '<label class="field">Бриф для меня<textarea id="brief-text" rows="7" readonly>' + esc(text) + '</textarea></label>' +
      '<label class="field">Вставь сюда articles.json от меня<textarea id="import-text" rows="5" placeholder="[ { &quot;title&quot;:&quot;…&quot;, &quot;url&quot;:&quot;…&quot; } ]"></textarea></label>' +
      '<div class="modal-btns"><button class="btn ghost" data-action="modal-close">Закрыть</button><button class="btn done" data-action="art-import">Импортировать</button></div>';
    openModal(body);
  }

  /* ---------- MANAGE / SETTINGS ---------- */
  function renderManage() {
    var s = store.state();
    var html = '<div class="section-h flat">Активности</div>';
    s.activities.forEach(function (a) {
      var off = a.active === false;
      html += '<div class="card item manage' + (off ? ' off' : '') + '">' +
        '<div class="item-main"><span class="ic">' + esc(a.icon) + '</span><div class="item-body"><div class="item-name">' + esc(a.name) + '</div><div class="muted small">' + cadenceLabel(a) + (a.budget ? ' · ' + store.fmtMin(a.est) : '') + ' · ' + PRI_LABEL[a.priority] + ' · ' + a.xp + ' XP</div></div></div>' +
        '<div class="item-actions">' +
          '<button class="btn small ghost" data-action="act-toggle" data-id="' + esc(a.id) + '">' + (off ? 'Вкл' : 'Выкл') + '</button>' +
          '<button class="btn small ghost" data-action="act-edit" data-id="' + esc(a.id) + '">✎</button>' +
          '<button class="btn small ghost" data-action="act-del" data-id="' + esc(a.id) + '">🗑</button>' +
        '</div></div>';
    });
    html += '<button class="btn add-btn" data-action="act-add">+ Новая активность</button>';

    html += '<div class="section-h">Настройки</div>';
    html += '<div class="card"><label class="field">Полный день (минут свободного времени)<input type="number" id="set-budget" value="' + s.settings.defaultBudgetMin + '" min="30" step="15"></label>' +
      '<label class="field">Конец активного дня<select id="set-end">' + endOptions(s.settings.dayEndHour) + '</select></label>' +
      '<label class="field">Имя Obsidian vault (для ссылок)<input type="text" id="set-vault" value="' + esc(s.settings.vaultName) + '"></label>' +
      '<button class="btn" data-action="save-settings">Сохранить настройки</button></div>';

    html += '<div class="section-h">Данные</div>';
    html += '<div class="card data-card">' +
      '<button class="btn" data-action="export">⬇ Экспорт (бэкап)</button>' +
      '<button class="btn ghost" data-action="import">⬆ Импорт</button>' +
      '<button class="btn danger" data-action="reset">Сбросить всё</button>' +
      '<input type="file" id="import-file" accept="application/json" hidden></div>';
    html += '<div class="muted small foot">LifeHelper · данные хранятся на этом устройстве. Делай экспорт-бэкап время от времени.</div>';
    return html;
  }

  /* ---------- редактор активности (модалка) ---------- */
  function activityEditor(a) {
    var isNew = !a;
    a = a || { id: 'a' + Date.now(), name: '', icon: '⭐', skill: 'practice', priority: 'normal', cadence: { type: 'timesPerWeek', n: 3 }, est: 30, xp: 25, budget: true };
    var skills = store.state().skillsMeta.map(function (s) { return '<option value="' + s.id + '"' + (s.id === a.skill ? ' selected' : '') + '>' + s.icon + ' ' + esc(s.name) + '</option>'; }).join('');
    function opt(v, label, cur) { return '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + label + '</option>'; }
    var c = a.cadence;
    var body = '<h3>' + (isNew ? 'Новая активность' : 'Изменить') + '</h3>' +
      '<label class="field">Название<input id="f-name" value="' + esc(a.name) + '"></label>' +
      '<div class="row2"><label class="field">Иконка<input id="f-icon" value="' + esc(a.icon) + '" maxlength="3"></label>' +
      '<label class="field">Навык<select id="f-skill">' + skills + '</select></label></div>' +
      '<div class="row2"><label class="field">Приоритет<select id="f-pri">' + opt('must', 'обязательно', a.priority) + opt('high', 'важно', a.priority) + opt('normal', 'обычное', a.priority) + opt('flex', 'по желанию', a.priority) + '</select></label>' +
      '<label class="field">Каданс<select id="f-cad">' + opt('daily', 'каждый день', c.type) + opt('everyOtherDay', 'через день', c.type) + opt('timesPerWeek', 'раз/неделю', c.type) + opt('hoursPerWeek', 'часов/неделю', c.type) + opt('weekly', '1× в неделю', c.type) + '</select></label></div>' +
      '<div class="row2"><label class="field">Раз/часов в неделю<input id="f-n" type="number" step="0.5" value="' + (c.n != null ? c.n : (c.hours != null ? c.hours : 3)) + '"></label>' +
      '<label class="field">Длит. сессии (мин)<input id="f-est" type="number" step="5" value="' + a.est + '"></label></div>' +
      '<div class="row2"><label class="field">XP за выполнение<input id="f-xp" type="number" step="5" value="' + a.xp + '"></label>' +
      '<label class="field check"><input id="f-budget" type="checkbox"' + (a.budget ? ' checked' : '') + '> Занимает время в дне</label></div>' +
      '<label class="field">Заметка<input id="f-note" value="' + esc(a.note || '') + '"></label>' +
      '<div class="modal-btns"><button class="btn ghost" data-action="modal-close">Отмена</button><button class="btn done" data-action="act-save" data-id="' + esc(a.id) + '">Сохранить</button></div>';
    openModal(body);
  }

  function readEditor(id) {
    var c = { type: $('#f-cad').value };
    var nval = parseFloat($('#f-n').value) || 0;
    if (c.type === 'timesPerWeek' || c.type === 'weekly') c.n = nval || 1;
    if (c.type === 'hoursPerWeek') c.hours = nval || 1;
    return {
      id: id, name: $('#f-name').value.trim() || 'Без названия', icon: $('#f-icon').value.trim() || '⭐',
      skill: $('#f-skill').value, priority: $('#f-pri').value, cadence: c,
      est: parseInt($('#f-est').value, 10) || 0, xp: parseInt($('#f-xp').value, 10) || 0,
      budget: $('#f-budget').checked, note: $('#f-note').value.trim(), active: true
    };
  }

  /* ---------- модалка ---------- */
  function openModal(html) {
    var root = $('#modal-root');
    root.innerHTML = '<div class="modal-bg" data-action="modal-bg"><div class="modal">' + html + '</div></div>';
  }
  function closeModal() { $('#modal-root').innerHTML = ''; }

  /* ---------- toast ---------- */
  var toastT;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove('show'); }, 1800);
  }

  /* ---------- NAV ---------- */
  function renderNav() {
    var tabs = [['today', '📋', 'Сегодня'], ['tree', '🌳', 'Дерево'], ['progress', '📈', 'Прогресс'], ['reading', '📚', 'Чтение'], ['manage', '⚙️', 'Настройка']];
    return tabs.map(function (t) {
      return '<button class="nav-btn' + (TAB === t[0] ? ' active' : '') + '" data-action="nav" data-tab="' + t[0] + '"><span class="nav-ic">' + t[1] + '</span><span>' + t[2] + '</span></button>';
    }).join('');
  }

  /* ---------- RENDER ---------- */
  function render() {
    $('#topbar').innerHTML = (TAB === 'manage' || TAB === 'reading') ? '' : renderTop();
    var body = TAB === 'today' ? renderToday() : TAB === 'tree' ? renderTree() : TAB === 'progress' ? renderProgress() : TAB === 'reading' ? renderReading() : renderManage();
    view.innerHTML = body;
    $('#nav').innerHTML = renderNav();
    // НЕ сбрасываем скролл здесь — иначе отметка задачи внизу списка прыгает наверх.
    // Скролл вверх — только при смене вкладки (см. onClick 'nav').
  }
  function refreshTree() { render(); if (OPEN_NODE) openModal(nodeFocusBody(OPEN_NODE)); }

  /* ---------- события ---------- */
  function onClick(ev) {
    var el = ev.target.closest('[data-action]'); if (!el) return;
    var act = el.getAttribute('data-action');
    var id = el.getAttribute('data-id'), date = store.todayStr();

    switch (act) {
      case 'nav': TAB = el.getAttribute('data-tab'); render(); view.scrollTop = 0; break;
      case 'use-remaining': store.useRemainingOfDay(date); render(); break;
      case 'use-full': store.useFullDay(date); render(); break;
      case 'budget-adj': store.adjustBudget(date, parseInt(el.getAttribute('data-delta'), 10)); render(); break;
      case 'busy-step': {
        var cur = parseFloat(($('#busy-input') || {}).value) || 0;
        store.setBusyHours(date, Math.max(0, cur + parseFloat(el.getAttribute('data-delta')))); render(); break;
      }
      case 'regen': store.generate(date); render(); break;
      case 'task-time': {
        var cur = store.dayEntry(date, true).items[id];
        var base = cur && cur.est != null ? cur.est : (store.activity(id) ? store.activity(id).est : 0);
        store.setTaskTime(date, id, base + parseInt(el.getAttribute('data-delta'), 10));
        render(); break;
      }
      case 'task-unlock': store.unlockTask(date, id); render(); break;

      case 'tree-dom': TREE_DOM = el.getAttribute('data-id'); render(); view.scrollTop = 0; break;
      case 'node-open': OPEN_NODE = id; openModal(nodeFocusBody(id)); break;
      case 'node-start': store.startNode(id); refreshTree(); break;
      case 'node-adv': {
        var T = LH.TREE, lvlBefore = store.levelInfo(store.deriveXP().total).level;
        if (store.advanceNode(id)) {
          var ng = store.nodeGrade(id);
          toast(T.GRADE_ICON[ng] + ' ' + T.GRADE_LABEL[ng] + ' · +' + (T.GRADE_BONUS[ng] || 0) + ' XP');
          var lvlAfter = store.levelInfo(store.deriveXP().total).level;
          if (lvlAfter > lvlBefore) setTimeout(function () { toast('🎉 Новый уровень — ' + lvlAfter + '!'); }, 800);
        } else toast('Не хватает часов — практикуйся ⏳');
        refreshTree(); break;
      }
      case 'node-log': store.logNodeHours(id, 1); toast('+1 ч практики'); refreshTree(); break;
      case 'node-active': store.toggleActiveNode(id); refreshTree(); break;
      case 'node-down': store.regressNode(id); refreshTree(); break;

      case 'brief': briefModal(); break;
      case 'art-read': store.markArticle(id); if (store.articleRead(id)) toast('+20 XP · Чтение'); render(); break;
      case 'art-import': {
        var txt = ($('#import-text') || {}).value || '';
        try { var r = store.importArticles(txt); toast('Добавлено: ' + r.added + (r.skipped ? ' · пропущено ' + r.skipped : '')); closeModal(); render(); }
        catch (e) { alert('Ошибка импорта: ' + e.message); }
        break;
      }
      case 'mark': {
        var before = store.levelInfo(store.deriveXP().total).level;
        var status = el.getAttribute('data-status');
        var ent = store.dayEntry(date, true);
        var itPrev = ent.items[id] || {};
        var aMk = store.activity(id);
        var baseXp = itPrev.baseXp != null ? itPrev.baseXp : (aMk ? aMk.xp : 0);
        store.mark(date, id, status);
        var after = store.levelInfo(store.deriveXP().total).level;
        if (status !== 'skip' && baseXp) toast('+' + (status === 'partial' ? Math.floor(baseXp / 2) : baseXp) + ' XP · ' + (aMk ? aMk.name : ''));
        if (after > before) setTimeout(function () { toast('🎉 Новый уровень — ' + after + '!'); }, 700);
        render(); break;
      }
      case 'unmark': store.clearMark(date, id); render(); break;
      case 'force': {
        var ee = store.dayEntry(date, true), aa = store.activity(id);
        ee.items[id] = { status: 'todo', est: aa.est, baseXp: aa.xp, minutes: 0, xp: 0, skill: aa.skill, reduced: false };
        ee.deferred = (ee.deferred || []).filter(function (x) { return x !== id; });
        store.save(); render(); break;
      }
      case 'read': {
        var idx = parseInt(el.getAttribute('data-idx'), 10);
        store.toggleReading(idx);
        if (store.state().reading[idx].done) toast('+15 XP · Чтение');
        render(); break;
      }

      case 'act-toggle': store.toggleActivity(id); render(); break;
      case 'act-edit': activityEditor(store.activity(id)); break;
      case 'act-add': activityEditor(null); break;
      case 'act-del': if (confirm('Удалить активность?')) { store.removeActivity(id); render(); } break;
      case 'act-save': { var obj = readEditor(id); store.upsertActivity(obj); closeModal(); store.generate(date); render(); break; }
      case 'modal-close': OPEN_NODE = null; closeModal(); break;
      case 'modal-bg': if (ev.target.classList.contains('modal-bg')) { OPEN_NODE = null; closeModal(); } break;

      case 'save-settings': {
        var s = store.state();
        s.settings.defaultBudgetMin = parseInt($('#set-budget').value, 10) || s.settings.defaultBudgetMin;
        s.settings.dayEndHour = parseInt($('#set-end').value, 10);
        s.settings.vaultName = $('#set-vault').value.trim() || s.settings.vaultName;
        store.save(); store.recomputeAuto(date); store.generate(date); toast('Настройки сохранены'); render(); break;
      }
      case 'ob-save': {
        var h = parseFloat($('#ob-budget').value) || 5.5;
        store.completeOnboarding({ budgetMin: Math.round(h * 60), dayEndHour: parseInt($('#ob-end').value, 10) });
        closeModal(); toast('Готово — погнали!'); render(); break;
      }
      case 'ob-skip': store.completeOnboarding({}); closeModal(); render(); break;
      case 'export': {
        var blob = new Blob([store.exportJSON()], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var alnk = document.createElement('a'); alnk.href = url; alnk.download = 'lifehelper-backup-' + store.todayStr() + '.json'; alnk.click();
        URL.revokeObjectURL(url); toast('Бэкап скачан'); break;
      }
      case 'import': $('#import-file').click(); break;
      case 'reset': if (confirm('Стереть все данные и начать заново?')) { store.reset(); TAB = 'today'; render(); } break;
    }
  }

  function onChangeFile(ev) {
    var f = ev.target.files[0]; if (!f) return;
    var fr = new FileReader();
    fr.onload = function () { try { store.importJSON(fr.result); toast('Импортировано'); TAB = 'today'; render(); } catch (e) { alert('Ошибка импорта: ' + e.message); } };
    fr.readAsText(f);
  }
  function onChange(ev) {
    if (ev.target.id === 'import-file') return onChangeFile(ev);
    if (ev.target.id === 'busy-input') { store.setBusyHours(store.todayStr(), parseFloat(ev.target.value) || 0); render(); }
  }

  /* ---------- онбординг ---------- */
  function endOptions(cur) {
    return [20, 21, 22, 23, 24].map(function (h) { return '<option value="' + h + '"' + (h === cur ? ' selected' : '') + '>' + endLabel(h) + '</option>'; }).join('');
  }
  function onboarding() {
    var s = store.state().settings;
    var body = '<h3>Настроим под тебя 👋</h3>' +
      '<p class="muted small">Пара вопросов — потом всё меняется в «Настройке». Время суток учитывается: вечером покажу реалистичный день, а не 6 часов задач.</p>' +
      '<label class="field">Сколько часов в день обычно есть на свои дела (кроме сна, еды, основной работы)?' +
      '<input id="ob-budget" type="number" min="1" max="16" step="0.5" inputmode="decimal" value="' + (Math.round(s.defaultBudgetMin / 60 * 10) / 10) + '"></label>' +
      '<label class="field">Во сколько заканчивается твой активный день?<select id="ob-end">' + endOptions(s.dayEndHour) + '</select></label>' +
      '<div class="modal-btns"><button class="btn ghost" data-action="ob-skip">Пропустить</button><button class="btn done" data-action="ob-save">Поехали</button></div>';
    openModal(body);
  }

  /* ---------- init ---------- */
  function init() {
    store.load();
    app = $('#app'); view = $('#view');
    store.ensureToday();
    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    render();
    if (!store.isOnboarded()) onboarding();
    // PWA
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
  }
  LH.init = init;
  if (document.readyState !== 'loading') init(); else document.addEventListener('DOMContentLoaded', init);
})(window.LH);
