// 消息通知页：告警与 IM 两种数据源共用一张卡片的标题、状态与空态。

import { defineMessages } from '@bluewhale/whale-common-i18n';

/** 消息通知文案 */
export const noticeMessages = defineMessages(
  {
    'notice.title': '消息通知',
    'notice.status.firing': '触发中',
    'notice.status.recovered': '已恢复',
    'notice.empty.alerts': '暂无告警通知',
    'notice.empty.im': '暂无 IM 消息',
    'notice.empty.message': '暂无消息',
    'notice.alert.fallback': '告警 #{id}',
    'notice.noPermission': '当前账号暂无消息中心读取权限',
  },
  {
    'notice.title': 'Notifications',
    'notice.status.firing': 'Firing',
    'notice.status.recovered': 'Recovered',
    'notice.empty.alerts': 'No alerts',
    'notice.empty.im': 'No IM messages',
    'notice.empty.message': 'No messages',
    'notice.alert.fallback': 'Alert #{id}',
    'notice.noPermission': 'This account cannot read the notification center',
  },
);
