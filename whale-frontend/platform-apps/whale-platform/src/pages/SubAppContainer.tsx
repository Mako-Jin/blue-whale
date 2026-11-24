// 子应用挂载容器 - 监听 qiankun 加载失败事件，渲染 antd Result 兜底 UI

import { useEffect, useState } from 'react';
import { Button, Result } from 'antd';
import { useLocation } from 'react-router-dom';
import { apps } from '../qiankun/apps';
import { onSubAppError, startQiankun } from '../qiankun';
import { useI18n } from '../i18n';

export default function SubAppContainer() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const segment = pathname.split('/')[1];
  const app = apps.find((item) => item.activeRule === `/${segment}`);
  const [failedApp, setFailedApp] = useState<string | null>(null);

  useEffect(() => {
    // 容器已在 DOM 中（useEffect 在提交后执行），此时启动 qiankun 才能正确激活；
    // 幂等，重复调用无副作用（深链接刷新时由这里补上 start）
    startQiankun();
    setFailedApp(null);
    if (!app) return undefined;
    return onSubAppError((name) => {
      if (name === app.name) setFailedApp(name);
    });
  }, [app]);

  if (app && failedApp === app.name) {
    return (
      <Result
        status="error"
        title={t('subapp.failed.title')}
        subTitle={t('subapp.failed.desc', { name: app.name, entry: app.entry })}
        extra={
          <Button type="primary" onClick={() => window.location.reload()}>
            {t('common.reload')}
          </Button>
        }
      />
    );
  }

  return (
    <div id="subapp-container" style={{ width: '100%', height: '100%', position: 'relative' }}>
      {/* qiankun 子应用会挂载到这个容器 */}
    </div>
  );
}
