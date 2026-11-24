// 签署中心页：待办提示、本地盖章表单与拒签弹窗。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const signMessages = defineMessages(
  {
    'sign.title': '签署中心',
    'sign.alert':
      '仅展示当前登录人待签署（PENDING/SIGNING）的任务；三方渠道任务显示签署链接，本地渠道用章需提前授权，未授权将返回 403 并留审计。',
    'sign.localTitle': '本地签署',
    'sign.localTitleFor': '本地签署 · {code}',
    'sign.sealPlaceholder': '仅展示启用印章',
    'sign.crossPage': '骑缝章（按页均分加盖，忽略页码与坐标）',
    'sign.willingness':
      '我已阅读合同内容，确认本次签署系本人真实意愿（系统将记录意愿确认时间与证据编号）',
    'sign.refuseTitle': '拒签',
    'sign.refuseTitleFor': '拒签 · {code}',
  },
  {
    'sign.title': 'Signing center',
    'sign.alert':
      'Only tasks pending for the current user (PENDING/SIGNING) are shown; third-party tasks display a signing link. Local channel sealing requires prior authorization; unauthorized use returns 403 with an audit entry.',
    'sign.localTitle': 'Local signing',
    'sign.localTitleFor': 'Local signing - {code}',
    'sign.sealPlaceholder': 'Only enabled seals are shown',
    'sign.crossPage': 'Cross-page seal (applied evenly across pages; page and coordinates ignored)',
    'sign.willingness':
      'I have read the contract and confirm this signing reflects my own intent (the system records the confirmation time and evidence number)',
    'sign.refuseTitle': 'Refuse',
    'sign.refuseTitleFor': 'Refuse - {code}',
  },
);
