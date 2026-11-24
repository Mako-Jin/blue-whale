// 通知偏好页文案：渠道、级别阈值、静默时段与保存/恢复提示。
//
// 渠道与阈值的 label 不做成模块级常量——模块级常量会把文案冻在首次渲染的语言上，
// 切语言时 antd 拿到的是同一份对象引用，界面不变。所以这里只放键，label 在组件里取。

import { defineMessages } from '@bluewhale/whale-common-i18n';

/** 通知偏好文案 */
export const prefsMessages = defineMessages(
  {
    'prefs.title': '通知偏好',
    'prefs.channel.inapp': '站内信',
    'prefs.channel.email': '邮件',
    'prefs.channel.sms': '短信',
    'prefs.channel.im': 'IM',
    'prefs.level.none': '不设阈值',
    'prefs.level.info': 'INFO 及以上',
    'prefs.level.warn': 'WARN 及以上',
    'prefs.level.error': 'ERROR 及以上',
    'prefs.level.critical': '仅 CRITICAL',
    'prefs.section.twinAlert': '孪生告警',
    'prefs.section.twinAlert.desc':
      '数字孪生场景的告警外发（门槛/场景静默/冷却仍按平台配置生效；此处只收紧你个人的接收渠道与免打扰时段）。',
    'prefs.level.label': '最低级别阈值：',
    'prefs.quiet.label': '静默时段：',
    'prefs.quiet.to': '至',
    'prefs.quiet.hint': '可跨零点；站内信不受静默与阈值限制',
    'prefs.save': '保存',
    'prefs.reset': '恢复默认',
    'prefs.reset.confirm': '删除偏好并恢复平台默认？',
    'prefs.msg.saved': '已保存',
    'prefs.msg.saveFailed': '保存失败',
    'prefs.msg.resetDone': '已恢复平台默认（全部渠道放行、不静默）',
    'prefs.msg.resetFailed': '删除失败',
    'prefs.msg.loadFailed': '偏好加载失败',
    'prefs.msg.quietInvalid': '静默时段必须是 HH:mm（如 22:00），留空表示不静默',
    'prefs.msg.channelRequired': '至少保留一个渠道，或直接删除偏好恢复平台默认',
  },
  {
    'prefs.title': 'Notification Preferences',
    'prefs.channel.inapp': 'In-app',
    'prefs.channel.email': 'Email',
    'prefs.channel.sms': 'SMS',
    'prefs.channel.im': 'IM',
    'prefs.level.none': 'No threshold',
    'prefs.level.info': 'INFO and above',
    'prefs.level.warn': 'WARN and above',
    'prefs.level.error': 'ERROR and above',
    'prefs.level.critical': 'CRITICAL only',
    'prefs.section.twinAlert': 'Twin alerts',
    'prefs.section.twinAlert.desc':
      'Outbound alerts from digital-twin scenarios (thresholds, scenario muting and cooldown still follow the platform config; this only narrows your own channels and quiet hours).',
    'prefs.level.label': 'Minimum level:',
    'prefs.quiet.label': 'Quiet hours:',
    'prefs.quiet.to': 'to',
    'prefs.quiet.hint': 'May cross midnight; in-app messages ignore quiet hours and thresholds',
    'prefs.save': 'Save',
    'prefs.reset': 'Reset to default',
    'prefs.reset.confirm': 'Delete this preference and restore platform default?',
    'prefs.msg.saved': 'Saved',
    'prefs.msg.saveFailed': 'Save failed',
    'prefs.msg.resetDone': 'Restored platform default (all channels allowed, no quiet hours)',
    'prefs.msg.resetFailed': 'Delete failed',
    'prefs.msg.loadFailed': 'Failed to load preferences',
    'prefs.msg.quietInvalid': 'Quiet hours must be HH:mm (e.g. 22:00); leave empty for none',
    'prefs.msg.channelRequired':
      'Keep at least one channel, or delete the preference to restore the platform default',
  },
);
