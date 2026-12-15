# Устройство юзерскрипта

Файл: `userscript/vk-mod.user.js`. Разделы в коде пронумерованы так же, как здесь.

## 1. Настройки
`localStorage['vkmod.settings']` — объект `S` (с дефолтами `defaults`). Там же `S.me = { id, name, ava }` — кто вошёл.

## 2. Селекторы
`SEL` — элементы оригинального сайта, только по `data-testid` (список — `SELECTORS.md`).

## 3. Меню и иконки
`MENU` — пункты бокового меню (`href` может быть функцией). Иконки: `P` (SVG-пути), `ICONS_COLOR` (эмодзи), `menuIcon(id, set)`.

## 4. CSS
- `cssClassic` — чистка в классическом виде;
- `cssUI()` — наш интерфейс (переменные `--vkm-*`);
- `cssReskin()` — перекраска оригинала: подмена `--vkui--color_*` на `:root`, `[scheme]`, `.vkui--vkBase--*`
  (там ВК их объявляет; на каждом элементе — нельзя, тормозит). На `/audio` выключена (класс `html.vkm-stock`).

## 5–6. Помощники и чистка
`norm`, `esc`, `realClick` (pointerdown/mousedown/up + click — часть элементов ВК не реагирует на голый click),
`cleanClassic` (реклама, окно «Откройте приложение»).

## 7. Лента: сбор постов
`collectPosts()` → `posts` (Map) + `order`. Лента ВК виртуальная, поэтому кэшируем и запоминаем `y` поста.
`findOriginal(id)` докручивает оригинал к посту, если он выгружен (для лайка/закладки).

## 8. Интерфейс
- `pageKind()` — какой экран рисовать: `feed | wall | groups | friends | photos | search | hybrid`.
  Стена по адресу угадывается только для `/id123`, `/club123`, `/public123`, `/event123`; короткие адреса — когда ВК дорисует шапку.
- `buildUI(startView)` — строит `#vkm-root`. Для `hybrid` — прозрачный слой + кнопка ☰ (`#vkm-fab`).
- Экраны: `postsView` (лента/стена), `listView` (сообщества/друзья), `photosView`, `searchView`, `profileView`, `settingsView`.
- `navigate(url, orig)` — жмёт такую же ссылку ВК (SPA-переход) или делает обычный переход.
- `setOrig(path, on)` — «показывать эту страницу как в ВК» (sessionStorage `vkm-orig`).
- Пустые экраны: через 5 с без данных — «Ничего не найдено» + «Открыть как в ВК».

## 8b. Полоса плеера
`readPlayer()` читает скрытый `.AudioPlayerBottomContainer` ВК (кнопки — по aria-label, запасной вариант — по порядку),
`updatePlayer()` рисует `#vkm-player`. Если плеер ВК не распознан — оригинал не скрывается.
**Не проверено на реальной разметке** — нужна страница, сохранённая во время игры музыки.

## 9. Классическая панель ⚙
Когда новый интерфейс выключен — плавающая кнопка с переключателями чистки.

## 10. Запуск
`MutationObserver` (троттлинг 350 мс; свои изменения игнорирует) → `tick()`.
`setInterval` 500 мс: смена адреса (`onRoute`), плеер; первые 12 с после смены экрана — `tick()` раз в 2 с.

## Перенос в Android
WebView → `settings.javaScriptEnabled = true`, `domStorageEnabled = true`; в `onPageStarted`/`onPageFinished`
`evaluateJavascript()` с этим же файлом из `assets/`. Шапку юзерскрипта можно оставить — это комментарий.
