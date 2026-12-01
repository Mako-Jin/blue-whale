// 发现页：精华榜、标签云与跨版块筛选。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const discoveryMessages = defineMessages(
  {
    'discovery.title': '发现',
    'discovery.desc': '精华榜与标签页跨版块聚合，只包含当前账号有权限查看的版块。',
    'discovery.modeEssence': '精华榜',
    'discovery.modeTag': '标签页',
    'discovery.allBoards': '全部版块',
    'discovery.authorId': '作者 ID',
    'discovery.from': '起始日期',
    'discovery.to': '截止日期',
    'discovery.invalidDate': '起始日期不能晚于截止日期',
    'discovery.hotTags': '热门标签',
    'discovery.noTags': '还没有标签，等第一帖带上标签后再来看',
    'discovery.pickTag': '选择一个标签，查看该标签下的帖子',
    'discovery.noEssence': '还没有被题金榜的帖子',
    'discovery.noTagged': '该标签下还没有帖子',
  },
  {
    'discovery.title': 'Discover',
    'discovery.desc':
      'Featured threads and tag pages aggregate across boards you are allowed to view.',
    'discovery.modeEssence': 'Featured',
    'discovery.modeTag': 'Tags',
    'discovery.allBoards': 'All boards',
    'discovery.authorId': 'Author ID',
    'discovery.from': 'From date',
    'discovery.to': 'To date',
    'discovery.invalidDate': 'The start date cannot be later than the end date',
    'discovery.hotTags': 'Popular tags',
    'discovery.noTags': 'No tags yet. Check back after the first tagged thread.',
    'discovery.pickTag': 'Choose a tag to see its threads',
    'discovery.noEssence': 'No featured threads yet',
    'discovery.noTagged': 'No threads under this tag yet',
  },
);
