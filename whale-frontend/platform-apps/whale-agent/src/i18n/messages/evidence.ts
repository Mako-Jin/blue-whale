// 检索范围开关与证据面板：范围名、证据类型、分数提示。

import { defineMessages } from '@bluewhale/whale-common-i18n';

/** 范围与证据文案 */
export const evidenceMessages = defineMessages(
  {
    'scope.code': '代码',
    'scope.doc': '文档',
    'scope.sql': '数据库',
    'scope.config': '配置',
    'scope.git': 'Git',
    'scope.runtime': '运行时',
    'scope.file': '业务文件',
    'scope.archive': '档案',
    'scope.doc_page': 'Wiki 文档',
    'evidence.title': '证据来源',
    'evidence.empty': '本轮回答暂无引用',
    'evidence.score': 'BM25 检索分数',
    'evidence.jump': '查看证据 {id}',
    'evidence.kind.fact': '事实 · {type}',
    'evidence.kind.structured': '结构化事实',
    'evidence.kind.archive': '档案',
    'evidence.kind.file': '业务文件',
    'evidence.kind.chunk': '知识块',
  },
  {
    'scope.code': 'Code',
    'scope.doc': 'Docs',
    'scope.sql': 'Database',
    'scope.config': 'Config',
    'scope.git': 'Git',
    'scope.runtime': 'Runtime',
    'scope.file': 'Business Files',
    'scope.archive': 'Archives',
    'scope.doc_page': 'Wiki Pages',
    'evidence.title': 'Evidence',
    'evidence.empty': 'No citations for this answer',
    'evidence.score': 'BM25 relevance score',
    'evidence.jump': 'View evidence {id}',
    'evidence.kind.fact': 'Fact · {type}',
    'evidence.kind.structured': 'Structured fact',
    'evidence.kind.archive': 'Archive',
    'evidence.kind.file': 'Business file',
    'evidence.kind.chunk': 'Knowledge chunk',
  },
);
