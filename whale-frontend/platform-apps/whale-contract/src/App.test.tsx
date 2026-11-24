// 合同管理的语言回归：逐路由断言英文态零中文。
//
// 五条路由各有独立的状态徽标、表格列与弹窗，只测默认列表页等于另外四页没人认领。
// 取数全部打桩：本测试只关心文案，不关心真实请求。

import type { ReactElement } from 'react';
import { App as AntdApp } from 'antd';
import { fireEvent, render, screen } from '@testing-library/react';
import { PLATFORM_USER_KEY } from '@bluewhale/whale-auth';
import { describe, expect, it, vi } from 'vitest';

import App from './App';
import { AntdLocaleProvider, I18nProvider } from './i18n';

// 夹具字段值全部用英文：后端原样展示的数据不能误判成界面写死中文。
const contract = {
  id: '1',
  code: 'CT-001',
  title: 'Supply Agreement',
  category: 'PURCHASE',
  amount: 1000,
  currency: 'USD',
  status: 'DRAFT',
  currentVersion: 2,
  effectiveDate: '2026-01-01',
  expireDate: '2026-12-31',
  daysToExpire: 30,
  parties: [
    {
      id: 'p1',
      partyType: 'B',
      name: 'Acme Ltd',
      creditCode: 'US123',
      contact: 'John',
      phone: '123456',
      signerUserId: 'u2',
      signerName: 'Jane',
    },
  ],
  versions: [
    {
      id: 'v1',
      contractId: '1',
      versionNo: 2,
      changeNote: 'Initial version',
      status: 'EFFECTIVE',
      createTime: '2026-01-02 10:00:00',
    },
  ],
  flows: [
    {
      id: 'f1',
      contractId: '1',
      stage: 'SIGN',
      status: 'APPROVED',
      processInstanceId: 'pi-1',
      createTime: '2026-01-03 10:00:00',
      updateTime: '2026-01-03 11:00:00',
    },
  ],
  createTime: '2026-01-01 09:00:00',
  updateTime: '2026-01-03 11:00:00',
};

const seal = {
  id: 's1',
  name: 'Company Seal',
  sealType: 'COMPANY',
  imageFileId: '9',
  keeperUserId: 'u1',
  validFrom: '2026-01-01',
  validTo: '2026-12-31',
  status: 'ENABLED',
  createTime: '2026-01-01 10:00:00',
};

const grant = {
  id: 'g1',
  sealId: 's1',
  granteeUserId: 'u2',
  contractCategory: 'PURCHASE',
  maxAmount: 5000,
  validFrom: '2026-01-01',
  validTo: '2026-12-31',
  status: 'ENABLED',
  grantedBy: 'u1',
  createTime: '2026-01-02 10:00:00',
};

const task = {
  id: 't1',
  contractId: '1',
  contractCode: 'CT-001',
  contractTitle: 'Supply Agreement',
  contractAmount: 1000,
  contractCategory: 'PURCHASE',
  status: 'PENDING',
  signerParty: 'B',
  signerName: 'Jane',
  provider: 'LOCAL',
  createTime: '2026-01-03 10:00:00',
};

const page = <T,>(records: T[]) => ({ records, total: records.length, current: 1, size: 10 });

vi.mock('./api/contract', () => ({
  contractApi: {
    page: () => Promise.resolve(page([contract])),
    detail: () => Promise.resolve(contract),
    create: () => Promise.resolve(contract),
    update: () => Promise.resolve(contract),
    remove: () => Promise.resolve(),
    submit: () => Promise.resolve(contract),
    withdraw: () => Promise.resolve(contract),
    terminate: () => Promise.resolve(contract),
    archive: () => Promise.resolve(contract),
    versions: () => Promise.resolve(contract.versions),
    createVersion: () => Promise.resolve(contract.versions[0]),
  },
}));

