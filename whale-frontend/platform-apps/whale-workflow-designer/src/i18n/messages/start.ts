// 流程发起页：定义选择、业务标题、表单降级提示与成功页。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const startMessages = defineMessages(
  {
    'start.title': '流程发起',
    'start.selectDefinition': '选择流程定义',
    'start.selectDefinitionPlaceholder': '请选择流程定义',
    'start.businessTitlePlaceholder': '请输入业务标题',
    'start.launch': '发起流程',
    'start.successSubTitle': '业务标题：{title}',
    'start.viewInstance': '查看实例',
    'start.again': '再发起一单',
    'start.noEntryNode': '未解析出入口审批节点',
    'start.noEntryHint': '该定义无审批节点或结构不可解析，仅需填写业务标题即可发起。',
    'start.entryNoForm': '入口审批节点「{name}」未绑定表单',
    'start.titleOnlyHint': '仅需填写业务标题即可发起。',
    'start.formFailedDegraded': '表单加载失败，可不填表单直接发起',
    'start.formLabel': '表单信息：{name}',
    'start.definitionLabel': '{name}（{code}）',
  },
  {
    'start.title': 'Start process',
    'start.selectDefinition': 'Select a process definition',
    'start.selectDefinitionPlaceholder': 'Select a process definition',
    'start.businessTitlePlaceholder': 'Enter a business title',
    'start.launch': 'Start process',
    'start.successSubTitle': 'Business title: {title}',
    'start.viewInstance': 'View instance',
    'start.again': 'Start another',
    'start.noEntryNode': 'No entry approval node found',
    'start.noEntryHint':
      'This definition has no approval node or cannot be parsed; only a business title is required.',
    'start.entryNoForm': 'Entry approval node "{name}" has no bound form',
    'start.titleOnlyHint': 'Only a business title is required to start.',
    'start.formFailedDegraded': 'Form failed to load; you can start without filling it in',
    'start.formLabel': 'Form: {name}',
    'start.definitionLabel': '{name} ({code})',
  },
);
