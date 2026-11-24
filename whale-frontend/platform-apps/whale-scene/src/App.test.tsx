// 城池场景的语言回归：逐路由断言英文态零中文。
//
// 只测默认导航页等于另外七条路由（3D / 管理 / 编辑三页签 / 绑定 / 可见性）
// 的文案没人认领；历史教训是"多页应用只测首页"。
// 取数与 three.js 全部打桩：本测试只关心文案，不关心真实请求与 WebGL 渲染。

import type { ReactElement } from 'react';
import { App as AntdApp } from 'antd';
import { fireEvent, render, screen } from '@testing-library/react';
import { PLATFORM_USER_KEY } from '@bluewhale/whale-auth';
import { describe, expect, it, vi } from 'vitest';

import App from './App';
import BindingFormModal from './components/BindingFormModal';
import NodeFormModal from './components/NodeFormModal';
import { AntdLocaleProvider, I18nProvider } from './i18n';
import type {
  MfgBoardView,
  NavigationSceneView,
  SceneDetailView,
  SceneView,
} from './api/scene';

// 夹具字段值全部用英文：后端原样展示的数据不能误判成界面写死中文。
const scene: SceneView = {
  id: 1,
  sceneKey: 'main-scene',
  name: 'Main Scene',
  description: 'Navigation scene for regression tests',
  status: 'PUBLISHED',
  layoutVersion: 3,
  publishedAt: '2026-11-24 10:00:00',
  updateTime: '2026-11-24 11:00:00',
};

const nodes: SceneDetailView['nodes'] = [
  {
    id: 11,
    sceneId: 1,
    nodeKey: 'gate',
    parentKey: null,
    nodeType: 'ENTRANCE',
    name: 'Main Gate',
    icon: 'oa',
    x: 500,
    y: 500,
    sortNo: 1,
  },
];

const detail: SceneDetailView = {
  scene,
  nodes,
  bindings: [
    {
      id: 21,
      nodeId: 11,
      entryType: 'PAGE',
      targetPath: '/mail',
      permissionCode: 'sys:mail:view',
      enabled: true,
    },
  ],
  visibilities: [
    { id: 31, sceneId: 1, nodeId: 0, subjectType: 'ROLE', subjectId: 'r1', effect: 'ALLOW' },
  ],
  latestLayout: { version: 3, checksum: 'abc123', layoutJson: '{}' },
};

const navigation: NavigationSceneView[] = [
  {
    sceneKey: 'main-scene',
    name: 'Main Scene',
    layoutVersion: 3,
    nodes: [
      {
        ...nodes[0],
        entries: [{ entryType: 'PAGE', targetPath: '/mail' }],
      },
    ],
  },
];

const board: MfgBoardView = {
  degraded: false,
  generatedAt: '2026-11-24T10:00:00',
  orders: [
    {
      orderNo: 'MO-001',
      itemCode: 'ITEM-A',
      itemName: 'Item A',
      plannedQuantity: 100,
      completedQuantity: 60,
      status: 'COMPLETED',
    },
  ],
  stocks: [{ itemCode: 'ITEM-A', itemName: 'Item A', warehouseId: 1, quantity: 25 }],
};

vi.mock('./api/scene', () => ({
  fetchSceneMeta: () =>
    Promise.resolve({
      threeDEnabled: true,
      maxNodesPerScene: 500,
      maxNodeDepth: 6,
      navigationNodeLimit: 200,
    }),
  fetchNavigation: () => Promise.resolve(navigation),
  fetchScenePage: () =>
    Promise.resolve({ records: [scene], total: 1, current: 1, size: 20 }),
  fetchSceneDetail: () => Promise.resolve(detail),
  fetchManufacturingBoard: () => Promise.resolve(board),
  fetchScenePreference: () => Promise.resolve({ viewMode: '2D', defaultSceneKey: 'main-scene' }),
  saveScenePreference: () => Promise.resolve({ viewMode: '2D', defaultSceneKey: 'main-scene' }),
  createScene: () => Promise.resolve(scene),
  updateScene: () => Promise.resolve(scene),
  publishScene: () => Promise.resolve(scene),
  offlineScene: () => Promise.resolve(scene),
  createSceneNode: () => Promise.resolve(nodes[0]),
  updateSceneNode: () => Promise.resolve(nodes[0]),
  deleteSceneNode: () => Promise.resolve(),
  saveNodeBinding: () => Promise.resolve(detail.bindings[0]),
  replaceVisibility: () => Promise.resolve(detail.visibilities),
}));

// jsdom 没有 WebGL；3D 页只测文案，不测渲染。
vi.mock('@bluewhale/whale-common-three', () => ({
  WhaleSceneManager: class {
    init() {
      return this;
    }
    getCamera() {
      return { position: { set: () => undefined }, lookAt: () => undefined };
    }
    getScene() {
      return { add: () => undefined, remove: () => undefined };
    }
    start() {}
    dispose() {}
  },
}));

const CJK = /[\u4e00-\u9fff]/;

