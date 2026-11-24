// 证据中心页：证据链查询与验签结果。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const evidenceMessages = defineMessages(
  {
    'evidence.title': '证据中心',
    'evidence.query': '查询证据链',
    'evidence.alert':
      '证据链按签署顺序链式哈希；验签会校验签章件哈希、链连续性与 CMS 签名结构。',
    'evidence.verifyMessage':
      '验签结果：哈希一致 {hash} / 链连续 {chain} / 签名有效 {signature}',
  },
  {
    'evidence.title': 'Evidence center',
    'evidence.query': 'Load evidence chain',
    'evidence.alert':
      'The evidence chain is hash-linked in signing order; verification checks the signed document hash, chain continuity and CMS signature structure.',
    'evidence.verifyMessage':
      'Verification result: hash match {hash} / chain continuous {chain} / signature valid {signature}',
  },
);
