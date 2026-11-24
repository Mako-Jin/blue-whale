// 城池导航：默认 2D 地图，可切换键盘友好的节点列表视图
//
// 数据来自 `/scene/v1/navigation`（登录即可），服务端已按可见性过滤节点与入口；
// 前端不缓存场景结构。顶部提供 3D 入口，3D 页按需加载 three.js。

import { Alert, App, Button, Card, Empty, Radio, Select, Space, Spin, Tag, Typography } from 'antd';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  fetchNavigation,
  fetchSceneMeta,
  type NavigationSceneView,
  type SceneMeta,
} from '../api/scene';
import SceneMap2D, { SceneNavigationList } from '../components/SceneMap2D';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';

type ViewMode = 'map' | 'list';

export default function NavigationPage() {
  const { t } = useI18n();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const [scenes, setScenes] = useState<NavigationSceneView[]>([]);
  const [activeKey, setActiveKey] = useState<string>();
  const [meta, setMeta] = useState<SceneMeta | null>(null);
  const [mode, setMode] = useState<ViewMode>('map');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetchNavigation()
      .then((data) => {
        setScenes(data);
        setActiveKey((current) => current ?? data[0]?.sceneKey);
        setError(null);
      })
      .catch((reason: unknown) => {
        const text = reason instanceof Error ? reason.message : tt('runtime.navLoadFailed');
        setError(text);
        message.error(text);
      })
      .finally(() => setLoading(false));
    fetchSceneMeta()
      .then(setMeta)
      .catch(() => {
        // 能力参数只影响提示文案，加载失败不阻断导航
      });
  }, [message]);

  const activeScene = scenes.find((scene) => scene.sceneKey === activeKey) ?? scenes[0];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Space align="center" wrap>
        <Typography.Title level={3} style={{ margin: 0 }}>
          {t('nav.title')}
        </Typography.Title>
        <Tag color="blue">{t('nav.2dFirst')}</Tag>
        <Button type="primary" onClick={() => navigate('/3d')}>
          {t('nav.switchTo3d')}
        </Button>
        {meta ? (
          <Typography.Text type="secondary">
            {t('nav.limit', { maxNodes: meta.maxNodesPerScene, maxDepth: meta.maxNodeDepth })}
          </Typography.Text>
        ) : null}
      </Space>

      {meta && !meta.threeDEnabled ? (
        <Alert
          type="info"
          showIcon
          message={t('nav.alert.message')}
          description={t('nav.alert.description')}
        />
      ) : null}

      {error ? <Alert type="warning" showIcon message={error} /> : null}

      {scenes.length === 0 && !loading ? (
        <Empty description={t('nav.empty.published')} />
      ) : (
        <Card
          title={
            <Space wrap>
              <span>{t('nav.scene')}</span>
              <Select
                aria-label={t('nav.selectScene')}
                style={{ minWidth: 220 }}
                value={activeScene?.sceneKey}
                onChange={setActiveKey}
                options={scenes.map((scene) => ({
                  label: `${scene.name}（${scene.sceneKey}）`,
                  value: scene.sceneKey,
                }))}
                placeholder={t('nav.selectScene')}
              />
            </Space>
          }
          extra={
            <Radio.Group
              value={mode}
              onChange={(event) => setMode(event.target.value as ViewMode)}
              optionType="button"
              buttonStyle="solid"
              aria-label={t('nav.toggleView')}
            >
              <Radio.Button value="map">{t('nav.view.map')}</Radio.Button>
              <Radio.Button value="list">{t('nav.view.list')}</Radio.Button>
            </Radio.Group>
          }
        >
          {loading ? (
            <Spin tip={t('nav.loading')}>
              <div style={{ height: 360 }} />
            </Spin>
          ) : activeScene ? (
            <Space direction="vertical" size={12} style={{ width: '100%' }}>
              <Typography.Text type="secondary">
                {t('nav.meta', {
                  name: activeScene.name,
                  version: activeScene.layoutVersion ?? t('common.notPublished'),
                  count: activeScene.nodes?.length ?? 0,
                })}
              </Typography.Text>
              {mode === 'map' ? (
                <SceneMap2D scene={activeScene} />
              ) : (
                <SceneNavigationList scene={activeScene} />
              )}
            </Space>
          ) : (
            <Empty description={t('nav.empty.display')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
          )}
        </Card>
      )}
    </Space>
  );
}
