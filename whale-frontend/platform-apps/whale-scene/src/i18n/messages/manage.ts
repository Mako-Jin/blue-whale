// 场景列表页：三种模式标题/说明、发布下线确认、表格列与搜索。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const manageMessages = defineMessages(
  {
    'manage.title.manage': '场景管理',
    'manage.title.bindings': '入口绑定',
    'manage.title.visibility': '可见性',
    'manage.desc.manage':
      '维护城池场景、节点树与发布状态；发布前服务端会校验节点数、层级、环与入口合法性。',
    'manage.desc.bindings':
      '选择场景后维护入口节点的跳转地址与所需权限码；入口仅保存跳转信息，不直连业务库。',
    'manage.desc.visibility':
      '选择场景后维护角色 / 用户 / 全体可见性规则；拒绝（DENY）优先，节点被拒绝时整棵子树隐藏。',
    'manage.publish.title': '发布场景「{name}」？',
    'manage.publish.content': '发布将校验节点树与入口并生成布局快照，发布后导航才可见。',
    'manage.offline.title': '下线场景「{name}」？',
    'manage.offline.content': '下线后该场景不再出现在城池导航，可稍后重新发布。',
    'manage.col.sceneKey': '场景标识',
    'manage.col.layoutVersion': '布局版本',
    'manage.col.publishedAt': '最近发布',
    'manage.col.updateTime': '更新时间',
    'manage.action.entry': '管理入口',
    'manage.action.visibility': '管理可见性',
    'manage.search': '搜索场景标识 / 名称',
    'manage.statusAll': '全部状态',
    'manage.new': '新建场景',
    'manage.create.title': '新建场景',
  },
  {
    'manage.title.manage': 'Scene Management',
    'manage.title.bindings': 'Entry Bindings',
    'manage.title.visibility': 'Visibility',
    'manage.desc.manage':
      'Maintain city scenes, the node tree and publish status; the server validates node count, depth, cycles and entry validity before publishing.',
    'manage.desc.bindings':
      'Select a scene to maintain the jump targets and required permission codes of entry nodes; entries only store navigation info and never connect directly to a business database.',
    'manage.desc.visibility':
      'Select a scene to maintain role / user / all visibility rules; DENY takes precedence, and a denied node hides its whole subtree.',
    'manage.publish.title': 'Publish scene "{name}"?',
    'manage.publish.content':
      'Publishing validates the node tree and entries and generates a layout snapshot; the scene becomes visible in navigation only after publishing.',
    'manage.offline.title': 'Take scene "{name}" offline?',
    'manage.offline.content':
      'After going offline the scene no longer appears in city navigation; you can republish it later.',
    'manage.col.sceneKey': 'Scene key',
    'manage.col.layoutVersion': 'Layout version',
    'manage.col.publishedAt': 'Last published',
    'manage.col.updateTime': 'Updated at',
    'manage.action.entry': 'Manage entries',
    'manage.action.visibility': 'Manage visibility',
    'manage.search': 'Search scene key / name',
    'manage.statusAll': 'All statuses',
    'manage.new': 'New scene',
    'manage.create.title': 'New scene',
  },
);
