// 工作台 - 基座首页（路由 / 的 index 页面）

import { Card, Descriptions, Typography } from 'antd';
import { StylePackScope } from '@bluewhale/whale-common-theme';
import { getCurrentUser } from '../api/auth';
import { useI18n } from '../i18n';

export default function Dashboard() {
  const { t } = useI18n();
  const user = getCurrentUser();

  // 工作台是只读概览屏：页面级启用 console 表面语言，其余页面（表单 / 子应用容器）保持 ink
  return (
    <StylePackScope>
      <div className="console-surface" style={{ minHeight: '100%' }}>
        <Card>
          <Typography.Title level={3} style={{ marginTop: 0 }}>
            {t('dashboard.title')}
          </Typography.Title>
          <Typography.Paragraph>
            {t('dashboard.welcome', { name: user?.nickname ?? t('common.user') })}
          </Typography.Paragraph>
          <Typography.Paragraph type="secondary">{t('dashboard.hint')}</Typography.Paragraph>
          <Descriptions size="small" column={2} bordered>
            <Descriptions.Item label={t('dashboard.col.user')}>
              {user?.username ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('dashboard.col.roles')}>
              {(user?.roles ?? []).join(t('common.listSep')) || '-'}
            </Descriptions.Item>
          </Descriptions>
        </Card>
      </div>
    </StylePackScope>
  );
}
