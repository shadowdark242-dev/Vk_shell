// ==UserScript==
// @name         VK Mod (прототип)
// @namespace    vk-mod
// @version      0.14
// @homepageURL  https://github.com/shadowdark242-dev/Vk_shell/tree/source
// @updateURL    https://raw.githubusercontent.com/shadowdark242-dev/Vk_shell/source/userscript/vk-mod.user.js
// @downloadURL  https://raw.githubusercontent.com/shadowdark242-dev/Vk_shell/source/userscript/vk-mod.user.js
// @description  Свой интерфейс поверх m.vk.ru: боковое меню, своя лента, темы и наборы иконок.
// @match        https://m.vk.ru/*
// @match        https://vk.ru/*
// @match        https://m.vk.com/*
// @match        https://vk.com/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
  'use strict';
  // Только главное окно (не iframe) и только один раз — в приложении скрипт может внедряться дважды
  if (window.top !== window || window.__vkmLoaded) return;
  window.__vkmLoaded = true;

  /* =====================================================================
   *  1. НАСТРОЙКИ
   * ===================================================================== */
  const KEY = 'vkmod.settings';
  const defaults = {
    ui: true,              // новый интерфейс
    sidebar: 'icons',      // 'hidden' | 'icons' | 'labels'
    side: 'left',          // 'left' | 'right'
    hl: 'fill',            // форма выделения: 'line' | 'fill' | 'frame'
    icoSize: 26,           // размер иконок меню, px
    iconSet: 'duo',        // 'duo' | 'line' | 'color'
    accent: '#5b8ad8',
    feedFilter: 'all',     // 'all' | 'photo' | 'text'
    reskin: true,          // перекрашивать оригинальные страницы ВК
    me: null,              // { id, name, ava } — запоминаем себя
    hideAds: true,
    noAppBanner: true,
    hideClips: false,
    hideStories: false,
    hideRecs: true,
    hideMenuPromo: true,
    compact: false,
    dark: false
  };
  const TOGGLES = {
    hideAds: 'Скрыть рекламные посты',
    noAppBanner: 'Убрать «Открыть приложение»',
    hideClips: 'Скрыть клипы в ленте',
    hideStories: 'Скрыть истории',
    hideRecs: 'Скрыть рекомендации',
    hideMenuPromo: 'Убрать промо в меню',
    reskin: 'Перекрашивать страницы ВК под тему',
    compact: 'Компактный режим (классика)',
    dark: 'Инверсия цветов (классика)'
  };
  const ACCENTS = ['#3b8bf5', '#9b6df2', '#e75fb0', '#ec5a52', '#f2b33d', '#5cbf5a', '#33c9c0'];

  let S;
  try { S = Object.assign({}, defaults, JSON.parse(localStorage.getItem(KEY) || '{}')); }
  catch (e) { S = Object.assign({}, defaults); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

  /* =====================================================================
   *  2. СЕЛЕКТОРЫ ОРИГИНАЛЬНОГО САЙТА (сняты с m.vk.ru, дек. 2026)
   * ===================================================================== */
  const SEL = {
    post: '[data-testid="post"]',
    postTop: '[data-testid="post"][data-post-nesting-lvl="0"]',
    postHeader: '[data-testid="post-header"]',
    postTitle: '[data-testid="post-header-title"]',
    postAvatar: '[data-testid="post-header-avatar"] img',
    postDate: '[data-testid="post_date_block_preview"]',
    postText: '[data-testid="post_text"]',
    postPhotos: '[data-testid="primary-attachment-photo"] img, [data-testid="grid-item"] img',
    postPhotoLink: '[data-testid="primary-attachment-interactive-wrapper"]',
    postClip: '[data-testid^="clip-attachment"]',
    likeBtn: '[data-testid="post_footer_action_like"]',
    commentBtn: '[data-testid="post_footer_action_comment"]',
    menuBtn: '[data-testid="post_context_menu_toggle"]',
    clipsBlock: '[data-testid="feed-clips-block"]',
    storiesBlock: '[data-testid="stories-block"]',
    friendsRecs: '[data-testid="friends_recommendations_banner"]',
    appModal: '.ConvoList__openInApp, [class*="openInApp"]',
    appStayBtn: '[data-testid="vkme_convo_list_stay_in_browser"]',
    menuPromo: 'a[href*="promo_widget"]',
    tabbar: '[data-testid="mobile_tabbar"]'
  };

  /* =====================================================================
   *  3. МЕНЮ И ИКОНКИ
   *  Пути, помеченные «?», не проверены — поправь, если открывается не то.
   * ===================================================================== */
  // href может быть функцией — когда нужен id владельца страницы
  const MENU = [
    { id: 'news',     label: 'Новости',     href: '/feed' },
    { id: 'replies',  label: 'Ответы',      href: '/feed?section=notifications' }, // ?
    { id: 'mail',     label: 'Сообщения',   href: '/mail' },
    { id: 'friends',  label: 'Друзья',      href: '/friends' },
    { id: 'groups',   label: 'Сообщества',  href: '/groups?tab=my' },
    { id: 'photos',   label: 'Фотографии',  href: () => '/albums' + (me().id || '') },  // ?
    { id: 'video',    label: 'Видео',       href: 'https://vkvideo.ru' },             // отдельный сервис
    { id: 'music',    label: 'Музыка',      href: '/audio' },
    { id: 'bookmarks',label: 'Закладки',    href: '/bookmarks' },
    { id: 'files',    label: 'Документы',   href: '/docs' },                          // ?
    { id: 'search',   label: 'Поиск',       href: '/search?section=search_all' }
  ];
  const hrefOf = m => typeof m.href === 'function' ? m.href() : m.href;
  const me = () => S.me || {};

  // Набор «Цветные» — эмодзи (системные, у каждого телефона свой стиль).
  // Сюда же потом можно подставить свои PNG: { news: '<img src="...">', ... }
  const ICONS_COLOR = {
    news: '📰', mail: '✉️', replies: '🔔', friends: '👤', groups: '👥', music: '🎵',
    video: '🎬', photos: '🖼️', bookmarks: '🔖', files: '📁', search: '🔍', settings: '⚙️', profile: '🧑', wall: '📝', back: '↩️'
  };

  // Набор «Линейные» — свои SVG, красятся в акцентный цвет
  const P = {
    news: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    replies: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    friends: '<circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 4-6 8-6s8 2 8 6"/>',
    groups: '<circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.5"/><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5M16 14.5c3 0 6 1.5 6 4.5"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    video: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9l5 3-5 3z"/>',
    photos: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M3 17l5-4 4 3 3-2 6 4"/>',
    bookmarks: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    files: '<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    menu: '<path d="M4 7h16M4 12h10M4 17h16"/>',
    profile: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3"/><path d="M6.5 18.5c1.2-2.2 3.2-3.3 5.5-3.3s4.3 1.1 5.5 3.3"/>',
    wall: '<path d="M4 5h16M4 10h16M4 15h10M4 20h7"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
    comment: '<path d="M4 12a8 8 0 1 1 3.5 6.6L4 20l1.2-3.6A8 8 0 0 1 4 12z"/>',
    chevron: '<path d="M6 9l6 6 6-6"/>',
    play: '<circle cx="12" cy="12" r="9"/><path d="M10 8l6 4-6 4z"/>',
    tri: '<path d="M8 5l11 7-11 7z"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    next: '<path d="M6 5l10 7-10 7zM18 5v14"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    note: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'
  };
  const svg = (name, fill) =>
    `<svg viewBox="0 0 24 24" width="24" height="24" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[name]}</svg>`;
  const ICON_SETS = {
    duo: 'Дуотон', line: 'Линейные', color: 'Цветные'
  };
  function menuIcon(id, set) {
    set = ICON_SETS[set || S.iconSet] ? (set || S.iconSet) : 'duo';
    if (set === 'color') return `<span class="vkm-ico vkm-emoji">${ICONS_COLOR[id]}</span>`;
    if (set === 'line') return `<span class="vkm-ico vkm-line">${svg(id)}</span>`;
    return `<span class="vkm-ico vkm-duo">${svg(id)}</span>`;
  }

  /* =====================================================================
   *  4. CSS
   * ===================================================================== */
  const cssClassic = {
    noAppBanner: `${SEL.appModal} { display:none !important; }`,
    hideClips: `${SEL.clipsBlock} { display:none !important; }`,
    hideStories: `${SEL.storiesBlock} { display:none !important; }`,
    hideRecs: `${SEL.friendsRecs} { display:none !important; }`,
    hideMenuPromo: `${SEL.menuPromo} { display:none !important; }`,
    compact: `${SEL.postText}{font-size:14px!important;line-height:1.35!important}`,
    dark: `html{filter:invert(.92) hue-rotate(180deg)} img,video,canvas{filter:invert(1) hue-rotate(180deg)}`
  };

  const cssUI = () => `
    :root { --vkm-accent:${S.accent}; --vkm-bg:#171a20; --vkm-panel:#1f232b; --vkm-card:#22262e;
            --vkm-line:#2e333d; --vkm-text:#e6e8ec; --vkm-sub:#9aa1ad; --vkm-ico:${S.icoSize}px; --vkm-rail:calc(var(--vkm-ico) + 38px); --vkm-full:calc(var(--vkm-ico) + 190px); }
    ${SEL.tabbar} { display:none !important; }
    #vkm-root, #vkm-root * { box-sizing:border-box; }
    #vkm-root { position:fixed; inset:0; z-index:99990; background:var(--vkm-bg); color:var(--vkm-text);
                font:15px/1.4 -apple-system, Roboto, "Segoe UI", sans-serif; display:flex; flex-direction:column; }
    #vkm-root.vkm-float { background:transparent; pointer-events:none; }
    #vkm-root.vkm-float .vkm-header, #vkm-root.vkm-float .vkm-main { display:none; }
    #vkm-root.vkm-float.vkm-open .vkm-side, #vkm-root.vkm-float.vkm-open .vkm-shade { pointer-events:auto; }
    #vkm-root.vkm-open ~ #vkm-fab { display:none; }
    .vkm-header { height:56px; flex:none; display:flex; align-items:center; gap:14px; padding:0 14px;
                  background:var(--vkm-panel); border-bottom:1px solid var(--vkm-line); }
    .vkm-header h1 { font-size:21px; font-weight:700; margin:0; flex:1; }
    .vkm-ibtn { background:none; border:0; color:var(--vkm-text); padding:6px; border-radius:10px; display:flex; cursor:pointer; }
    .vkm-ibtn:active { background:#ffffff14; }
    .vkm-body { flex:1; display:flex; min-height:0; position:relative; }

    /* --- боковое меню --- */
    .vkm-side { background:var(--vkm-panel); border-right:1px solid var(--vkm-line); overflow-y:auto; overflow-x:hidden;
                width:var(--vkm-rail); flex:none; transition:width .22s ease, transform .22s ease; z-index:3; }
    .vkm-side nav, .vkm-side { padding:6px 0; }
    .vkm-side a { position:relative; display:flex; align-items:center; gap:14px; height:calc(var(--vkm-ico) + 22px);
                  padding:0 calc((var(--vkm-rail) - var(--vkm-ico)) / 2); margin:2px 0; color:var(--vkm-text);
                  text-decoration:none; white-space:nowrap; }
    .vkm-side a.vkm-active { color:#fff; }
    /* формы выделения */
    .vkm-hl-line .vkm-side a.vkm-active { background:#ffffff0d; }
    .vkm-hl-line .vkm-side a.vkm-active::before { content:''; position:absolute; left:0; top:8px; bottom:8px; width:3px; border-radius:3px; background:var(--vkm-accent); }
    .vkm-hl-fill .vkm-side a.vkm-active { background:color-mix(in srgb, var(--vkm-accent) 28%, transparent); }
    .vkm-hl-fill .vkm-side a, .vkm-hl-frame .vkm-side a { margin:3px 6px; padding:0 calc((var(--vkm-rail) - var(--vkm-ico)) / 2 - 6px); border-radius:12px; }
    .vkm-hl-frame .vkm-side a { border:1.5px solid transparent; }
    .vkm-hl-frame .vkm-side a.vkm-active { border-color:var(--vkm-accent); background:color-mix(in srgb, var(--vkm-accent) 10%, transparent); }
    .vkm-side-right.vkm-hl-line .vkm-side a.vkm-active::before { left:auto; right:0; }
    /* иконки */
    .vkm-ico { width:var(--vkm-ico); height:var(--vkm-ico); flex:none; display:flex; align-items:center; justify-content:center; }
    .vkm-ico svg { width:100%; height:100%; }
    .vkm-emoji { font-size:calc(var(--vkm-ico) * .9); line-height:1; }
    .vkm-line { color:var(--vkm-accent); }
    .vkm-duo { color:var(--vkm-accent); }
    .vkm-duo svg { fill:currentColor; fill-opacity:.25; }
    .vkm-side .vkm-lbl { opacity:0; transition:opacity .15s; }
    .vkm-shade { position:absolute; inset:0; background:#0008; opacity:0; pointer-events:none; transition:opacity .22s; z-index:2; }

    /* режим «Иконки»: узкая полоса, при раскрытии выезжает поверх контента */
    .vkm-m-icons .vkm-side { position:absolute; top:0; bottom:0; left:0; }
    .vkm-m-icons .vkm-main { margin-left:var(--vkm-rail); }
    /* режим «Скрыто»: панели не видно, выезжает целиком */
    .vkm-m-hidden .vkm-side { position:absolute; top:0; bottom:0; left:0; width:var(--vkm-full); transform:translateX(-100%); }
    /* режим «С подписями»: всегда открыто */
    .vkm-m-labels .vkm-side { width:var(--vkm-full); }
    .vkm-m-labels .vkm-lbl { opacity:1; }
    /* раскрыто */
    .vkm-open .vkm-side { width:var(--vkm-full); transform:none; box-shadow:4px 0 20px #0007; }
    .vkm-open .vkm-lbl { opacity:1; }
    .vkm-open .vkm-shade { opacity:1; pointer-events:auto; }
    .vkm-m-labels.vkm-open .vkm-shade { opacity:0; pointer-events:none; }

    /* меню справа */
    .vkm-side-right .vkm-body { flex-direction:row-reverse; }
    .vkm-side-right .vkm-side { border-right:0; border-left:1px solid var(--vkm-line); left:auto !important; right:0; }
    .vkm-side-right.vkm-m-icons .vkm-main { margin-left:0; margin-right:var(--vkm-rail); }
    .vkm-side-right.vkm-m-hidden .vkm-side { transform:translateX(100%); }
    .vkm-side-right.vkm-open .vkm-side { transform:none; box-shadow:-4px 0 20px #0007; }
    .vkm-side-right #vkm-fab, .vkm-side-right ~ #vkm-fab { left:auto; right:12px; }

    /* просмотр фото */
    .vkm-lb { position:fixed; inset:0; z-index:100000; background:#000e; display:flex; align-items:center; justify-content:center; }
    .vkm-lb img { max-width:100%; max-height:100%; object-fit:contain; }
    .vkm-lb .vkm-lbn { position:absolute; bottom:24px; left:0; right:0; text-align:center; color:#fff9; font:14px sans-serif; }
    .vkm-lb a { position:absolute; top:16px; right:16px; color:#fff; font:14px sans-serif; background:#fff2; padding:8px 12px; border-radius:10px; text-decoration:none; }

    /* превью наборов иконок в настройках */
    .vkm-sets { display:grid; grid-template-columns:repeat(auto-fill, minmax(96px, 1fr)); gap:8px; }
    .vkm-setc { background:var(--vkm-card); border:1.5px solid transparent; border-radius:14px; padding:10px 6px; color:var(--vkm-text);
                display:flex; flex-direction:column; align-items:center; gap:8px; font-size:13px; --vkm-ico:24px; }
    .vkm-setc.on { border-color:var(--vkm-accent); }
    .vkm-setc .vkm-row3 { display:flex; gap:6px; }
    .vkm-range { width:100%; accent-color:var(--vkm-accent); }

    /* --- лента --- */
    .vkm-main { flex:1; min-width:0; overflow-y:auto; -webkit-overflow-scrolling:touch; padding:0 14px 40px; }
    .vkm-filter { display:flex; align-items:center; justify-content:space-between; padding:14px 0; border-bottom:1px solid var(--vkm-line);
                  color:var(--vkm-accent); font-size:18px; position:relative; }
    .vkm-filter select { position:absolute; inset:0; opacity:0; width:100%; }
    .vkm-post { padding:16px 0; border-bottom:1px solid var(--vkm-line); }
    .vkm-ph { display:flex; gap:12px; align-items:center; margin-bottom:10px; }
    .vkm-ava { width:44px; height:44px; border-radius:10px; object-fit:cover; flex:none; background:var(--vkm-accent);
               display:flex; align-items:center; justify-content:center; font-weight:700; color:#fff; font-size:18px; }
    .vkm-name { font-weight:600; font-size:16px; color:var(--vkm-text); text-decoration:none; display:block; }
    .vkm-date { color:var(--vkm-sub); font-size:13px; }
    .vkm-text { white-space:pre-wrap; word-wrap:break-word; margin:0 0 10px; display:-webkit-box; -webkit-line-clamp:8;
                -webkit-box-orient:vertical; overflow:hidden; }
    .vkm-text.vkm-full { -webkit-line-clamp:unset; display:block; }
    .vkm-more { color:var(--vkm-accent); font-size:14px; margin:-4px 0 10px; cursor:pointer; }
    .vkm-pics { display:grid; gap:4px; border-radius:14px; overflow:hidden; margin-bottom:8px; }
    .vkm-pics.n1 { grid-template-columns:1fr; } .vkm-pics.n2 { grid-template-columns:1fr 1fr; }
    .vkm-pics.n3, .vkm-pics.n4 { grid-template-columns:1fr 1fr; }
    .vkm-pics img { width:100%; height:100%; max-height:420px; object-fit:cover; display:block; aspect-ratio:auto; }
    .vkm-pics:not(.n1) img { aspect-ratio:1; }
    .vkm-clip { display:flex; align-items:center; gap:8px; padding:12px; border-radius:12px; background:var(--vkm-card);
                color:var(--vkm-accent); text-decoration:none; margin-bottom:8px; }
    .vkm-acts { display:flex; align-items:center; gap:18px; color:var(--vkm-sub); }
    .vkm-act { display:flex; align-items:center; gap:6px; background:none; border:0; color:inherit; font-size:15px; padding:4px 0; cursor:pointer; }
    .vkm-act.vkm-liked { color:#ff5c6c; }
    .vkm-act.vkm-bm { margin-left:auto; }
    .vkm-status { text-align:center; color:var(--vkm-sub); padding:24px 0; }

    /* --- настройки --- */
    .vkm-set h2 { font-size:15px; color:var(--vkm-sub); font-weight:500; margin:22px 0 10px; text-transform:uppercase; letter-spacing:.5px; }
    .vkm-seg { display:flex; background:var(--vkm-card); border-radius:12px; padding:3px; }
    .vkm-seg button { flex:1; background:none; border:0; color:var(--vkm-sub); padding:9px 4px; border-radius:10px; font-size:14px; }
    .vkm-seg button.on { background:#ffffff18; color:var(--vkm-text); }
    .vkm-swatches { display:flex; gap:10px; flex-wrap:wrap; }
    .vkm-sw { width:38px; height:38px; border-radius:10px; border:0; color:#0009; font-size:20px; }
    .vkm-row { display:flex; align-items:center; gap:12px; padding:10px 0; border-bottom:1px solid var(--vkm-line); }
    .vkm-row input { width:20px; height:20px; accent-color:var(--vkm-accent); }
    .vkm-link { color:var(--vkm-accent); display:block; padding:12px 0; text-decoration:none; }

    /* --- боковое меню: список + подвал (профиль, настройки) --- */
    .vkm-side { display:flex; flex-direction:column; }
    .vkm-side .vkm-items { flex:1; overflow-y:auto; overflow-x:hidden; }
    .vkm-side .vkm-foot { border-top:1px solid var(--vkm-line); padding:4px 0; }
    .vkm-side .vkm-foot .vkm-me-ava { width:var(--vkm-ico); height:var(--vkm-ico); border-radius:50%; object-fit:cover; flex:none; }
    .vkm-badge { position:absolute; left:calc(var(--vkm-rail) / 2 + var(--vkm-ico) / 2 - 10px); top:4px; min-width:18px; height:18px;
                 padding:0 5px; border-radius:9px; background:var(--vkm-accent); color:#fff; font-size:11px; line-height:18px;
                 text-align:center; font-weight:600; z-index:2; }
    .vkm-open .vkm-badge, .vkm-m-labels .vkm-badge { left:auto; right:12px; top:50%; transform:translateY(-50%); }

    /* --- стена: шапка профиля / сообщества --- */
    .vkm-wallh { margin:0 -14px; border-bottom:1px solid var(--vkm-line); padding-bottom:14px; }
    .vkm-cover { height:120px; background:linear-gradient(135deg, var(--vkm-accent), color-mix(in srgb, var(--vkm-accent) 40%, #000)) center/cover; }
    .vkm-wallh .vkm-wi { display:flex; gap:14px; align-items:flex-end; padding:0 14px; margin-top:-36px; }
    .vkm-wallh .vkm-big { width:84px; height:84px; border-radius:50%; border:3px solid var(--vkm-bg); object-fit:cover; background:var(--vkm-card); flex:none; }
    .vkm-wallh h2 { margin:0 0 4px; font-size:20px; }
    .vkm-wallh .vkm-sub { color:var(--vkm-sub); font-size:14px; }
    .vkm-wallh .vkm-desc { padding:10px 14px 0; color:var(--vkm-text); white-space:pre-wrap; font-size:14px; }
    .vkm-btns { display:flex; gap:8px; padding:12px 14px 0; flex-wrap:wrap; }
    .vkm-btn { background:var(--vkm-card); color:var(--vkm-text); border:0; border-radius:10px; padding:8px 14px; font-size:14px; text-decoration:none; }
    .vkm-btn.acc { background:var(--vkm-accent); color:#fff; }

    /* --- списки (друзья, группы, профиль) --- */
    .vkm-chips { display:flex; gap:8px; overflow-x:auto; padding:12px 0; border-bottom:1px solid var(--vkm-line); }
    .vkm-chip { white-space:nowrap; background:var(--vkm-card); color:var(--vkm-text); border-radius:16px; padding:6px 12px; font-size:14px; text-decoration:none; }
    .vkm-chip.on { background:var(--vkm-accent); color:#fff; }
    .vkm-li { display:flex; align-items:center; gap:14px; padding:10px 0; border-bottom:1px solid var(--vkm-line); color:var(--vkm-text); text-decoration:none; }
    .vkm-li img, .vkm-li .vkm-ava { width:48px; height:48px; border-radius:50%; object-fit:cover; flex:none; }
    .vkm-li b { font-weight:600; display:block; }
    .vkm-li small { color:var(--vkm-sub); font-size:13px; }
    .vkm-hub .vkm-li { gap:18px; border:0; padding:12px 2px; }
    .vkm-hub .vkm-li .vkm-ico { --vkm-ico:26px; }
    .vkm-hubh { display:flex; align-items:center; gap:14px; padding:16px 0; border-bottom:1px solid var(--vkm-line); margin-bottom:6px; }
    .vkm-hubh img, .vkm-hubh .vkm-ava { width:64px; height:64px; border-radius:50%; object-fit:cover; }
    .vkm-hubh b { font-size:19px; display:block; }

    /* быстрые разделы на своей странице */
    .vkm-tiles { display:grid; grid-template-columns:repeat(4, 1fr); gap:6px; padding:16px 10px 4px; }
    .vkm-tiles a { display:flex; flex-direction:column; align-items:center; gap:6px; padding:8px 2px; border-radius:12px;
                   color:var(--vkm-text); text-decoration:none; font-size:12px; --vkm-ico:38px; }
    .vkm-tiles a:active { background:#ffffff10; }
    .vkm-tabs { margin:10px 14px 0; border:0; padding:4px 0 0; }
    .vkm-tabs .vkm-chip { border:0; }

    /* фото и альбомы */
    .vkm-albums { display:grid; grid-template-columns:1fr 1fr; gap:8px; padding-top:12px; }
    .vkm-album { position:relative; aspect-ratio:4/3; border:0; padding:0; border-radius:12px; overflow:hidden; background:var(--vkm-card); color:#fff; text-align:left; }
    .vkm-album img { width:100%; height:100%; object-fit:cover; display:block; }
    .vkm-album span { position:absolute; left:0; right:0; bottom:0; padding:24px 10px 8px; background:linear-gradient(transparent, #000b); }
    .vkm-album small { display:block; font-size:12px; opacity:.8; } .vkm-album b { font-size:14px; }
    .vkm-pgrid { display:grid; grid-template-columns:repeat(3, 1fr); gap:3px; padding-top:12px; }
    .vkm-pgrid img { width:100%; aspect-ratio:1; object-fit:cover; display:block; border-radius:4px; }

    /* поиск */
    .vkm-sbox { display:flex; align-items:center; gap:8px; margin:12px 0 0; padding:0 4px 0 12px; background:var(--vkm-card);
                border-radius:12px; color:var(--vkm-sub); }
    .vkm-sbox input { flex:1; min-width:0; background:none; border:0; outline:0; color:var(--vkm-text); font-size:16px; padding:11px 0; }
    .vkm-sh { font-size:13px; color:var(--vkm-sub); text-transform:uppercase; letter-spacing:.5px; margin:16px 0 4px; font-weight:500; }
    .vkm-sub-btn { margin-left:auto; flex:none; background:var(--vkm-card); color:var(--vkm-accent); border:0; border-radius:10px; padding:7px 12px; font-size:13px; }
    .vkm-li > div { min-width:0; } .vkm-li small { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }

    /* --- наша полоса проигрывателя --- */
    #vkm-player { position:fixed; left:0; right:0; bottom:0; height:64px; z-index:99996; display:none; align-items:center; gap:12px;
                  padding:0 8px 0 12px; background:var(--vkm-panel); border-top:1px solid var(--vkm-line); color:var(--vkm-text);
                  font:14px/1.3 -apple-system, Roboto, sans-serif; box-shadow:0 -4px 16px #0005; }
    html.vkm-has-player #vkm-player { display:flex; }
    #vkm-player .vkm-pl-bar { position:absolute; left:0; top:-1px; height:2px; width:calc(var(--p, 0) * 100%); background:var(--vkm-accent); transition:width .5s linear; }
    #vkm-player .vkm-pl-cover { width:44px; height:44px; border-radius:8px; object-fit:cover; background:var(--vkm-card); flex:none;
                                display:flex; align-items:center; justify-content:center; color:var(--vkm-accent); }
    #vkm-player .vkm-pl-meta { flex:1; min-width:0; cursor:pointer; }
    #vkm-player .vkm-pl-meta b, #vkm-player .vkm-pl-meta small { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    #vkm-player .vkm-pl-meta small { color:var(--vkm-sub); font-size:13px; }
    #vkm-player button { background:none; border:0; color:var(--vkm-text); width:44px; height:44px; border-radius:22px; display:flex;
                         align-items:center; justify-content:center; flex:none; }
    #vkm-player button.vkm-pl-play { background:var(--vkm-accent); color:#fff; width:42px; height:42px; }
    #vkm-player button:disabled { opacity:.3; }
    html.vkm-has-player .AudioPlayerBottomContainer, html.vkm-has-player [class*="AudioPlayerBottom"]:not(#vkm-player) { display:none !important; }
    html.vkm-has-player .vkm-main { padding-bottom:90px; }
    html.vkm-has-player body { padding-bottom:64px !important; }
    html.vkm-has-player #vkm-fab { bottom:82px; }
    html.vkm-has-player .vkm-side .vkm-foot { padding-bottom:68px; }

    .vkm-toast { position:fixed; left:50%; bottom:30px; transform:translateX(-50%); background:#000d; color:#fff;
                 padding:10px 16px; border-radius:10px; z-index:100001; font:14px sans-serif; }
    /* кнопка меню на «чужих» страницах */
    #vkm-fab { position:fixed; left:12px; bottom:18px; z-index:99995; width:48px; height:48px; border-radius:14px;
               background:var(--vkm-accent); color:#fff; border:0; display:flex; align-items:center; justify-content:center; box-shadow:0 3px 12px #0008; }
  `;

  // Перекраска оригинальных страниц ВК под наш стиль: подменяем цветовые переменные VKUI
  const cssReskin = () => `
    html:not(.vkm-stock), html:not(.vkm-stock) body, html:not(.vkm-stock) [class*="vkui--"], html:not(.vkm-stock) [scheme], html:not(.vkm-stock) [class*="vkuiAppRoot"], html:not(.vkm-stock) [class*="Theme"] {
      --vkui--color_background: var(--vkm-bg) !important;
      --vkui--color_background_page: var(--vkm-bg) !important;
      --vkui--color_background_content: var(--vkm-panel) !important;
      --vkui--color_background_modal: var(--vkm-panel) !important;
      --vkui--color_background_secondary: var(--vkm-card) !important;
      --vkui--color_background_tertiary: var(--vkm-card) !important;
      --vkui--color_header_background: var(--vkm-panel) !important;
      --vkui--color_text_primary: var(--vkm-text) !important;
      --vkui--color_text_secondary: var(--vkm-sub) !important;
      --vkui--color_text_subhead: var(--vkm-sub) !important;
      --vkui--color_text_link: var(--vkm-accent) !important;
      --vkui--color_text_accent: var(--vkm-accent) !important;
      --vkui--color_text_accent_themed: var(--vkm-accent) !important;
      --vkui--color_icon_accent: var(--vkm-accent) !important;
      --vkui--color_icon_accent_themed: var(--vkm-accent) !important;
      --vkui--color_stroke_accent: var(--vkm-accent) !important;
      --vkui--color_background_accent: var(--vkm-accent) !important;
      --vkui--color_background_accent_themed: var(--vkm-accent) !important;
      --vkui--color_background_accent_alternative: var(--vkm-accent) !important;
      --vkui--color_separator_primary: var(--vkm-line) !important;
    }
    html:not(.vkm-stock), html:not(.vkm-stock) body { background: var(--vkm-bg) !important; }
  `;

  const styleEl = document.createElement('style');
  styleEl.id = 'vkmod-style';
  function applyCSS() {
    const parts = Object.keys(cssClassic).filter(k => S[k] && !(S.ui && (k === 'dark' || k === 'compact'))).map(k => cssClassic[k]);
    if (S.ui) parts.push(cssUI());
    if (S.ui && S.reskin) parts.push(cssReskin());
    styleEl.textContent = parts.join('\n');
    if (!styleEl.isConnected) (document.head || document.documentElement).appendChild(styleEl);
  }
  applyCSS();

  /* =====================================================================
   *  5. ОБЩИЕ ПОМОЩНИКИ
   * ===================================================================== */
  const norm = t => (t || '').replace(/[\s ]+/g, ' ').trim();
  const esc = t => (t || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const num = el => { const m = norm(el && el.textContent).match(/[\d,.]+\s*[KКkк]?/); return m ? m[0] : ''; };
  const isFeed = () => location.pathname === '/feed' && !/section=/.test(location.search);
  // «Настоящее» нажатие: часть кнопок ВК реагирует не на click, а на касание/нажатие мыши
  function realClick(el) {
    if (!el) return false;
    const t = el.querySelector('a[href], button, [role="button"], img') || el;
    const r = t.getBoundingClientRect();
    const o = { bubbles: true, cancelable: true, view: window, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0 };
    try {
      t.dispatchEvent(new PointerEvent('pointerdown', o)); t.dispatchEvent(new MouseEvent('mousedown', o));
      t.dispatchEvent(new PointerEvent('pointerup', o)); t.dispatchEvent(new MouseEvent('mouseup', o));
    } catch (e) {}
    t.click();
    return true;
  }
  // через сколько секунд без данных писать «пусто», а не «Загружаю…»
  let viewStart = Date.now();
  const waited = () => Date.now() - viewStart > 5000;
  const emptyMsg = txt => `${txt} <a class="vkm-link" href="#" data-act="pageorig">Открыть как в ВК</a>`;

  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'vkm-toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
  }

  /* =====================================================================
   *  6. ЧИСТКА КЛАССИЧЕСКОГО ВИДА (работает всегда)
   * ===================================================================== */
  const AD_MARKERS = ['Реклама', 'Рекламная запись', 'Промо'];
  const isAdPost = post => {
    const h = post.querySelector(SEL.postHeader);
    return post.hasAttribute('data-ad') || AD_MARKERS.some(m => norm(h && h.textContent).includes(m));
  };
  function cleanClassic() {
    document.querySelectorAll(SEL.post + ':not([data-vkm-ad])').forEach(p => {
      p.dataset.vkmAd = isAdPost(p) ? '1' : '0';
    });
    document.querySelectorAll('[data-vkm-ad="1"]').forEach(p => { p.style.display = S.hideAds ? 'none' : ''; });
    if (S.noAppBanner) {
      const stay = document.querySelector(SEL.appStayBtn);
      if (stay && !stay.dataset.vkmClicked) { stay.dataset.vkmClicked = '1'; stay.click(); }
    }
  }

  /* =====================================================================
   *  7. ЛЕНТА: сбор постов с оригинала
   *  Оригинальная лента виртуальная — посты вне экрана удаляются из DOM.
   *  Поэтому копим их в своём кэше и помним, где они были на странице.
   * ===================================================================== */
  const posts = new Map();   // id -> данные
  const order = [];          // порядок появления

  function extract(el) {
    const id = el.getAttribute('data-post-id');
    if (!id) return null;
    const title = el.querySelector(SEL.postTitle);
    const ava = el.querySelector(SEL.postAvatar);
    const textEl = el.querySelector(SEL.postText);
    const like = el.querySelector(SEL.likeBtn);
    const pics = [...el.querySelectorAll(SEL.postPhotos)]
      .map(i => i.currentSrc || i.src).filter(s => s && !s.startsWith('data:image/gif')).slice(0, 4);
    const photoLink = el.querySelector(SEL.postPhotoLink);
    return {
      id,
      ad: isAdPost(el),
      name: norm(title && title.textContent) || 'Без имени',
      nameHref: title ? title.href : '',
      ava: ava ? (ava.currentSrc || ava.src) : '',
      date: norm((el.querySelector(SEL.postDate) || {}).textContent),
      text: textEl ? (textEl.innerText || textEl.textContent || "").replace(/\n?(Показать (ещё|полностью)…?)\s*$/i, '').trim() : '',
      pics,
      photoHref: photoLink ? photoLink.href : '',
      clip: !!el.querySelector(SEL.postClip),
      likes: num(like),
      liked: like ? like.getAttribute('data-user-likes') === 'true' : false,
      comments: num(el.querySelector(SEL.commentBtn)),
      y: el.getBoundingClientRect().top + window.scrollY
    };
  }

  function collectPosts() {
    let added = false;
    document.querySelectorAll(SEL.postTop).forEach(el => {
      const d = extract(el);
      if (!d) return;
      const old = posts.get(d.id);
      if (!old) { posts.set(d.id, d); order.push(d.id); added = true; }
      else {
        // обновляем счётчики/лайк, но не затираем картинки пустыми (ленивая загрузка)
        Object.assign(old, d, { pics: d.pics.length ? d.pics : old.pics, ava: d.ava || old.ava });
        updateCard(old);
      }
    });
    if (added) renderFeed();
  }

  // Находит пост в оригинале (докручивая страницу под нашим слоем, если он выгружен)
  async function findOriginal(id) {
    const q = () => document.querySelector(`${SEL.postTop}[data-post-id="${id}"]`);
    let el = q();
    if (el) return el;
    const d = posts.get(id);
    if (!d) return null;
    window.scrollTo(0, Math.max(0, d.y - 200));
    for (let i = 0; i < 15 && !el; i++) { await sleep(100); el = q(); }
    return el;
  }

  async function doLike(id, btn) {
    const el = await findOriginal(id);
    const like = el && el.querySelector(SEL.likeBtn);
    if (!like) { toast('Пост не найден, открываю его'); location.href = '/wall' + id; return; }
    like.click();
    // оптимистично перерисовываем, потом сверяемся с оригиналом
    const d = posts.get(id); d.liked = !d.liked; updateCard(d);
    await sleep(600); collectPosts();
  }

  async function doBookmark(id) {
    const el = await findOriginal(id);
    const mb = el && el.querySelector(SEL.menuBtn);
    if (!mb) { toast('Не нашёл меню поста'); return; }
    mb.click();
    for (let i = 0; i < 15; i++) {
      await sleep(100);
      const item = [...document.querySelectorAll('[role="menuitem"], [role="button"], button, a')]
        .find(x => /заклад/i.test(x.textContent) && x.offsetParent !== null && !x.closest('#vkm-root'));
      if (item) { const t = norm(item.textContent); item.click(); toast(t); return; }
    }
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    toast('Пункт «В закладки» не найден');
  }

  /* =====================================================================
   *  8. ОТРИСОВКА СВОЕГО ИНТЕРФЕЙСА
   *  Режимы страниц:
   *   feed    — своя лента
   *   wall    — своя стена профиля/сообщества
   *   groups  — свой список сообществ
   *   friends — свой список друзей
   *   hybrid  — оригинал ВК (перекрашенный) + наше выезжающее меню
   *  Виртуальные экраны поверх любой страницы: profile (как в Kate), settings.
   * ===================================================================== */
  let root, mainEl, view = 'posts', kind = '', listKey = '', wallKey = '';

  // --- кто я: id и аватар из шапки ВК, имя — со своей страницы ---
  let meCheckedAt = 0;
  function detectMe() {
    // поиск себя по всем ссылкам страницы — не чаще раза в 5 секунд
    if (Date.now() - meCheckedAt < 5000) return;
    meCheckedAt = Date.now();
    const m0 = me();
    for (const a of document.querySelectorAll('a[href]')) {
      if (a.closest('#vkm-root')) continue;
      const m = (a.getAttribute('href') || '').match(/\/id(\d+)\/?$/);
      const img = a.querySelector('img');
      if (m && img && +(img.getAttribute('width') || 99) <= 48) {
        if (m0.id !== m[1] || m0.ava !== (img.currentSrc || img.src)) {
          S.me = Object.assign({}, m0, { id: m[1], ava: img.currentSrc || img.src }); save();
        }
        break;
      }
    }
    const nameEl = document.querySelector('[data-testid="profile_info_name"]');
    if (nameEl && me().id && location.pathname === '/id' + me().id) {
      const n = norm(nameEl.textContent);
      if (n && n !== me().name) { S.me = Object.assign({}, me(), { name: n }); save(); }
    }
  }

  // --- счётчики (непрочитанные сообщения и т.п.) из скрытой нижней панели ВК ---
  function readBadges() {
    const out = {};
    document.querySelectorAll(SEL.tabbar + ' [data-testid="tabbar_counter"]').forEach(c => {
      const a = c.closest('a[href]'); const n = norm(c.textContent);
      if (!a || !n) return;
      const path = new URL(a.href, location.href).pathname;
      const m = MENU.find(x => String(hrefOf(x)).split('?')[0] === path);
      if (m) out[m.id] = n;
    });
    return out;
  }

  // --- страницы, которые пользователь попросил показывать «как в ВК» ---
  const origSet = () => { try { return JSON.parse(sessionStorage.getItem('vkm-orig') || '[]'); } catch (e) { return []; } };
  function setOrig(path, on) {
    const set = origSet(); const i = set.indexOf(path);
    if (on && i < 0) set.push(path); if (!on && i >= 0) set.splice(i, 1);
    try { sessionStorage.setItem('vkm-orig', JSON.stringify(set)); } catch (e) {}
  }

  const RESERVED = new Set(['feed', 'mail', 'im', 'groups', 'friends', 'audio', 'menu', 'settings', 'bookmarks', 'docs',
    'discover_search', 'video', 'videos', 'photos', 'albums', 'search', 'notifications', 'clips', 'apps', 'games', 'market', 'vkui']);
  // разделы поиска, которые рисуем сами; музыка, видео, клипы, игры и т.п. — оригинал
  const OUR_SEARCH = ['search_all', 'people', 'communities', 'statuses', 'channels'];
  function pageKind() {
    const p = location.pathname;
    if (origSet().includes(p)) return 'hybrid';
    if (p === '/feed' && !/section=/.test(location.search)) return 'feed';
    if (p === '/groups') return 'groups';
    if (p === '/friends' && !/act=/.test(location.search)) return 'friends';
    if (/^\/(albums?-?\d|photos)/.test(p)) return 'photos';
    if (p === '/search') {
      const sec = new URLSearchParams(location.search).get('section') || 'search_all';
      return OUR_SEARCH.includes(sec) ? 'search' : 'hybrid';
    }
    if (document.querySelector('[data-testid="profile_info"], [data-testid="group-header"], [data-testid="group-page-header"]')) return 'wall';
    // по адресу угадываем стену только для id123 / club123 / public123 / event123;
    // короткие адреса (fallout_art) — когда ВК дорисует шапку профиля/сообщества
    if (/^\/(id|club|public|event)\d+$/.test(p)) return 'wall';
    return 'hybrid';
  }

  // --- навигация без перезагрузки: просим роутер ВК сменить страницу ---
  let mutCount = 0;
  function navigate(url, orig) {
    const u = new URL(url, location.href);
    if (u.origin !== location.origin) { location.href = u.href; return; }
    setOrig(u.pathname, !!orig);
    const path = u.pathname + u.search;
    if (path === location.pathname + location.search) { lastPath = ''; onRoute(true); return; }
    // 1) есть такая же ссылка у самого ВК (нижняя панель, вкладки) — жмём её, ВК откроет без перезагрузки
    const same = [...document.querySelectorAll('a[href]')].find(a => {
      if (a.closest('#vkm-root, #vkm-player')) return false;
      try { const h = new URL(a.href); return h.origin === u.origin && h.pathname === u.pathname && h.search === u.search; } catch (e) { return false; }
    }) || [...document.querySelectorAll(SEL.tabbar + ' a[href]')].find(a => new URL(a.href).pathname === u.pathname && !u.search);
    if (same) { same.click(); setTimeout(() => onRoute(), 60); return; }
    // 2) иначе — обычный переход (надёжно, но с загрузкой страницы)
    location.assign(path);
  }


  /* ---------- карточки постов ---------- */
  function cardHTML(d) {
    const letter = esc((d.name[0] || '?').toUpperCase());
    const ava = d.ava ? `<img class="vkm-ava" src="${esc(d.ava)}" alt="">` : `<div class="vkm-ava">${letter}</div>`;
    const pics = d.pics.length
      ? `<a class="vkm-pics n${d.pics.length}" href="${esc(d.photoHref || '/wall' + d.id)}">${d.pics.map(s => `<img loading="lazy" src="${esc(s)}" alt="">`).join('')}</a>` : '';
    const clip = d.clip ? `<a class="vkm-clip" href="/wall${esc(d.id)}" data-orig="1">${svg('play')} Видео — открыть</a>` : '';
    const long = d.text.length > 400 || d.text.split('\n').length > 8;
    return `
      <div class="vkm-ph">${ava}<div><a class="vkm-name" href="${esc(d.nameHref)}">${esc(d.name)}</a><div class="vkm-date">${esc(d.date)}</div></div></div>
      ${d.text ? `<div class="vkm-text">${esc(d.text)}</div>${long ? '<div class="vkm-more">Показать полностью</div>' : ''}` : ''}
      ${pics}${clip}
      <div class="vkm-acts">
        <button class="vkm-act vkm-like ${d.liked ? 'vkm-liked' : ''}">${svg('heart', d.liked)}<span>${esc(d.likes)}</span></button>
        <a class="vkm-act" href="/wall${esc(d.id)}" data-orig="1">${svg('comment')}<span>${esc(d.comments)}</span></a>
        <button class="vkm-act vkm-bm">${svg('bookmarks')}</button>
      </div>`;
  }

  function passFilter(d) {
    if (d.ad && S.hideAds) return false;
    if (kind !== 'feed') return true;
    if (S.feedFilter === 'photo') return d.pics.length > 0;
    if (S.feedFilter === 'text') return !d.pics.length && !d.clip;
    return true;
  }

  function renderFeed() {
    if (!root || (view !== 'posts' && view !== 'search')) return;
    const list = mainEl.querySelector('.vkm-list'); if (!list) return;
    order.forEach(id => {
      const d = posts.get(id);
      let card = list.querySelector(`[data-id="${CSS.escape(id)}"]`);
      if (!card) {
        card = document.createElement('div');
        card.className = 'vkm-post'; card.dataset.id = id;
        card.innerHTML = cardHTML(d);
        list.appendChild(card);
      }
      card.style.display = passFilter(d) ? '' : 'none';
    });
    const st = mainEl.querySelector('.vkm-status');
    const empty = document.querySelector('[data-testid="empty_wall"]');
    if (order.length) st.textContent = 'Загружаю ещё…';
    else st.innerHTML = empty ? 'На стене пока нет записей' : waited() ? emptyMsg('Записей не найдено.') : 'Загружаю…';
  }

  function updateCard(d) {
    if (!root) return;
    const card = root.querySelector(`.vkm-post[data-id="${CSS.escape(d.id)}"]`);
    if (!card) return;
    const key = `${d.liked}|${d.likes}|${d.pics.length}`;
    if (card.dataset.key === key) return;
    card.dataset.key = key;
    const like = card.querySelector('.vkm-like');
    like.classList.toggle('vkm-liked', d.liked);
    like.innerHTML = `${svg('heart', d.liked)}<span>${esc(d.likes)}</span>`;
    if (d.pics.length && !card.querySelector('.vkm-pics')) card.innerHTML = cardHTML(d);
  }

  // Когда долистали до низа нашего списка — крутим оригинал вниз, ВК подгружает ещё
  function watchBottom() {
    const st = mainEl.querySelector('.vkm-status'); if (!st) return;
    new IntersectionObserver(es => {
      if (es[0].isIntersecting) window.scrollTo(0, document.documentElement.scrollHeight);
    }, { root: mainEl, rootMargin: '600px' }).observe(st);
  }

  /* ---------- шапка стены ---------- */
  function wallInfo() {
    const q = s => document.querySelector(s);
    const t = s => norm((q(s) || {}).textContent);
    const img = s => {
      const e = q(s); if (!e) return '';
      const i = e.tagName === 'IMG' ? e : e.querySelector('img');
      if (i) return i.currentSrc || i.src;
      const m = (getComputedStyle(e).backgroundImage || '').match(/url\("?(.*?)"?\)/);
      return m ? m[1] : '';
    };
    return {
      name: t('[data-testid="profile_info_name"]') || t('[data-testid="group-name"]') || document.title.split('|')[0].trim(),
      ava: img('[data-testid="profile-avatar"]') || img('[data-testid="communityheader_avatar"]'),
      cover: img('[data-testid="communityheader_cover_image"]') || img('[data-testid="communityheader_cover"]'),
      desc: t('[data-testid="community-description-text"]'),
      subs: t('[data-testid="community-subscribed-count"]'),
      group: !!q('[data-testid="group-header"], [data-testid="group-page-header"]'),
      mine: me().id && location.pathname === '/id' + me().id,
      canPost: !!q('[data-testid="posting_create_post_button"]'),
      tabs: [...document.querySelectorAll('[data-testid^="group_tab_"]')]
        .map(e => ({ id: e.getAttribute('data-testid'), name: norm(e.textContent), on: e.getAttribute('aria-selected') === 'true' }))
        .filter(t => t.name)
    };
  }
  // Быстрые разделы на своей странице (как в Kate Mobile)
  const MY_TILES = () => [
    ['friends', 'Друзья', '/friends'], ['groups', 'Группы', '/groups?tab=my'], ['photos', 'Фото', '/albums' + (me().id || '')],
    ['music', 'Аудио', '/audio'], ['video', 'Видео', 'https://vkvideo.ru'], ['bookmarks', 'Закладки', '/bookmarks'],
    ['replies', 'Ответы', '/feed?section=notifications'], ['mail', 'Сообщения', '/mail']
  ];
  // Вкладки, которые показываем своими силами; остальные — оригинал ВК
  const OUR_TABS = ['group_tab_main', 'group_tab_wall'];

  function renderWallHead() {
    const box = mainEl.querySelector('.vkm-wallh'); if (!box) return;
    const w = wallInfo();
    const key = JSON.stringify(w);
    if (key === wallKey) return;
    wallKey = key;
    root.querySelector('h1').textContent = w.name || (w.group ? 'Сообщество' : 'Профиль');
    box.innerHTML = `
      <div class="vkm-cover" ${w.cover ? `style="background-image:url('${esc(w.cover)}')"` : ''}></div>
      <div class="vkm-wi">${w.ava ? `<img class="vkm-big" src="${esc(w.ava)}" alt="">` : '<div class="vkm-big"></div>'}
        <div><h2>${esc(w.name)}</h2><div class="vkm-sub">${esc(w.subs || (w.group ? 'Сообщество' : (w.mine ? 'Это вы' : '')))}</div></div></div>
      ${w.desc ? `<div class="vkm-desc">${esc(w.desc)}</div>` : ''}
      <div class="vkm-btns">
        ${w.canPost ? '<button class="vkm-btn acc" data-proxy="posting_create_post_button">✎ Новая запись</button>' : ''}
        ${w.mine ? '<a class="vkm-btn" href="#vkm-profile">Мой профиль</a>' : ''}
        <a class="vkm-btn" href="${esc(location.pathname)}" data-orig="1">Страница в ВК</a>
      </div>
      ${w.mine ? `<div class="vkm-tiles">${MY_TILES().map(([ic, label, href]) =>
        `<a href="${esc(href)}" ${href.startsWith('http') ? 'target="_blank"' : ''}>${menuIcon(ic)}<span>${label}</span></a>`).join('')}</div>` : ''}
      ${w.tabs.length > 1 ? `<div class="vkm-chips vkm-tabs">${w.tabs.map(t =>
        `<button class="vkm-chip ${t.on ? 'on' : ''}" data-tab="${esc(t.id)}">${esc(t.name)}</button>`).join('')}</div>` : ''}`;
  }

  // Нажатия в шапке стены: передаём их настоящим кнопкам ВК
  function onWallClick(e) {
    const px = e.target.closest('[data-proxy]');
    if (px) {
      e.preventDefault();
      const orig = document.querySelector(`[data-testid="${px.dataset.proxy}"]`);
      if (!orig) { toast('Кнопка не найдена'); return; }
      // окно создания записи — оригинальное, показываем страницу ВК
      setOrig(location.pathname, true); onRoute(true);
      setTimeout(() => orig.click(), 100);
      return;
    }
    const tb = e.target.closest('[data-tab]');
    if (tb) {
      e.preventDefault();
      const orig = document.querySelector(`[data-testid="${tb.dataset.tab}"]`);
      if (!orig) return;
      orig.click();
      if (OUR_TABS.includes(tb.dataset.tab)) {
        posts.clear(); order.length = 0;
        mainEl.querySelector('.vkm-list').innerHTML = '';
        wallKey = '';
        setTimeout(() => { renderWallHead(); collectPosts(); renderFeed(); }, 400);
      } else {
        // фото, видео, музыка профиля — показываем оригинальную вкладку
        setOrig(location.pathname, true); onRoute(true);
      }
    }
  }


  function postsView() {
    view = 'posts';
    wallKey = '';
    const isFeedPage = kind === 'feed';
    root.querySelector('h1').textContent = isFeedPage ? 'Новости' : '';
    const names = { all: 'Все новости', photo: 'Только с фото', text: 'Только текст' };
    mainEl.innerHTML = (isFeedPage ? `
      <div class="vkm-filter"><span>${names[S.feedFilter]}</span>${svg('chevron')}
        <select>${Object.keys(names).map(k => `<option value="${k}" ${k === S.feedFilter ? 'selected' : ''}>${names[k]}</option>`).join('')}</select>
      </div>` : '<div class="vkm-wallh"></div>') + `
      <div class="vkm-list"></div>
      <div class="vkm-status">Загружаю…</div>`;
    const sel = mainEl.querySelector('select');
    if (sel) sel.onchange = e => { S.feedFilter = e.target.value; save(); postsView(); };
    mainEl.scrollTop = 0;
    if (!isFeedPage) renderWallHead();
    renderFeed();
    watchBottom();
  }

  /* ---------- списки: сообщества и друзья ---------- */
  const cleanHref = h => h.replace(/([?&])trackcode=[^&]*&?/, '$1').replace(/[?&]$/, '');
  function readGroups() {
    let els = [...document.querySelectorAll('a[data-testid="group_item_list"]')];
    if (!els.length) els = [...document.querySelectorAll('a[data-testid="group_item"]')];
    return els.map((a, n) => {
      const box = a.parentElement || a;
      const t = id => norm((box.querySelector(`[data-testid="${id}"]`) || {}).textContent);
      const name = t('group_item_list_name') || a.getAttribute('aria-label') || norm(a.textContent);
      const img = a.querySelector('img') || box.querySelector('[data-testid="group_item_list_avatar"] img');
      const sub = t('group_item_list_description') || [...a.querySelectorAll('*')].filter(x => !x.children.length).map(x => norm(x.textContent))
        .filter(x => x && x !== name && !/^Подписаться$/.test(x)).slice(0, 2).join(' · ');
      const btn = a.querySelector('[data-testid="group_item_button"]') || box.querySelector('[data-testid="group_item_button"]');
      if (btn) btn.dataset.vkmG = n;
      return { href: cleanHref(a.href), name, ava: img ? (img.currentSrc || img.src) : '', sub, btn: btn ? norm(btn.textContent) : '', n };
    });
  }

  function readChips() {
    return [...document.querySelectorAll('a[data-testid="open-section-btn"]')].map(a => ({
      href: cleanHref(a.href), name: a.getAttribute('aria-label') || norm(a.textContent),
      on: new URL(a.href).search === location.search && new URL(a.href).pathname === location.pathname
    })).filter(c => c.name);
  }
  const PEOPLE_SKIP = /^\/(feed|mail|im|groups|friends|audio|menu|settings|bookmarks|docs|search|discover_search|video|clips?|albums?|photos?|wall|apps|games|market|support|fave|gifts?|stories|narratives?|podcasts?|vkui|edit|discover|login|join|restore|terms|privacy|blog|about|dev|ads|pay|verify|club\d|public\d|event\d)/;
  function readPeople() {
    const map = new Map();
    document.querySelectorAll('a[href]').forEach(a => {
      if (a.closest('#vkm-root, #vkm-player, ' + SEL.tabbar + ', [data-testid^="group_item"], [data-testid="post"], header')) return;
      let u; try { u = new URL(a.href); } catch (e) { return; }
      if (u.origin !== location.origin) return;
      const path = u.pathname.replace(/\/$/, '');
      // профиль: /id123 или короткий адрес /durov
      if (!/^\/(id\d+|[a-z0-9_.]{3,})$/i.test(path) || PEOPLE_SKIP.test(path)) return;
      if (me().id && path === '/id' + me().id) return;
      const p = map.get(path) || { href: path, name: '', ava: '', sub: '' };
      const img = a.querySelector('img');
      if (img && !p.ava) p.ava = img.currentSrc || img.src;
      const n = a.getAttribute('aria-label') || norm(a.textContent);
      if (n && !p.name && n.length < 80) p.name = n;
      map.set(path, p);
    });
    // короткий адрес без аватарки — скорее служебная ссылка, а не человек
    return [...map.values()].filter(p => p.name && (/^\/id\d+$/.test(p.href) || p.ava));
  }


  function listView(title) {
    view = 'list';
    listKey = '';
    root.querySelector('h1').textContent = title;
    mainEl.innerHTML = '<div class="vkm-chips" hidden></div><div class="vkm-items2"></div><div class="vkm-status">Загружаю…</div>';
    mainEl.scrollTop = 0;
    renderList();
    watchBottom();
  }
  function renderList() {
    if (!root || view !== 'list') return;
    const items = kind === 'groups' ? readGroups() : readPeople();
    const chips = kind === 'groups' ? readChips() : [];
    const key = items.map(i => i.href + i.ava).join() + '|' + chips.map(c => c.name + c.on).join();
    if (key === listKey && !(items.length === 0 && waited())) return;
    listKey = key;
    const ch = mainEl.querySelector('.vkm-chips');
    ch.hidden = !chips.length;
    ch.innerHTML = chips.map(c => `<a class="vkm-chip ${c.on ? 'on' : ''}" href="${esc(c.href)}">${esc(c.name)}</a>`).join('');
    mainEl.querySelector('.vkm-items2').innerHTML = items.map(i => `
      <a class="vkm-li" href="${esc(i.href)}">${i.ava ? `<img src="${esc(i.ava)}" alt="" loading="lazy">` : `<div class="vkm-ava">${esc(i.name[0] || '?')}</div>`}
        <div><b>${esc(i.name)}</b>${i.sub ? `<small>${esc(i.sub)}</small>` : ''}</div>
        ${i.btn ? `<button class="vkm-sub-btn" data-g="${i.n}">${esc(i.btn)}</button>` : ''}</a>`).join('');
    const empty = document.querySelector('[data-testid="friends_list_empty"]');
    mainEl.querySelector('.vkm-status').innerHTML = items.length ? 'Загружаю ещё…'
      : empty || waited() ? emptyMsg(kind === 'friends' ? 'Друзей не найдено.' : 'Ничего не найдено.') : 'Загружаю…';
  }

  /* ---------- профиль как в Kate Mobile ---------- */
  function profileView() {
    view = 'profile';
    root.querySelector('h1').textContent = 'Профиль';
    const id = me().id;
    const items = [
      ['friends', 'Друзья', '/friends'],
      ['wall', 'Стена', id ? '/id' + id : '/menu'],
      ['groups', 'Группы', '/groups?tab=my'],
      ['photos', 'Фото', '/albums' + (id || '')],
      ['music', 'Аудио', '/audio'],
      ['video', 'Видео', 'https://vkvideo.ru'],
      ['bookmarks', 'Закладки', '/bookmarks'],
      ['replies', 'Ответы', '/feed?section=notifications'],
      ['profile', 'Полный профиль', id ? '/id' + id : '/menu', true]
    ];
    const ava = me().ava ? `<img src="${esc(me().ava)}" alt="">` : `<div class="vkm-ava">🙂</div>`;
    mainEl.innerHTML = `<div class="vkm-hub">
      <a class="vkm-hubh vkm-li" href="${id ? '/id' + id : '/menu'}">${ava}<div><b>${esc(me().name || 'Мой профиль')}</b><small>открыть стену</small></div></a>
      ${items.map(([ic, label, href, orig]) => `<a class="vkm-li" href="${esc(href)}" ${orig ? 'data-orig="1"' : ''}>${menuIcon(ic)}<div><b>${label}</b></div></a>`).join('')}
    </div>`;
    mainEl.scrollTop = 0;
    refreshSide();
  }

  function settingsView() {
    view = 'settings';
    root.querySelector('h1').textContent = 'Настройки';
    const seg = (key, opts) => `<div class="vkm-seg" data-key="${key}">${Object.keys(opts)
      .map(v => `<button data-v="${v}" class="${S[key] === v ? 'on' : ''}">${opts[v]}</button>`).join('')}</div>`;
    mainEl.innerHTML = `<div class="vkm-set">
      <h2>Боковое меню</h2>${seg('sidebar', { hidden: 'Скрыто', icons: 'Иконки', labels: 'С подписями' })}
      <h2>Положение меню</h2>${seg('side', { left: 'Слева', right: 'Справа' })}
      <h2>Форма выделения</h2>${seg('hl', { line: 'Линия', fill: 'Заливка', frame: 'Рамка' })}
      <h2>Набор иконок</h2><div class="vkm-sets">${Object.keys(ICON_SETS).map(k =>
        `<button class="vkm-setc ${S.iconSet === k ? 'on' : ''}" data-set="${k}"><span class="vkm-row3">${
          ['news', 'mail', 'music'].map(i => menuIcon(i, k)).join('')}</span>${ICON_SETS[k]}</button>`).join('')}</div>
      <h2>Размер иконок: <span id="vkm-isz">${S.icoSize}</span> px</h2>
      <input class="vkm-range" type="range" min="20" max="40" step="2" value="${S.icoSize}">
      <h2>Акцент</h2><div class="vkm-swatches">${ACCENTS.map(c =>
        `<button class="vkm-sw" data-c="${c}" style="background:${c}">${c === S.accent ? '✓' : ''}</button>`).join('')}</div>
      <h2>Чистка и вид</h2>${Object.keys(TOGGLES).filter(k => k !== 'dark' && k !== 'compact').map(k =>
        `<label class="vkm-row"><input type="checkbox" data-t="${k}" ${S[k] ? 'checked' : ''}>${TOGGLES[k]}</label>`).join('')}
      <h2>Прочее</h2>
      <a class="vkm-link" href="/settings?act=menu" data-orig="1">Настройки аккаунта ВК →</a>
      <a class="vkm-link" href="#" data-classic>Вернуть классический вид</a>
    </div>`;
    mainEl.querySelectorAll('.vkm-seg button').forEach(b => b.onclick = () => {
      S[b.parentElement.dataset.key] = b.dataset.v; save(); rebuild('settings');
    });
    mainEl.querySelectorAll('.vkm-setc').forEach(b => b.onclick = () => { S.iconSet = b.dataset.set; save(); rebuild('settings'); });
    const rg = mainEl.querySelector('.vkm-range');
    rg.oninput = () => { S.icoSize = +rg.value; mainEl.querySelector('#vkm-isz').textContent = rg.value; applyCSS(); };
    rg.onchange = () => save();
    mainEl.querySelectorAll('.vkm-sw').forEach(b => b.onclick = () => { S.accent = b.dataset.c; save(); applyCSS(); settingsView(); });
    mainEl.querySelectorAll('[data-t]').forEach(c => c.onchange = () => { S[c.dataset.t] = c.checked; save(); applyCSS(); cleanClassic(); });
    mainEl.querySelector('[data-classic]').onclick = e => { e.preventDefault(); S.ui = false; save(); location.reload(); };
    refreshSide();
  }

  // Своё окно просмотра фото — чтобы не уходить со страницы и не терять ленту
  function openPhotos(id, imgEl) {
    const d = posts.get(id); if (!d) return;
    openViewer(d.pics, Math.max(0, d.pics.indexOf(imgEl.getAttribute('src'))), () => d.photoHref || '/wall' + id);
  }
  // Окно просмотра: pics — список картинок, hrefOfI(i) — ссылка «Открыть в ВК»
  function openViewer(pics, i, hrefOfI) {
    const lb = document.createElement('div');
    lb.className = 'vkm-lb';
    const draw = () => {
      lb.innerHTML = `<img src="${esc(pics[i])}" alt=""><a href="${esc(hrefOfI(i))}">Открыть в ВК</a>
        ${pics.length > 1 ? `<div class="vkm-lbn">${i + 1} / ${pics.length}</div>` : ''}`;
    };
    draw();
    let x0 = null;
    lb.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', e => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 50 && pics.length > 1) { i = (i + (dx < 0 ? 1 : -1) + pics.length) % pics.length; draw(); }
    });
    lb.addEventListener('click', e => {
      if (e.target.tagName === 'A') { e.preventDefault(); lb.remove(); setOrig(new URL(e.target.href).pathname, true); navigate(e.target.href, true); return; }
      if (pics.length > 1 && e.target.tagName === 'IMG') { i = (i + 1) % pics.length; draw(); return; }
      lb.remove();
    });
    document.body.appendChild(lb);
  }

  /* ---------- фотографии и альбомы ---------- */
  const imgSrc = el => { const i = el && el.querySelector('img'); return i ? (i.currentSrc || i.src) : ''; };
  function readPhotos() {
    const tabs = [...document.querySelectorAll('[role="tab"][data-testid^="mobile_photo_stream_"]')]
      .map(e => ({ id: e.getAttribute('data-testid'), name: norm(e.textContent), on: e.getAttribute('aria-selected') === 'true' }));
    const albums = [...document.querySelectorAll('[data-testid^="mobile_photo_stream_albums_tab_"]')].map((e, n) => {
      const texts = [...e.querySelectorAll('*')].filter(x => !x.children.length).map(x => norm(x.textContent)).filter(Boolean);
      const count = texts.find(t => /\d+\s*фото/.test(t)) || '';
      e.dataset.vkmN = n;
      return { n, img: imgSrc(e), count, title: texts.find(t => t !== count) || 'Альбом' };
    });
    const photos = [...document.querySelectorAll('a[data-testid="mobile_photo_stream_photo_item"]')]
      .map(a => ({ href: a.href, img: imgSrc(a) })).filter(p => p.img);
    const title = norm((document.querySelector('[data-testid="header_title"]') || {}).textContent) || 'Фотографии';
    const empty = norm((document.querySelector('[data-testid="placeholder_description"]') || {}).textContent);
    return { tabs, albums, photos, title, empty };
  }
  let photoData = null;
  function photosView() {
    view = 'photos';
    listKey = '';
    root.querySelector('h1').textContent = 'Фотографии';
    mainEl.innerHTML = '<div class="vkm-chips vkm-ptabs" hidden></div><div class="vkm-albums"></div><div class="vkm-pgrid"></div><div class="vkm-status">Загружаю…</div>';
    mainEl.scrollTop = 0;
    renderPhotos();
    watchBottom();
  }
  function renderPhotos() {
    if (!root || view !== 'photos') return;
    const d = readPhotos(); photoData = d;
    const key = JSON.stringify(d);
    if (key === listKey) return;
    listKey = key;
    root.querySelector('h1').textContent = d.title;
    const t = mainEl.querySelector('.vkm-ptabs');
    t.hidden = d.tabs.length < 2;
    t.innerHTML = d.tabs.map(x => `<button class="vkm-chip ${x.on ? 'on' : ''}" data-ptab="${esc(x.id)}">${esc(x.name)}</button>`).join('');
    mainEl.querySelector('.vkm-albums').innerHTML = d.albums.map(a => `
      <button class="vkm-album" data-album="${a.n}">${a.img ? `<img src="${esc(a.img)}" alt="" loading="lazy">` : ''}
        <span><small>${esc(a.count)}</small><b>${esc(a.title)}</b></span></button>`).join('');
    mainEl.querySelector('.vkm-pgrid').innerHTML = d.photos.map((p, i) =>
      `<img src="${esc(p.img)}" alt="" loading="lazy" data-pi="${i}">`).join('');
    mainEl.querySelector('.vkm-status').textContent =
      d.albums.length || d.photos.length ? '' : (d.empty || (waited() ? 'Фото не найдено' : 'Загружаю…'));
  }
  function onPhotosClick(e) {
    if (view !== 'photos' || !photoData) return;
    const tb = e.target.closest('[data-ptab]');
    if (tb) { realClick(document.querySelector(`[data-testid="${tb.dataset.ptab}"]`)); listKey = ''; setTimeout(() => onRoute(), 150); return; }
    const al = e.target.closest('[data-album]');
    if (al) {
      const o = document.querySelector(`[data-vkm-n="${al.dataset.album}"]`);
      const link = o && (o.querySelector('a[href]') || o.closest('a[href]'));
      if (link) navigate(link.href); else { realClick(o); setTimeout(() => onRoute(), 150); }
      listKey = ''; return;
    }
    const im = e.target.closest('[data-pi]');
    if (im) openViewer(photoData.photos.map(p => p.img), +im.dataset.pi, i => photoData.photos[i].href);
  }


  /* ---------- боковое меню ---------- */
  function currentId() {
    if (view === 'settings') return 'settings';
    if (view === 'profile') return 'profile';
    if (kind === 'feed') return 'news';
    if (kind === 'photos') return 'photos';
    if (kind === 'search') return 'search';
    if (kind === 'wall' && me().id && location.pathname === '/id' + me().id) return 'profile';
    const m = MENU.find(x => x.id !== 'news' && String(hrefOf(x)).startsWith('/') && location.pathname === String(hrefOf(x)).split('?')[0]);
    return m ? m.id : '';
  }
  function sideHTML() {
    const cur = currentId(); const badges = readBadges();
    const item = (id, label, href, icon, ext) =>
      `<a href="${esc(href)}" data-id="${id}" class="${cur === id ? 'vkm-active' : ''}" ${ext ? 'target="_blank"' : ''}>
        ${icon}<span class="vkm-lbl">${label}</span>${badges[id] ? `<span class="vkm-badge">${esc(badges[id])}</span>` : ''}</a>`;
    const meIcon = me().ava ? `<img class="vkm-me-ava" src="${esc(me().ava)}" alt="">` : menuIcon('profile');
    const forced = origSet().includes(location.pathname);
    return `<div class="vkm-items">${forced ? item('ours', 'Вернуть наш вид', '#vkm-ours', menuIcon('back')) : ''}${MENU.map(m => item(m.id, m.label, hrefOf(m), menuIcon(m.id), !String(hrefOf(m)).startsWith('/'))).join('')}</div>
      <div class="vkm-foot">${item('profile', esc(me().name || 'Профиль'), '#vkm-profile', meIcon)}${item('settings', 'Настройки', '#vkm-settings', menuIcon('settings'))}</div>`;
  }
  const refreshSide = () => { if (root) root.querySelector('.vkm-side').innerHTML = sideHTML(); };
  let badgeKey = '';
  function updateBadges() {
    const k = JSON.stringify(readBadges()) + me().ava + me().name;
    if (k !== badgeKey) { badgeKey = k; refreshSide(); }
  }

  function toggleSide(force) {
    const open = force !== undefined ? force : !root.classList.contains('vkm-open');
    root.classList.toggle('vkm-open', open);
  }

  // Общий обработчик ссылок внутри нашего интерфейса
  function onLinkClick(e) {
    const a = e.target.closest('a[href]'); if (!a || !root.contains(a)) return;
    const href = a.getAttribute('href');
    if (href === '#vkm-profile') { e.preventDefault(); toggleSide(false); full() ? profileView() : rebuild('profile'); return; }
    if (href === '#vkm-settings') { e.preventDefault(); toggleSide(false); full() ? settingsView() : rebuild('settings'); return; }
    if (a.dataset.act === 'pageorig') { e.preventDefault(); setOrig(location.pathname, true); onRoute(true); return; }
    if (href === '#vkm-ours') { e.preventDefault(); toggleSide(false); setOrig(location.pathname, false); onRoute(true); return; }
    if (href === '#') return;
    if (a.target === '_blank') return;
    e.preventDefault();
    toggleSide(false);
    if (a.dataset.id === 'news' && kind === 'feed') { postsView(); refreshSide(); return; }
    navigate(a.href, a.dataset.orig === '1');
  }
  const full = () => root && !root.classList.contains('vkm-float');

  // Полный интерфейс или (на «гибридных» страницах) только выезжающее меню
  function buildUI(startView) {
    if (root) root.remove();
    document.querySelectorAll('#vkm-root, #vkm-fab').forEach(x => x.remove());
    kind = pageKind();
    viewStart = Date.now();
    const isFull = kind !== 'hybrid' || !!startView;
    root = document.createElement('div');
    root.id = 'vkm-root';
    root.className = isFull
      ? `vkm-m-${S.sidebar} vkm-hl-${S.hl} vkm-side-${S.side}`
      : `vkm-float vkm-m-hidden vkm-hl-${S.hl} vkm-side-${S.side}`;
    root.innerHTML = `
      <div class="vkm-header">
        <button class="vkm-ibtn" data-act="menu">${svg('menu')}</button>
        <h1></h1>
        ${kind !== 'feed' ? `<button class="vkm-ibtn" data-act="back">${svg('back')}</button>` : ''}
        ${kind !== 'feed' && kind !== 'hybrid' ? `<button class="vkm-ibtn" data-act="orig" title="Как в ВК">${svg('ext')}</button>` : ''}
        ${kind !== 'search' ? `<a class="vkm-ibtn" href="/search?section=search_all">${svg('search')}</a>` : ''}
      </div>
      <div class="vkm-body">
        <nav class="vkm-side"></nav>
        <div class="vkm-shade"></div>
        <div class="vkm-main"></div>
      </div>`;
    document.body.appendChild(root);
    mainEl = root.querySelector('.vkm-main');
    root.querySelector('[data-act="menu"]').onclick = () => toggleSide();
    const back = root.querySelector('[data-act="back"]');
    if (back) back.onclick = () => history.back();
    const og = root.querySelector('[data-act="orig"]');
    if (og) og.onclick = () => { setOrig(location.pathname, true); toast('Страница в виде ВК. Вернуть — в меню ☰'); onRoute(true); };
    root.querySelector('.vkm-shade').onclick = () => toggleSide(false);
    root.addEventListener('click', onLinkClick);

    mainEl.addEventListener('click', onWallClick);
    mainEl.addEventListener('click', onPhotosClick);
    mainEl.addEventListener('click', onSearchClick, true);
    // действия в карточках постов
    mainEl.addEventListener('click', e => {
      const card = e.target.closest('.vkm-post'); if (!card) return;
      if (e.target.closest('.vkm-like')) { e.preventDefault(); e.stopPropagation(); doLike(card.dataset.id); }
      else if (e.target.closest('.vkm-bm')) { e.preventDefault(); e.stopPropagation(); doBookmark(card.dataset.id); }
      else if (e.target.closest('.vkm-pics img')) { e.preventDefault(); e.stopPropagation(); openPhotos(card.dataset.id, e.target); }
      else if (e.target.closest('.vkm-more')) { card.querySelector('.vkm-text').classList.add('vkm-full'); e.target.remove(); }
    }, true);

    if (!isFull) {
      view = 'hybrid';
      const f = document.createElement('button');
      f.id = 'vkm-fab'; f.innerHTML = svg('menu');
      f.onclick = () => toggleSide(true);
      document.body.appendChild(f);
    } else if (startView === 'settings') settingsView();
    else if (startView === 'profile') profileView();
    else if (kind === 'groups') listView('Сообщества');
    else if (kind === 'friends') listView('Друзья');
    else if (kind === 'photos') photosView();
    else if (kind === 'search') searchView();
    else postsView();
    refreshSide();
  }
  const rebuild = v => { applyCSS(); buildUI(v); };

  /* ---------- поиск ---------- */
  const searchInput = () => document.querySelector('[data-testid="search_input"]');
  function setOrigInput(v, submit) {
    const inp = searchInput(); if (!inp) return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, v);
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    if (submit) {
      ['keydown', 'keypress', 'keyup'].forEach(t => inp.dispatchEvent(new KeyboardEvent(t, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true })));
      if (inp.form) inp.form.requestSubmit ? inp.form.requestSubmit() : inp.form.submit();
    }
  }
  function readSearchTabs() {
    return [...document.querySelectorAll('[data-testid^="search_tab_"]')].map(e => ({
      id: e.getAttribute('data-testid'), name: norm(e.textContent), on: e.getAttribute('aria-selected') === 'true'
    })).filter(t => t.name);
  }
  function searchView() {
    view = 'search';
    listKey = '';
    root.querySelector('h1').textContent = 'Поиск';
    const q = (searchInput() || {}).value || '';
    mainEl.innerHTML = `
      <div class="vkm-sbox">${svg('search')}<input type="search" placeholder="Люди, сообщества, посты…" value="${esc(q)}">
        <button class="vkm-ibtn" data-act="sorig" title="Как в ВК">${svg('ext')}</button></div>
      <div class="vkm-chips vkm-stabs"></div>
      <div class="vkm-items2"></div>
      <div class="vkm-list"></div>
      <div class="vkm-status"></div>`;
    const inp = mainEl.querySelector('.vkm-sbox input');
    let tm;
    inp.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { setOrigInput(inp.value); listKey = ''; }, 400); };
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); setOrigInput(inp.value, true); inp.blur(); listKey = ''; } };
    mainEl.querySelector('[data-act="sorig"]').onclick = () => { setOrig(location.pathname, true); onRoute(true); };
    mainEl.scrollTop = 0;
    renderSearch();
    watchBottom();
  }
  function renderSearch() {
    if (!root || view !== 'search') return;
    const tabs = readSearchTabs();
    const sec = new URLSearchParams(location.search).get('section') || 'search_all';
    const groups = readGroups();
    const people = sec === 'communities' || sec === 'channels' ? [] : readPeople();
    const key = JSON.stringify([tabs, groups.map(g => g.href + g.btn), people.map(p => p.href)]);
    if (key !== listKey) {
      listKey = key;
      mainEl.querySelector('.vkm-stabs').innerHTML = tabs.map(t =>
        `<button class="vkm-chip ${t.on ? 'on' : ''}" data-stab="${esc(t.id)}">${esc(t.name)}</button>`).join('');
      const row = i => `<a class="vkm-li" href="${esc(i.href)}">${i.ava ? `<img src="${esc(i.ava)}" alt="" loading="lazy">` : `<div class="vkm-ava">${esc(i.name[0] || '?')}</div>`}
        <div><b>${esc(i.name)}</b>${i.sub ? `<small>${esc(i.sub)}</small>` : ''}</div>
        ${i.btn ? `<button class="vkm-sub-btn" data-g="${i.n}">${esc(i.btn)}</button>` : ''}</a>`;
      mainEl.querySelector('.vkm-items2').innerHTML =
        (people.length ? `<h3 class="vkm-sh">Люди</h3>${people.slice(0, sec === 'people' ? 999 : 5).map(row).join('')}` : '') +
        (groups.length ? `<h3 class="vkm-sh">Сообщества</h3>${groups.map(row).join('')}` : '');
    }
    renderFeed();  // посты (раздел «Посты» и «Все»)
    mainEl.querySelector('.vkm-status').textContent = groups.length || people.length || order.length ? '' : 'Ничего не найдено или ещё загружается…';
    // если запрос сменили на самом сайте — подтягиваем в наше поле
    const our = mainEl.querySelector('.vkm-sbox input'), orig = searchInput();
    if (orig && our && document.activeElement !== our && our.value !== orig.value) our.value = orig.value;
  }
  function onSearchClick(e) {
    const st = e.target.closest('[data-stab]');
    if (st) { e.preventDefault(); const o = document.querySelector(`[data-testid="${st.dataset.stab}"]`); if (o) { o.click(); setTimeout(() => onRoute(), 80); } return; }
    const g = e.target.closest('[data-g]');
    if (g) {
      e.preventDefault(); e.stopPropagation();
      const o = document.querySelector(`[data-vkm-g="${g.dataset.g}"]`);
      if (o) { o.click(); g.textContent = '…'; listKey = ''; }
    }
  }

  /* =====================================================================
   *  8b. НАША ПОЛОСА ПРОИГРЫВАТЕЛЯ
   *  Читает мини-плеер ВК (он скрыт) и передаёт ему нажатия.
   *  Если плеер ВК не распознан — оригинал остаётся на месте.
   * ===================================================================== */
  function readPlayer() {
    const c = document.querySelector('.AudioPlayerBottomContainer') ||
              [...document.querySelectorAll('[class*="AudioPlayerBottom"]')].find(x => x.id !== 'vkm-player');
    if (!c) return null;
    const leaves = [...c.querySelectorAll('*')].filter(x => !x.children.length && norm(x.textContent));
    const texts = leaves.map(x => norm(x.textContent)).filter(t => !/^-?\d+:\d{2}$/.test(t));
    if (!texts.length) return null;
    const btns = [...c.querySelectorAll('button, [role="button"]')];
    const lab = b => ((b.getAttribute('aria-label') || '') + ' ' + (b.title || '') + ' ' + (b.getAttribute('data-testid') || '')).toLowerCase();
    const find = re => btns.find(b => re.test(lab(b)));
    let play = find(/пауз|воспроизв|играть|продолж|play|pause/);
    let next = find(/следующ|next/);
    let add = find(/добав|add/);
    // запасной вариант: по порядку кнопок (пауза — первая, следующий — последняя)
    if (!play && btns.length) play = btns[0];
    if (!next && btns.length > 1) next = btns[btns.length - 1];
    if (!add && btns.length > 2) add = btns.find(b => b !== play && b !== next) || null;
    const img = c.querySelector('img');
    const sl = c.querySelector('[role="slider"], input[type="range"], progress');
    let p = null;
    if (sl) {
      const v = +(sl.getAttribute('aria-valuenow') || sl.value || 0), m = +(sl.getAttribute('aria-valuemax') || sl.max || 0);
      if (m) p = Math.min(1, v / m);
    }
    return {
      c, titleEl: leaves[0], title: texts[0], artist: texts[1] || '', cover: img ? (img.currentSrc || img.src) : '',
      play, next, add, playing: play ? !/воспроизв|играть|продолж|\bplay\b/.test(lab(play)) || /пауз|pause/.test(lab(play)) : false, p
    };
  }

  let plEl = null, plKey = '', plData = null;
  function buildPlayer() {
    plEl = document.createElement('div');
    plEl.id = 'vkm-player';
    plEl.innerHTML = `<div class="vkm-pl-bar"></div><div class="vkm-pl-cover"></div>
      <div class="vkm-pl-meta"><b></b><small></small></div>
      <button class="vkm-pl-play"></button><button data-a="add">${svg('plus')}</button><button data-a="next">${svg('next')}</button>`;
    plEl.addEventListener('click', e => {
      if (!plData) return;
      if (e.target.closest('.vkm-pl-play')) plData.play && plData.play.click();
      else if (e.target.closest('[data-a="next"]')) plData.next && plData.next.click();
      else if (e.target.closest('[data-a="add"]')) { if (plData.add) { plData.add.click(); toast('Добавлено в мою музыку'); } }
      else if (e.target.closest('.vkm-pl-meta, .vkm-pl-cover')) {
        // открыть полный плеер ВК: показываем его поверх нашего интерфейса
        document.documentElement.classList.remove('vkm-has-player');
        (plData.titleEl || plData.c).click();
        setTimeout(() => { plKey = ''; }, 1500);
      }
      setTimeout(updatePlayer, 300);
    });
    document.body.appendChild(plEl);
  }
  function updatePlayer() {
    if (!S.ui || !document.body) return;
    const d = readPlayer();
    plData = d;
    document.documentElement.classList.toggle('vkm-has-player', !!d);
    if (!d) return;
    if (!plEl || !plEl.isConnected) { buildPlayer(); plKey = ''; }
    if (d.p !== null) plEl.style.setProperty('--p', d.p);
    const key = [d.title, d.artist, d.cover, d.playing, !!d.add, !!d.next].join('|');
    if (key === plKey) return;
    plKey = key;
    plEl.querySelector('.vkm-pl-cover').innerHTML = d.cover ? `<img class="vkm-pl-cover" src="${esc(d.cover)}" alt="">` : svg('note');
    plEl.querySelector('.vkm-pl-meta b').textContent = d.title;
    plEl.querySelector('.vkm-pl-meta small').textContent = d.artist;
    plEl.querySelector('.vkm-pl-play').innerHTML = d.playing ? svg('pause') : svg('tri', true);
    plEl.querySelector('[data-a="add"]').disabled = !d.add;
    plEl.querySelector('[data-a="next"]').disabled = !d.next;
  }

  /* =====================================================================
   *  9. КНОПКА ⚙ ДЛЯ КЛАССИЧЕСКОГО ВИДА
   * ===================================================================== */
  function buildClassicPanel() {
    const btn = document.createElement('div');
    btn.textContent = '⚙';
    btn.style.cssText = 'position:fixed;right:14px;bottom:80px;z-index:100000;width:44px;height:44px;border-radius:22px;background:#2a5885;color:#fff;font-size:22px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px #0006;';
    const panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;right:14px;bottom:132px;z-index:100000;background:#222;color:#eee;border-radius:12px;padding:10px 14px;display:none;font:15px sans-serif;max-height:70vh;overflow:auto;';
    const items = Object.assign({ ui: '★ Новый интерфейс' }, TOGGLES);
    Object.keys(items).forEach(k => {
      const row = document.createElement('label');
      row.style.cssText = 'display:flex;gap:10px;align-items:center;padding:7px 0;';
      const cb = document.createElement('input');
      cb.type = 'checkbox'; cb.checked = !!S[k];
      cb.onchange = () => { S[k] = cb.checked; save(); if (k === 'ui') location.reload(); applyCSS(); cleanClassic(); };
      row.append(cb, items[k]);
      panel.appendChild(row);
    });
    btn.onclick = () => { panel.style.display = panel.style.display === 'none' ? 'block' : 'none'; };
    document.body.append(panel, btn);
  }

  /* =====================================================================
   *  10. ЗАПУСК И СЛЕЖЕНИЕ ЗА СТРАНИЦЕЙ
   * ===================================================================== */
  let lastPath = '';
  function onRoute(force) {
    // музыка — в стоковом виде ВК (без перекраски)
    document.documentElement.classList.toggle('vkm-stock', /^\/(audio|music)/.test(location.pathname));
    const p = location.pathname + location.search;
    if (p === lastPath && !force) return;
    lastPath = p;
    if (S.ui) {
      posts.clear(); order.length = 0;
      buildUI();
    }
  }

  let pending = false;
  function tick() {
    cleanClassic();
    if (!S.ui) return;
    detectMe();
    onRoute();
    // страница догрузилась и оказалась другого типа (например, стена) — перестраиваем
    if (view !== 'settings' && view !== 'profile' && pageKind() !== kind) { buildUI(); return; }
    if (view === 'posts') { collectPosts(); if (kind === 'wall') renderWallHead(); }
    if (view === 'list') renderList();
    if (view === 'photos') renderPhotos();
    if (view === 'search') { collectPosts(); renderSearch(); }
    updateBadges();
    updatePlayer();
  }
  function start() {
    if (S.ui) onRoute(); else buildClassicPanel();
    tick();
    new MutationObserver(muts => {
      if (muts.every(m => m.target.closest && m.target.closest('#vkm-root, #vkm-fab, .vkm-toast, .vkm-lb'))) return;
      mutCount++;
      if (pending) return;
      pending = true;
      setTimeout(() => { pending = false; tick(); }, 350);
    }).observe(document.body, { childList: true, subtree: true });
    // ВК — одностраничное приложение: ловим смену адреса (в т.ч. кнопку «Назад»)
    window.addEventListener('popstate', () => setTimeout(() => S.ui && onRoute(), 50));
    let n = 0;
    setInterval(() => {
      if (!S.ui) return;
      onRoute(); updatePlayer();
      // пока страница «молчит», раз в 2 с обновляем экран (например, чтобы показать «пусто»)
      if (++n % 4 === 0 && Date.now() - viewStart < 12000) tick();
    }, 500);
  }
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start);
})();
