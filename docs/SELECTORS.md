# Селекторы m.vk.ru (сняты в декабре 2026)

Опираемся на `data-testid`. Классы с хэшем (`FeedItems__feedItems--qUVid`) меняются при каждой сборке ВК.

## Посты
| Что | Селектор |
|---|---|
| пост | `[data-testid="post"]` (`data-post-id="-123_456"`, верхний уровень: `data-post-nesting-lvl="0"`) |
| шапка / автор / аватар | `post-header`, `post-header-title`, `post-header-avatar` |
| дата | `post_date_block_preview` |
| текст | `post_text` (раскрытие — `showmoretext`) |
| фото | `primary-attachment-photo`, `grid-item`; ссылка — `primary-attachment-interactive-wrapper` |
| клип | `[data-testid^="clip-attachment"]` |
| лайк | `post_footer_action_like` (`data-user-likes="true|false"`) |
| комментарии / репост | `post_footer_action_comment`, `post_footer_action_share` |
| меню поста | `post_context_menu_toggle` |
| пустая стена | `empty_wall` |

## Лента
`feed-clips-block` (клипы), `stories-block` (истории), `recommendationblockheader-*`.

## Профиль и сообщество
| Что | Селектор |
|---|---|
| шапка профиля | `profile_info`, имя — `profile_info_name`, аватар — `profile-avatar` |
| шапка сообщества | `group-header`, `group-page-header`, `group-name`, `communityheader_avatar`, `communityheader_cover(_image)` |
| описание / подписчики | `community-description-text`, `community-subscribed-count` |
| вкладки | `[data-testid^="group_tab_"]` (`role="tab"`, `aria-selected`): main, wall, photos, videos, short_videos, narratives, audios |
| новая запись | `posting_create_post_button` |

## Списки
| Что | Селектор |
|---|---|
| сообщество в списке | `a[data-testid="group_item_list"]`; имя/описание/аватар — `group_item_list_name`, `_description`, `_avatar`; кнопка — `group_item_button` |
| карточка рекомендации | `a[data-testid="group_item"]` |
| разделы сообществ | `a[data-testid="open-section-btn"]` |
| друзья: пусто | `friends_list_empty`; баннер рекомендаций — `friends_recommendations_banner` |

## Фото
`[role="tab"][data-testid^="mobile_photo_stream_"]` (вкладки), `[data-testid^="mobile_photo_stream_albums_tab_"]` (карточки альбомов — **не ссылки**, нужен `realClick`),
`a[data-testid="mobile_photo_stream_photo_item"]`, `header_title`, `placeholder_description`.

## Поиск
`search_input`, `[data-testid^="search_tab_"]` (ссылки `?section=search_all|people|communities|audio|video|clips|channels|statuses|games|services|market`).

## Мессенджер
Окно «В приложении — ещё лучше»: `.ConvoList__openInApp`, кнопка `vkme_convo_list_stay_in_browser`. Тексты ВК с `&nbsp;`.

## Общее
Нижняя панель — `mobile_tabbar` (скрыта, но её ссылки используем для переходов), счётчик — `tabbar_counter`.
Мини-плеер — `.AudioPlayerBottomContainer` (разметку во время игры ещё не видели).
