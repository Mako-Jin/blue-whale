// 跨模块共用的枚举词典：审批状态、请假类型与时段、公文字段、紧急度等。
//
// 这些枚举在 4 个以上页面重复出现（例如「待审批 / 已通过」出现在审批、考勤补卡、
// 用车、用章、采购、报销），各页各写一份中文表迟早译得不一样——所以收在这里，
// 页面只引用词条键，渲染期由 `labelOf` / `enumOptions` 现翻。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const dictMessages = defineMessages(
  {
    // 审批 / 单据状态
    'dict.status.PENDING': '待审批',
    'dict.status.APPROVED': '已通过',
    'dict.status.REJECTED': '已驳回',
    'dict.status.CANCELLED': '已撤销',
    'dict.status.RUNNING': '运行中',
    'dict.status.BROKEN': '异常',
    'dict.status.DRAFT': '草稿',
    'dict.status.PUBLISHED': '已发布',
    'dict.status.ARCHIVED': '已归档',
    'dict.status.TODO': '待办',
    'dict.status.DONE': '已完成',
    'dict.status.CLOSED': '已关闭',

    // 流程实例数字状态（工作流门面返回 0/1/2/3）
    'dict.instanceStatus.0': '运行中',
    'dict.instanceStatus.1': '已通过',
    'dict.instanceStatus.2': '已驳回',
    'dict.instanceStatus.3': '已撤销',

    // 请假类型
    'dict.leaveType.ANNUAL': '年假',
    'dict.leaveType.SICK': '病假',
    'dict.leaveType.PERSONAL': '事假',
    'dict.leaveType.MARRIAGE': '婚假',
    'dict.leaveType.MATERNITY': '产假',
    'dict.leaveType.PATERNITY': '陪产假',
    'dict.leaveType.BEREAVEMENT': '丧假',
    'dict.leaveType.COMPENSATORY': '调休',

    // 请假时段
    'dict.period.AM': 'AM 上午',
    'dict.period.PM': 'PM 下午',

    // 公文方向与文种
    'dict.docDirection.OUTGOING': '发文',
    'dict.docDirection.INCOMING': '收文',
    'dict.docKind.NOTICE': '通知',
    'dict.docKind.REQUEST': '请示',
    'dict.docKind.REPLY': '批复',
    'dict.docKind.LETTER': '函',
    'dict.docKind.MINUTES': '纪要',
    'dict.docKind.ANNOUNCEMENT': '公告',

    // 密级（1/2/3）
    'dict.security.1': '公开',
    'dict.security.2': '内部',
    'dict.security.3': '秘密',

    // 紧急度（1/2/3）
    'dict.urgency.1': '平件',
    'dict.urgency.2': '急件',
    'dict.urgency.3': '特急',

    // 优先级
    'dict.priority.HIGH': '高',
    'dict.priority.MEDIUM': '中',
    'dict.priority.LOW': '低',

    // 公文推送状态
    'dict.push.PENDING': '待推送',
    'dict.push.PUSHED': '已推送',
    'dict.push.FAILED': '推送失败',
    'dict.push.NONE': '未推送',
  },
  {
    'dict.status.PENDING': 'Pending approval',
    'dict.status.APPROVED': 'Approved',
    'dict.status.REJECTED': 'Rejected',
    'dict.status.CANCELLED': 'Withdrawn',
    'dict.status.RUNNING': 'In progress',
    'dict.status.BROKEN': 'Error',
    'dict.status.DRAFT': 'Draft',
    'dict.status.PUBLISHED': 'Published',
    'dict.status.ARCHIVED': 'Archived',
    'dict.status.TODO': 'To do',
    'dict.status.DONE': 'Completed',
    'dict.status.CLOSED': 'Closed',

    'dict.instanceStatus.0': 'In progress',
    'dict.instanceStatus.1': 'Approved',
    'dict.instanceStatus.2': 'Rejected',
    'dict.instanceStatus.3': 'Withdrawn',

    'dict.leaveType.ANNUAL': 'Annual leave',
    'dict.leaveType.SICK': 'Sick leave',
    'dict.leaveType.PERSONAL': 'Personal leave',
    'dict.leaveType.MARRIAGE': 'Marriage leave',
    'dict.leaveType.MATERNITY': 'Maternity leave',
    'dict.leaveType.PATERNITY': 'Paternity leave',
    'dict.leaveType.BEREAVEMENT': 'Bereavement leave',
    'dict.leaveType.COMPENSATORY': 'Compensatory leave',

    'dict.period.AM': 'AM',
    'dict.period.PM': 'PM',

    'dict.docDirection.OUTGOING': 'Outgoing',
    'dict.docDirection.INCOMING': 'Incoming',
    'dict.docKind.NOTICE': 'Notice',
    'dict.docKind.REQUEST': 'Request for instructions',
    'dict.docKind.REPLY': 'Official reply',
    'dict.docKind.LETTER': 'Letter',
    'dict.docKind.MINUTES': 'Minutes',
    'dict.docKind.ANNOUNCEMENT': 'Announcement',

    'dict.security.1': 'Public',
    'dict.security.2': 'Internal',
    'dict.security.3': 'Secret',

    'dict.urgency.1': 'Regular',
    'dict.urgency.2': 'Urgent',
    'dict.urgency.3': 'Flash',

    'dict.priority.HIGH': 'High',
    'dict.priority.MEDIUM': 'Medium',
    'dict.priority.LOW': 'Low',

    'dict.push.PENDING': 'Pending push',
    'dict.push.PUSHED': 'Pushed',
    'dict.push.FAILED': 'Push failed',
    'dict.push.NONE': 'Not pushed',
  },
);
