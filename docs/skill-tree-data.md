# Дерево навыков — полная таксономия узлов (рабочий источник для Фазы 2)

Размер: **S/M/L/XL** (задаёт часы тиров — см. [PLAN.md](PLAN.md) §1.2). `←` = жёсткий prereq, `~` = мягкий supports.
Узлы — это компетенции, не отдельные заметки. Сид; правится при сборке.
**По итогу 2-го совещания:** prereq делаем почти везде МЯГКИМИ (`~`); жёсткий `←` — только где реально нельзя без предыдущего. Ниже спорные цепочки уже смягчены.

## Геймдизайн (gd)
**Основы:** what(S) · idea(S)←what · elements(S)←what · **core-loop(M)**←elements · experience(M)←what · motivation(M)←experience ~psy.kahneman
**Механики:** mech.elements(M)←core-loop · mech.economy(L)~mech.elements · mech.systems(L)~mech.economy · **mech.quests(L)**~mech.systems ~ai.bt  (цепочка смягчена — не линейная тюрьма)
**Баланс:** bal.fairness(S)←core-loop · bal.difficulty(M)←fairness · bal.choice(M)←difficulty · bal.skillchance(S)←difficulty ~math.prob · bal.tuning(L)←choice
**Опыт/призмы:** prisms(M)←experience · theme(M)←experience
**Теория/культура:** magic(S)←what · paidia(S)←magic · genres(S) · horror(M)←genres ~psy.neuro
**Артефакт:** gd.feature(L)←mech.elements,bal.choice,prisms (фича от идеи до мини-дока) → ~doc.feature

## Писательство (wr)
**История (Макки):** incite(M) · values(M)←incite · structure(M)←values · oblig-scene(M)←structure
**Анатомия (Труби):** premise(S) · 7steps(M)←premise · design-principle(L)←7steps · 22steps(L)←7steps · world+web(L)←design-principle
**Структура:** act(M)←structure · progression(M)←act · subplot(M)←act
**Сцена/диалог:** scene(M)←structure · subtext(M)←scene · dialogue(M)←subtext
**Персонаж:** char(M)←premise · archetypes(M)←char · want-gap(M)←char
**Конфликт/композиция/жанр:** conflict(M)←values · composition(M)←structure · genre(M)←structure · analysis(S)~scene
**Артефакт:** wr.script(L)←act,scene,dialogue,char (написать короткий сценарий/сцену)

## Левелдизайн (ld)
**Процесс:** start(S) · prepro(M)←start · blockout(M)←prepro · production(L)←blockout
**Пространство:** anatomy(M)←start · scale(M)←anatomy · standards(M)←scale · mech-space(L)←standards ~gd.core-loop
**Навигация:** vis-lang(M)←anatomy · navigation(M)←vis-lang · flow(M)←navigation
**Атмосфера/нарратив:** atmo(M)←anatomy · perception(M)←atmo · env-story(M)←atmo ~wr.structure · horror(L)←perception ~psy.neuro
**Бой:** combat(L)←flow · mp(L)←combat
**Идея:** wow(M)←atmo
**Артефакт:** ld.level(XL)←blockout,flow,atmo (собрать играбельный уровень)

## ИИ в играх (ai)
fsm(S) · bt(M)~fsm · goap(L)~bt · utility(L)~bt · path(M) [независим] · steering(M)~path · perception(M)~bt · director(L)~utility ~ld.horror · жанровые: shooters(L)/platformers(L)/rpg(L)~соотв. базы
(правка: FSM не блокирует GOAP/Utility; Pathfinding независим)

## Разработка/Unity (dev)
unity-basics(M) · opt-2d(M)←unity-basics · opt-3d(M)←unity-basics · procedural(L)←opt-3d · worlds(L)←procedural · netcode(L)←unity-basics

## Документация игр (doc)
pitch(S) · vision(M)←pitch · gdd(L)←vision ~gd.feature · feature(M)←vision · tdd(L)←gdd ~dev.unity-basics · narrative(M)~wr.world+web · marketing(M) · postmortem(S)

## Опорные — Математика + Психология/когнитивистика (math, psy)
(домен переименован с «Психиатрия» → «Психология/когнитивистика»)
math.sets(S) · math.prob(M) [поддерживает баланс: math.prob ~→ gd.bal.skillchance] · math.gametheory(L)~math.prob
psy.kahneman(M)~gd.motivation · psy.neuro(M)~ld.horror

## Деятельные треки (по часам, без теории-prereq)
**Здоровье:** health.gym(habit) — регулярность; трекинг по сессиям.
**Английский:** eng.grammar(M) · eng.vocab(M) · eng.speaking(L) · eng.listening(M) — прогресс по часам + репетитор.
**Синтезатор:** synth.chords(M) · synth.rhythm(M)←chords · synth.ear(L)←chords · synth.improv(L)←ear · synth.repertoire(habit) ← трек «1 песня/нед» вливается сюда.
**Blender:** bl.ui(S) · bl.modeling(M)←ui · bl.modifiers(M)←modeling · bl.uv(M)←modeling · bl.shading(L)←uv · bl.render(M)←shading.

Итого ≈ 90 узлов. MVP (по решению пользователя): вероятно 3 ядра (gd/wr/ld) + деятельные ≈ 50 узлов, остальное — позже.