/** 扫文本 + 每个元素的属性值：placeholder / title / aria-label 不进 textContent */
function cjkHits(root: HTMLElement): string[] {
  const found = new Set<string>();
  const collect = (value: string) => {
    for (const token of value.match(/[^\s]*[\u4e00-\u9fff][^\s]*/g) ?? []) {
      found.add(token);
    }
  };
  collect(root.textContent ?? '');
  root.querySelectorAll('*').forEach((node) => {
    Array.from(node.attributes).forEach((attr) => collect(attr.value));
  });
  return [...found];
}

const PERMISSIONS = [
  'sys:scene:add',
  'sys:scene:edit',
  'sys:scene:publish',
  'sys:scene:offline',
  'sys:scene:node:manage',
  'sys:scene:binding:manage',
  'sys:scene:visibility:manage',
];

function seedSession(language: 'zh-CN' | 'en-US') {
  window.localStorage.setItem('whale-admin-lang', language);
  window.localStorage.setItem(
    PLATFORM_USER_KEY,
    JSON.stringify({ username: 'qa', nickname: 'QA', permissions: PERMISSIONS }),
  );
}

function wrap(children: ReactElement) {
  return (
    <I18nProvider>
      <AntdLocaleProvider>
        <AntdApp>{children}</AntdApp>
      </AntdLocaleProvider>
    </I18nProvider>
  );
}

function renderRoute(route: string, language: 'zh-CN' | 'en-US') {
  seedSession(language);
  window.history.pushState({}, '', route);
  return render(wrap(<App />));
}

// 每条路由一个中英锚点：断言发生在页面真的渲染出来之后，而不是空容器。
const routes = [
  { name: '城池导航', path: '/scene/navigation', en: 'Switch to 3D', zh: '切换到 3D' },
  { name: '3D 视图', path: '/scene/3d', en: 'City Navigation 3D', zh: '城池导航 3D' },
  { name: '场景管理', path: '/scene/manage', en: 'New scene', zh: '新建场景' },
  {
    name: '场景编辑-节点',
    path: '/scene/manage/1?tab=nodes',
    en: 'Node tree',
    zh: '节点树',
  },
  {
    name: '场景编辑-绑定',
    path: '/scene/manage/1?tab=bindings',
    en: 'Node entries',
    zh: '节点入口',
  },
  {
    name: '场景编辑-可见性',
    path: '/scene/manage/1?tab=visibility',
    en: 'Visibility rules',
    zh: '可见性规则',
  },
  { name: '入口绑定', path: '/scene/bindings', en: 'Manage entries', zh: '管理入口' },
  { name: '可见性', path: '/scene/visibility', en: 'Manage visibility', zh: '管理可见性' },
];

describe('城池场景语言', () => {
  it.each(routes)('$name 英文态整页零中文（含表头、状态徽标、aria 属性）', async (route) => {
    const { container } = renderRoute(route.path, 'en-US');
    await screen.findByText(route.en, undefined, { timeout: 5000 });
    const hits = cjkHits(container);
    expect(hits, `英文态仍有中文：${hits.join(' / ')}`).toEqual([]);
  });

  it.each(routes)('$name 中文态仍是中文（防止「一律英文」式假通过）', async (route) => {
    const { container } = renderRoute(route.path, 'zh-CN');
    await screen.findByText(route.zh, undefined, { timeout: 5000 });
    expect(CJK.test(container.textContent ?? '')).toBe(true);
  });

  it('英文态打开新建场景弹窗后仍零中文（antd 模态挂在 body portal）', async () => {
    renderRoute('/scene/manage', 'en-US');
    fireEvent.click(await screen.findByText('New scene', undefined, { timeout: 5000 }));
    // 表格列名与表单标签都叫 Scene key，用复数查询避免误判成歧义失败。
    await screen.findAllByText('Scene key');
    const hits = cjkHits(document.body);
    expect(hits, `弹窗仍有中文：${hits.join(' / ')}`).toEqual([]);
  });

  it('英文态两个表单弹窗零中文（含父节点模板插值）', async () => {
    seedSession('en-US');
    const { unmount } = render(
      wrap(
        <NodeFormModal
          open
          scene={scene}
          nodes={nodes}
          node={null}
          onCancel={() => undefined}
          onSaved={() => undefined}
        />,
      ),
    );
    await screen.findByText('Add scene node');
    // 父节点下拉的 option 是带 {name}/{key} 的模板，展开后才进 DOM。
    const selectors = document.querySelectorAll('.ant-select-selector');
    fireEvent.mouseDown(selectors[0]);
    await screen.findByText('Main Gate (gate)');
    let hits = cjkHits(document.body);
    expect(hits, `节点表单仍有中文：${hits.join(' / ')}`).toEqual([]);
    unmount();

    render(
      wrap(
        <BindingFormModal
          open
          node={nodes[0]}
          binding={detail.bindings[0]}
          onCancel={() => undefined}
          onSaved={() => undefined}
        />,
      ),
    );
    await screen.findByText('Set entry: Main Gate');
    hits = cjkHits(document.body);
    expect(hits, `绑定表单仍有中文：${hits.join(' / ')}`).toEqual([]);
  });
});