vi.mock('./api/esign', () => ({
  sealApi: {
    page: () => Promise.resolve(page([seal])),
    create: () => Promise.resolve(seal),
    update: () => Promise.resolve(seal),
    remove: () => Promise.resolve(),
    grant: () => Promise.resolve(grant),
    grants: () => Promise.resolve([grant]),
    preview: () => Promise.resolve(new Blob(['preview'], { type: 'image/png' })),
    download: () => Promise.resolve(new Blob(['image'], { type: 'image/png' })),
  },
  signApi: {
    start: () => Promise.resolve([task]),
    tasks: () => Promise.resolve([task]),
    pending: () => Promise.resolve([task]),
    sign: () =>
      Promise.resolve({
        taskId: 't1',
        recordId: 'r1',
        evidenceNo: 'EV-001',
        originalSha256: 'abc',
        signedSha256: 'def',
        algorithm: 'SHA256withCMS',
        signedFileId: 'f1',
        stampedPages: 2,
        taskStatus: 'SIGNED',
        contractStatus: 'SIGNED',
      }),
    refuse: () => Promise.resolve(),
    evidence: () =>
      Promise.resolve({
        contractId: '1',
        contractCode: 'CT-001',
        contractStatus: 'SIGNED',
        tasks: [task],
        records: [
          {
            contractId: '1',
            signTaskId: 't1',
            evidenceNo: 'EV-001',
            signerUserId: 'u2',
            sealId: 's1',
            algorithm: 'SHA256withCMS',
            signedAt: '2026-01-03 10:00:00',
            chainHash: 'chain-abc',
          },
        ],
        chainValid: true,
      }),
    verify: () =>
      Promise.resolve({
        contractId: '1',
        hashMatch: true,
        chainValid: true,
        signatureValid: true,
        algorithm: 'SHA256withCMS',
        signedFileId: 'f1',
        expectedSha256: 'abc',
        actualSha256: 'abc',
        details: ['Hash matched'],
      }),
    void: () => Promise.resolve(),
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
  'sys:contract:add',
  'sys:contract:edit',
  'sys:contract:submit',
  'sys:contract:withdraw',
  'sys:contract:terminate',
  'sys:contract:archive',
  'sys:contract:delete',
  'sys:contract:seal:add',
  'sys:contract:seal:list',
  'sys:contract:seal:download',
  'sys:contract:seal:edit',
  'sys:contract:seal:grant',
  'sys:contract:seal:delete',
  'sys:contract:sign:start',
  'sys:contract:sign:execute',
  'sys:contract:evidence:read',
  'sys:contract:sign:void',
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

function renderRoute(path: string, language: 'zh-CN' | 'en-US') {
  seedSession(language);
  window.history.pushState({}, '', path);
  return render(wrap(<App />));
}

const routes = [
  { name: '合同列表', path: '/contract/', en: 'New contract', zh: '新建合同' },
  { name: '印章管理', path: '/contract/seal', en: 'New seal', zh: '新建印章' },
  { name: '签署中心', path: '/contract/sign', en: 'Signing center', zh: '签署中心' },
  { name: '证据中心', path: '/contract/evidence', en: 'Evidence center', zh: '证据中心' },
  { name: '合同详情', path: '/contract/1', en: 'CT-001', zh: '返回列表' },
];

describe('合同管理语言', () => {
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

  const dialogs = [
    { name: '新建合同', path: '/contract/', button: 'New contract', anchor: 'Contract title' },
    { name: '新建印章', path: '/contract/seal', button: 'New seal', anchor: 'Seal name' },
    { name: '发起修订', path: '/contract/1', button: 'Create revision', anchor: 'Change note' },
    { name: '本地签署', path: '/contract/sign', button: 'Sign', anchor: 'Use seal' },
  ];

  it.each(dialogs)('$name 弹窗英文态零中文（antd 模态挂在 body portal）', async (dialog) => {
    renderRoute(dialog.path, 'en-US');
    fireEvent.click(await screen.findByText(dialog.button, undefined, { timeout: 5000 }));
    await screen.findAllByText(dialog.anchor);
    const hits = cjkHits(document.body);
    expect(hits, `弹窗仍有中文：${hits.join(' / ')}`).toEqual([]);
  });
});
