# Деплой на GitHub Pages

Приложение статическое (HTML/JS/CSS), пути относительные — работает из подпапки `/<repo>/`.
Репозиторий уже инициализирован локально (ветка `main`, коммиты есть). Нужен один push.

## 1. Создать репозиторий на GitHub
1. Зайди на https://github.com/new
2. Repository name: **lifehelper** · видимость: **Public** (для бесплатного Pages) · НЕ добавляй README/gitignore (они уже есть)
3. Create repository

## 2. Запушить (в папке `W:\Projects\LifeHelper`)
Замени `<USERNAME>` на свой ник GitHub:
```bash
git remote add origin https://github.com/<USERNAME>/lifehelper.git
git push -u origin main
```
(Логин — через всплывающее окно GitHub или токен.)

## 3. Включить Pages
1. Репозиторий → **Settings** → **Pages**
2. Source: **Deploy from a branch** → Branch: **main**, папка **/(root)** → **Save**
3. Через ~1 минуту появится адрес: **https://<USERNAME>.github.io/lifehelper/**

## 4. На телефон
Открой адрес в Chrome/Safari → меню → **«Добавить на главный экран»**. Готово — иконка, офлайн, как нативное приложение.

## Обновления
После правок: `git add -A && git commit -m "..." && git push` → Pages обновится сам за минуту.
Service worker — network-first, так что свежая версия подтянется; если кэш залип — hard-refresh (Ctrl+Shift+R) или переустанови с главного экрана.

## Авто-обновление статей (после деплоя)
Когда репозиторий будет онлайн — пришли мне его адрес, и настроим ежедневную рутину: я раз в день собираю свежие статьи под твой фокус и коммичу `articles.js`, приложение подтягивает.
