#!/usr/bin/env node
// Прогон юзерскрипта на сохранённых страницах ВК (jsdom).
//
// Страницы сохраняются расширением SingleFile в fixtures/*.html.
// Адрес страницы берётся из комментария SingleFile («url: …»).
// fixtures/ в .gitignore: там переписка, имена, аватарки — в публичный репозиторий не коммитить.
//
//   npm install
//   npm test                    — все страницы из fixtures/
//   npm test -- fixtures/x.html — одна страница

const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SCRIPT = fs.readFileSync(path.join(ROOT, 'userscript', 'vk-mod.user.js'), 'utf8');
// Открываем внутренние функции для проверок
const EXPOSE = '; window.__vkm = { pageKind, readPeople, readGroups, readPhotos, readPlayer, view: () => view, kind: () => kind }; })();';

const args = process.argv.slice(2);
const files = args.length ? args
  : fs.readdirSync(path.join(ROOT, 'fixtures')).filter(f => f.endsWith('.html')).map(f => path.join(ROOT, 'fixtures', f));

if (!files.length) {
  console.log('В fixtures/ нет страниц. Сохраните страницы m.vk.ru через SingleFile и положите туда .html.');
  process.exit(0);
}

function runOne(file) {
  return new Promise(resolve => {
    const html = fs.readFileSync(file, 'utf8');
    const url = (html.match(/url: (\S+)/) || [])[1] || 'https://m.vk.ru/feed';
    const errors = [];
    const dom = new JSDOM(html, { url, runScripts: 'outside-only', pretendToBeVisual: true });
    const w = dom.window;
    w.IntersectionObserver = class { observe() {} disconnect() {} };
    w.scrollTo = () => {};
    w.CSS = { escape: s => String(s).replace(/"/g, '\\"') };
    if (!w.PointerEvent) w.PointerEvent = w.MouseEvent;
    w.addEventListener('error', e => errors.push(e.message));
    try {
      w.eval(SCRIPT.replace(/\}\)\(\);\s*$/, EXPOSE));
    } catch (e) { errors.push('eval: ' + e.message); }

    setTimeout(() => {
      const d = w.document;
      const r = d.getElementById('vkm-root');
      const v = w.__vkm || {};
      const out = {
        file: path.basename(file),
        url,
        kind: v.kind && v.kind(),
        view: v.view && v.view(),
        root: r ? r.className : '—',
        title: r ? r.querySelector('h1').textContent : '',
        posts: d.querySelectorAll('.vkm-post').length,
        rows: d.querySelectorAll('.vkm-items2 .vkm-li').length,
        photos: d.querySelectorAll('.vkm-pgrid img').length,
        albums: d.querySelectorAll('.vkm-album').length,
        status: (d.querySelector('.vkm-status') || {}).textContent || '',
        errors
      };
      w.close();
      resolve(out);
    }, 1500);
  });
}

(async () => {
  let failed = 0;
  for (const f of files) {
    const o = await runOne(f);
    const bad = o.errors.length > 0;
    if (bad) failed++;
    console.log(`${bad ? '✗' : '✓'} ${o.file}\n   ${o.url}\n   kind=${o.kind} view=${o.view} | «${o.title}» | постов ${o.posts}, строк ${o.rows}, фото ${o.photos}, альбомов ${o.albums}${o.status ? ` | статус: ${o.status}` : ''}`);
    o.errors.forEach(e => console.log('   ошибка:', e));
  }
  process.exit(failed ? 1 : 0);
})();
