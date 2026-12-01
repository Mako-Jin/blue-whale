// 设计器弹层：BPMN 导入、分组管理、选路模拟、校验提示与版本抽屉。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const panelsMessages = defineMessages(
  {
    'panels.bpmnTitle': '导入 BPMN',
    'panels.importShort': '导入',
    'panels.groupTitle': '分组 / 泳道',
    'panels.groupHint': '容器矩形按成员节点包围盒自动派生；在右侧属性面板为节点选择所属分组。',
    'panels.deleteGroupTip': '删除后成员将变为未分组',
    'panels.simulateTitle': '选路模拟',
    'panels.simulateHint':
      '按当前画布定义与流程变量真实求值选路（不创建实例）。变量键可直接写在条件里，如 amount > 100。',
    'panels.startSimulate': '开始模拟',
    'panels.invalidStructure': '定义结构非法（{count} 个错误）',
    'panels.routeFailed': '选路失败：{code}',
    'panels.noBranch': '流程变量不足以选出分支',
    'panels.reachedEnd': '已抵达结束事件（mode={mode}）',
    'panels.stoppedAt': '停在节点 {key}',
    'panels.pathLength': '模拟路径 {count} 步',
    'panels.incomingEdge': '入边 {key}',
    'panels.locate': '定位',
    'panels.validationFailed': '校验未通过（{count} 个错误）',
    'panels.warningCount': '警告（{count} 条）',
    'panels.versionTitle': '版本管理',
    'panels.versionHint': '发布后新实例按该版本发起；迁移把运行中实例切换到目标版本的结构。',
    'panels.publish': '发布',
    'panels.migrate': '迁移',
    'panels.idPlaceholder': '实例 ID（可选，逗号/换行分隔；留空=全部运行中实例）',
    'panels.idHint': '实例 ID 按字符串提交，避免雪花 ID 精度丢失。',
    'panels.migrateTitle': '迁移运行中实例',
    'panels.startMigrate': '开始迁移',
  },
  {
    'panels.bpmnTitle': 'Import BPMN',
    'panels.importShort': 'Import',
    'panels.groupTitle': 'Groups / lanes',
    'panels.groupHint':
      'Group bounds are derived from member nodes; assign groups in the properties panel.',
    'panels.deleteGroupTip': 'Members become ungrouped after deletion',
    'panels.simulateTitle': 'Route simulation',
    'panels.simulateHint':
      'Evaluate the route from the current canvas and variables (no instance is created). Variable keys can be used in conditions, e.g. amount > 100.',
    'panels.startSimulate': 'Start simulation',
    'panels.invalidStructure': 'Invalid definition structure ({count} errors)',
    'panels.routeFailed': 'Routing failed: {code}',
    'panels.noBranch': 'Variables are not sufficient to select a branch',
    'panels.reachedEnd': 'Reached the end event (mode={mode})',
    'panels.stoppedAt': 'Stopped at node {key}',
    'panels.pathLength': 'Simulation path: {count} steps',
    'panels.incomingEdge': 'Incoming {key}',
    'panels.locate': 'Locate',
    'panels.validationFailed': 'Validation failed ({count} errors)',
    'panels.warningCount': 'Warnings ({count})',
    'panels.versionTitle': 'Versions',
    'panels.versionHint':
      'New instances use the published version; migration moves running instances to the target version.',
    'panels.publish': 'Publish',
    'panels.migrate': 'Migrate',
    'panels.idPlaceholder':
      'Instance IDs (optional, comma/newline separated; blank = all running instances)',
    'panels.idHint':
      'Instance IDs are submitted as strings to avoid losing snowflake ID precision.',
    'panels.migrateTitle': 'Migrate running instances',
    'panels.startMigrate': 'Start migration',
  },
);
