// 孪生子应用根组件：左侧模块导航 + 右侧页面（无路由库，按内部状态切换）
//
// 基座以 activeRule=/twin 挂载本子应用；页面切换只切内部状态，回写 URL 便于刷新定位。

import { useCallback, useState } from 'react';
import { Menu } from 'antd';
import ScenePage from './pages/ScenePage';
import ViewerPage from './pages/ViewerPage';
import { useI18n } from './i18n';
import type { MessageKey } from './i18n/messages';

type PageKey = 'scene' | 'viewer';

/** 导航项只存词条键：存文案会把列表冻在首屏语言 */
const PAGES: Array<{ key: PageKey; labelKey: MessageKey }> = [
  { key: 'scene', labelKey: 'shell.nav.scene' },
  { key: 'viewer', labelKey: 'shell.nav.viewer' },
];

/** 从路径推断初始页（/twin/viewer → viewer），未知值回落场景页 */
function initialPage(): PageKey {
  const segment = window.location.pathname.split('/')[2] ?? '';
  const matched = PAGES.find((page) => page.key === segment);
  return matched?.key ?? 'scene';
}

export default function App() {
  const { t } = useI18n();
  const [active, setActive] = useState<PageKey>(initialPage);
  // 查看器当前场景（场景页「查看」带入；查看器内也可下拉切换）
  const [viewerSceneId, setViewerSceneId] = useState<string | null>(null);

  const openViewer = useCallback((sceneId: string) => {
    setViewerSceneId(sceneId);
    setActive('viewer');
    window.history.replaceState(null, '', `/twin/viewer`);
  }, []);

  const switchPage = useCallback((key: PageKey) => {
    setActive(key);
    window.history.replaceState(null, '', `/twin/${key}`);
  }, []);

  return (
    <div className="twin-layout">
      <aside className="twin-sidebar">
        <div className="twin-brand">{t('shell.brand')}</div>
        <Menu
          mode="inline"
          selectedKeys={[active]}
          items={PAGES.map((page) => ({ key: page.key, label: t(page.labelKey) }))}
          onClick={(info) => switchPage(info.key as PageKey)}
        />
      </aside>
      <main className="twin-content">
        {active === 'scene' ? (
          <ScenePage onOpenViewer={openViewer} />
        ) : (
          <ViewerPage initialSceneId={viewerSceneId} />
        )}
      </main>
    </div>
  );
}
