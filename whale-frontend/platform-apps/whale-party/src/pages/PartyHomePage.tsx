// 党政工会工作台（M-P0）：门禁状态 + 里程碑进度 + 领域边界。
//
// 这一页不展示任何业务数据——M-P0 只有底座，工作台的职责是把「服务已经起来了、
// 门禁是开还是关、后面还有哪几块没做、数据边界在哪」一次说清。
// 里程碑状态按 M-Px 编号前缀判断，不比对后端返回的中文名称：
// 后端文案会随界面语言变化，前端只认编号，避免英文界面下全部显示「待启动」。

import { Alert, Card, List, Space, Tag, Typography, message } from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { getMeta, type PartyMeta } from '../api/party';
import { useI18n } from '../i18n';

/** 已落地里程碑数量：M-P0 ~ M-P4 */
const DELIVERED_MILESTONE_COUNT = 5;

/**
 * 判断里程碑是否已落地。
 *
 * @param item 后端返回的里程碑名称（形如 `M-P1 党建台账`）
 * @returns 已落地返回 true
 */
function isDelivered(item: string): boolean {
  const matched = /^M-P(\d+)\b/.exec(item);
  return matched !== null && Number(matched[1]) < DELIVERED_MILESTONE_COUNT;
}

/** 党政工会工作台页 */
export default function PartyHomePage() {
  const { t } = useI18n();
  const [meta, setMeta] = useState<PartyMeta | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setMeta(await getMeta());
      setError(null);
    } catch (err) {
      // 403 与网络错误分开提示：前者是权限没配，后者是服务没起，处置方式完全不同
      const text = err instanceof Error ? err.message : t('home.gateLoadFailed');
      setError(text);
      message.error(text);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      {error ? (
        <Alert
          type="error"
          showIcon
          message={t('home.gateUnreadable')}
          description={t('home.gateHint', { error })}
        />
      ) : null}

      {meta ? (
        <Alert
          type={meta.demandGatePassed ? 'success' : 'warning'}
          showIcon
          message={meta.demandGatePassed ? t('home.gatePassed') : t('home.gateNotPassed')}
          description={meta.message}
        />
      ) : null}

      <Card title={t('home.progress')} size="small">
        <List
          dataSource={meta?.milestones ?? []}
          locale={{ emptyText: t('common.loading') }}
          renderItem={(item) => (
            <List.Item>
              <Space>
                <Tag color={isDelivered(item) ? 'green' : 'default'}>
                  {isDelivered(item) ? t('home.delivered') : t('home.notStarted')}
                </Tag>
                <span>{item}</span>
              </Space>
            </List.Item>
          )}
        />
      </Card>

      <Card title={t('home.boundaries')} size="small">
        <List
          dataSource={meta?.boundaries ?? []}
          locale={{ emptyText: t('common.loading') }}
          renderItem={(item) => (
            <List.Item>
              <Typography.Text>{item}</Typography.Text>
            </List.Item>
          )}
        />
      </Card>
    </Space>
  );
}
