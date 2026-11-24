// 搜索页与收藏页：筛选、结果计数与空态。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const searchMessages = defineMessages(
  {
    'search.placeholder': '搜索页面标题或正文，例如「发布流程」',
    'search.allSpaces': '全部空间',
    'search.allTags': '全部标签',
    'search.hint':
      '仅检索已发布页面：公开空间对所有人生效，成员空间仅对空间成员生效；受限页面仅对 ACL 授权用户可见，标签筛选需先选择空间。',
    'search.resultCount': '共 {count} 条结果',
    'search.empty': '没有匹配的页面，换个关键字试试',
    'search.noSnippet': '暂无摘要',
    'search.metaLine': 'r{revision} · 更新于 {time} · /{slug}',
    'search.idle': '输入关键字开始搜索',
  },
  {
    'search.placeholder': 'Search page titles or content, e.g. "release process"',
    'search.allSpaces': 'All spaces',
    'search.allTags': 'All tags',
    'search.hint':
      'Only published pages are searched: public spaces are visible to everyone, member spaces only to their members; restricted pages are visible only to ACL-granted users, and tag filtering requires a space first.',
    'search.resultCount': '{count} results',
    'search.empty': 'No matching pages. Try another keyword.',
    'search.noSnippet': 'No summary',
    'search.metaLine': 'r{revision} · updated {time} · /{slug}',
    'search.idle': 'Type a keyword to start searching',
  },
);

export const favoriteMessages = defineMessages(
  {
    'favorite.title': '我的收藏',
    'favorite.count': '共 {count} 个页面',
    'favorite.empty': '还没有收藏页面，在编辑器右上角点击星标即可收藏',
    'favorite.unstar': '取消收藏',
    'favorite.unstarred': '已取消收藏',
    'favorite.metaLine': '收藏于 {starredAt} · 页面更新于 {updatedAt} · /{slug}',
  },
  {
    'favorite.title': 'My favorites',
    'favorite.count': '{count} pages',
    'favorite.empty': 'No favorites yet. Click the star at the top right of the editor to add one.',
    'favorite.unstar': 'Unfavorite',
    'favorite.unstarred': 'Removed from favorites',
    'favorite.metaLine': 'Favorited {starredAt} · updated {updatedAt} · /{slug}',
  },
);
