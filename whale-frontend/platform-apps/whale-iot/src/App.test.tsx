// 设备联网的语言回归：四个页面逐页断言英文态零中文。
//
// 为什么逐页而不是只测 App 首页：本应用按内部状态切页（无路由库），四页各有
// 独立的状态徽标（模块级常量）、表格列、表单校验与 toast 兜底。只测默认的产品页
// 等于另外三页的中文没人认领——历史教训就是"多页应用只测首页"。
//
// 取数与 SSE 全部打桩：本测试只关心文案，不关心真实请求与订阅。

import type { ComponentType } from 'react';
import { App as AntdApp } from 'antd';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AntdLocaleProvider, I18nProvider } from './i18n';
import ProductPage from './pages/ProductPage';
import DevicePage from './pages/DevicePage';
import TelemetryPage from './pages/TelemetryPage';
import RulePage from './pages/RulePage';

// 语言无关的夹具：数据里的字段值是后端原样展示的，不能含中文（否则误判成界面写死）。
const products = [
  {
    id: 'p1',
    code: 'temp-sensor-v1',
    name: 'Temperature Sensor',
    protocol: 'MQTT',
    status: 'published' as const,
    deviceCount: 2,
    createTime: '2026-11-24 10:00:00',
  },
];
const devices = [
  {
    id: 'd1',
    productId: 'p1',
    productCode: 'temp-sensor-v1',
    productName: 'Temperature Sensor',
    deviceName: 'sensor-001',
    nickname: 'Workshop A',
    online: 1,
    status: 'active' as const,
    lastReportTime: '2026-11-24 11:00:00',
  },
];
const rules = [
  {
    id: 'r1',
    name: 'High temperature',
    productId: 'p1',
    productName: 'Temperature Sensor',
    condition: { identifier: 'temperature', op: '>', value: 80, durationSec: 10 },
    actionConfig: { level: 'WARN', silenceSeconds: 300 },
    enabled: 1,
    firedCount: 3,
    lastFiredTime: '2026-11-24 11:00:00',
  },
];

const emptyPage = { records: [] as unknown[], total: '0', size: '20', current: '1' };
const page = <T,>(records: T[]) => ({
  records,
  total: String(records.length),
  size: '20',
  current: '1',
});

vi.mock('./api/iot', () => ({
  productApi: {
    page: () => Promise.resolve(page(products)),
    thingModel: () => Promise.resolve([]),
    create: vi.fn(),
    update: vi.fn(),
    publish: vi.fn(),
    disable: vi.fn(),
    remove: vi.fn(),
    saveThingModel: vi.fn(),
  },
  deviceApi: {
    page: () => Promise.resolve(page(devices)),
    shadow: () =>
      Promise.resolve({ deviceId: 'd1', reported: { temperature: 25 }, desired: {}, version: 1 }),
    telemetry: () => Promise.resolve([]),
    commands: () => Promise.resolve(emptyPage),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    resetSecret: vi.fn(),
    sendCommand: vi.fn(),
  },
  ruleApi: {
    page: () => Promise.resolve(page(rules)),
    create: vi.fn(),
    update: vi.fn(),
    enable: vi.fn(),
    remove: vi.fn(),
  },
}));

vi.mock('./api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api/client')>();
  return {
    ...actual,
    subscribeStream: () => Promise.resolve(),
  };
});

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

function renderPage(Page: ComponentType, language: 'zh-CN' | 'en-US') {
  window.localStorage.setItem('whale-admin-lang', language);
  return render(
    <I18nProvider>
      <AntdLocaleProvider>
        <AntdApp>
          <Page />
        </AntdApp>
      </AntdLocaleProvider>
    </I18nProvider>,
  );
}

// 每页一个英文锚点：确保断言发生在"页面真的渲染出来"之后，而不是空容器。
const pages: Array<{ name: string; Page: ComponentType; anchor: string; zh: string }> = [
  { name: '产品与物模型', Page: ProductPage, anchor: 'New product', zh: '产品与物模型' },
  { name: '设备管理', Page: DevicePage, anchor: 'Register device', zh: '设备管理' },
  { name: '遥测与影子', Page: TelemetryPage, anchor: 'Start subscription', zh: '遥测与影子' },
  { name: '规则引擎', Page: RulePage, anchor: 'New rule', zh: '规则引擎' },
];

describe('设备联网语言', () => {
  it.each(pages)('$name 英文态整页零中文（含表格列、表单、状态徽标）', async ({ Page, anchor }) => {
    const { container } = renderPage(Page, 'en-US');
    await screen.findByText(anchor, undefined, { timeout: 5000 });
    const hits = cjkHits(container);
    expect(hits, `英文态仍有中文：${hits.join(' / ')}`).toEqual([]);
  });

  it.each(pages)('$name 中文态仍是中文（防止「一律英文」式假通过）', async ({ Page, zh }) => {
    const { container } = renderPage(Page, 'zh-CN');
    await screen.findByText(zh, undefined, { timeout: 5000 });
    expect(CJK.test(container.textContent ?? '')).toBe(true);
  });

  it('英文态打开表单弹窗后仍零中文（antd 模态挂在 body portal）', async () => {
    renderPage(ProductPage, 'en-US');
    fireEvent.click(await screen.findByText('New product', undefined, { timeout: 5000 }));
    await screen.findByText('Product code');
    // 模态在 document.body 上，不在 container 里
    const hits = cjkHits(document.body);
    expect(hits, `弹窗仍有中文：${hits.join(' / ')}`).toEqual([]);
  });
});
