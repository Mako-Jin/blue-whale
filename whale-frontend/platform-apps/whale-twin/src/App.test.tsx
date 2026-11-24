// 数字孪生的语言回归：两页 + 关键抽屉断言英文态零中文。
//
// 查看器页挂 three：jsdom 没有 WebGL，WhaleSceneManager 与 OrbitControls 全部打桩，
// 只留真实 React 树与 antd 组件参与文案断言。取数也全打桩。

import type { ReactElement } from 'react';
import { App as AntdApp } from 'antd';
import { fireEvent, render, screen } from '@testing-library/react';
import { PLATFORM_USER_KEY } from '@bluewhale/whale-auth';
import { describe, expect, it, vi } from 'vitest';

import App from './App';
import { AntdLocaleProvider, I18nProvider } from './i18n';

// ---- three 打桩（jsdom 无 WebGL；只保留调用形状） ----
vi.mock('@bluewhale/whale-common-three', () => ({
  WhaleSceneManager: class {
    init() {
      return this;
    }
    getCamera() {
      return { position: { set: () => undefined } };
    }
    getRenderer() {
      return { domElement: document.createElement('canvas') };
    }
    getScene() {
      return { add: () => undefined };
    }
    onFrame() {
      return undefined;
    }
    start() {
      return undefined;
    }
    dispose() {
      return undefined;
    }
  },
  loadGltf: async () => ({ scene: {} }),
}));

vi.mock('three/addons/controls/OrbitControls.js', () => ({
  OrbitControls: class {
    enableDamping = false;
    target = { copy: () => undefined };
    update() {
      return undefined;
    }
  },
}));

// ---- 取数打桩（夹具值全用英文：后端原样展示的数据不能误判成界面中文） ----
vi.mock('./api/twin', () => {
  const scene = {
    id: '1',
    code: 'plant-demo',
    name: 'Demo plant',
    description: 'Demo scene',
    status: 'draft',
    version: 1,
    entityCount: 2,
    unresolvedAlerts: 0,
    criticalAlerts: 0,
    unackedAlerts: 0,
    updateTime: '2026-01-01 10:00:00',
  };
  const ok = async () => undefined;
  return {
    sceneApi: {
      page: async () => ({ records: [scene], total: 1 }),
      create: ok,
      update: ok,
      remove: ok,
      disable: ok,
      publish: ok,
    },
    entityApi: {
      tree: async () => [],
      list: async () => [],
      create: ok,
      update: ok,
      remove: ok,
    },
    bindingApi: {
      list: async () => [],
      state: async () => [],
      create: ok,
      update: ok,
      remove: ok,
    },
    markerApi: {
      list: async () => [],
      create: ok,
      update: ok,
      remove: ok,
    },
    alertApi: {
      unresolved: async () => [],
      list: async () => [],
      ack: ok,
    },
    alertOverviewApi: {
      summary: async () => ({ unresolved: 0, critical: 0, warn: 0, unacked: 0 }),
      unresolved: async () => [],
    },
    notifyApi: {
      getSettings: async () => ({
        webhookEnabled: null,
        inappEnabled: null,
        recoveryEnabled: null,
        minLevel: null,
        quietStart: null,
        quietEnd: null,
        userIds: [],
        globalWebhookReady: true,
        globalInappEnabled: true,
        globalMinLevel: 'warn',
        globalRecoveryEnabled: true,
        globalQuietStart: null,
        globalQuietEnd: null,
        effectiveWebhookEnabled: true,
        effectiveInappEnabled: true,
        effectiveMinLevel: 'warn',
        effectiveRecoveryEnabled: true,
        quietNow: false,
        quietCriticalBypass: true,
        fallbackToCreator: true,
      }),
      saveSettings: ok,
      dispatches: async () => [],
      recipients: async () => ({ records: [], total: 0 }),
      departments: async () => [],
    },
    snapshotApi: {
      list: async () => [],
      get: async () => ({ id: 's1', version: 1, snapshotJson: '{}' }),
      rollback: ok,
    },
    fetchIotDevices: async () => [],
    fetchModelUrl: async () => 'blob:model',
    revokeModelUrl: () => undefined,
    buildInsightStreamUrl: () => '/twin/v1/scenes/1/insight',
    subscribeSceneStream: async () => undefined,
  };
});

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

const PERMISSIONS = ['sys:twin:scene:list', 'sys:twin:scene:add', 'sys:twin:scene:edit'];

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

function renderRoute(path: string, language: 'zh-CN' | 'en-US') {
  seedSession(language);
  window.history.pushState({}, '', path);
  return render(wrap(<App />));
}

const routes = [
  { name: '场景管理', path: '/twin/scene', en: 'New scene', zh: '新建场景' },
  { name: '3D 查看器', path: '/twin/viewer', en: 'New root entity', zh: '新建根实体' },
];

describe('数字孪生语言', () => {
  it.each(routes)('$name 英文态整页零中文（含表头、占位符、aria 属性）', async (route) => {
    const { container } = renderRoute(route.path, 'en-US');
    await screen.findByText(route.en, undefined, { timeout: 5000 });
    const hits = cjkHits(container);
    expect(hits, `英文态仍有中文：${hits.join(' / ')}`).toEqual([]);
  });

  it.each(routes)('$name 中文态仍是中文（防止「一律英文」式假通过）', async (route) => {
    const { container } = renderRoute(route.path, 'zh-CN');
    await screen.findByText(route.zh, undefined, { timeout: 5000 });
    expect(/[\u4e00-\u9fff]/.test(container.textContent ?? '')).toBe(true);
  });

  it('新建场景抽屉英文态零中文（antd 抽屉挂在 body portal）', async () => {
    renderRoute('/twin/scene', 'en-US');
    fireEvent.click(await screen.findByText('New scene', undefined, { timeout: 5000 }));
    await screen.findAllByText('Scene config JSON');
    const hits = cjkHits(document.body);
    expect(hits, `抽屉仍有中文：${hits.join(' / ')}`).toEqual([]);
  });

  it('进入查看器后绑定抽屉英文态零中文', async () => {
    renderRoute('/twin/scene', 'en-US');
    fireEvent.click(await screen.findByText('New scene', undefined, { timeout: 5000 }));
    await screen.findAllByText('Scene config JSON');
    fireEvent.click(screen.getAllByText('View')[0]);
    fireEvent.click(await screen.findByText('Data binding', undefined, { timeout: 5000 }));
    await screen.findAllByText('Property map JSON');
    const hits = cjkHits(document.body);
    expect(hits, `绑定抽屉仍有中文：${hits.join(' / ')}`).toEqual([]);
  });
});
