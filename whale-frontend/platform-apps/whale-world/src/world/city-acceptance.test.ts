/**
 * Phase 6 验收矩阵（P6.1）。
 *
 * <p>这组用例不是"再检查一遍"——`interior-themes.test.ts` 管主题覆盖率、
 * `city-hall-entries.test.ts` 管门槛与屏风归属、`validate-interior-layout.mjs` 管布局
 * 引用，各自都绿。这里管的是**横向那张表**：把六项并排摆在 32 座建筑上，缺一项就
 * 指名道姓。任何一殿被删、被改 key、被换屏风，红的都是它自己那一行。</p>
 */
import { describe, expect, it } from 'vitest';

import cityLayout from './city-layout.json';
import {
  acceptanceGaps,
  buildAcceptanceMatrix,
  gradeCounts,
  GRADE_RULES,
  renderAcceptanceTable,
} from './city-acceptance';
import type { InteriorLayout } from './interior-layout';

const modules = import.meta.glob('./interior-layouts/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, unknown>;

const layouts = new Map<string, InteriorLayout>();
for (const data of Object.values(modules)) {
  const layout = data as InteriorLayout;
  layouts.set(layout.nodeKey, layout);
}

const rows = buildAcceptanceMatrix(layouts);

describe('city-acceptance 验收矩阵', () => {
  it('覆盖布局里的每一座 BUILDING（32 座，含两座 D 级配殿）', () => {
    const expected = (
      cityLayout as { buildings: { nodeType: string; parentKey: string | null }[] }
    ).buildings.filter((b) => b.nodeType === 'BUILDING' && b.parentKey !== null).length;
    expect(rows).toHaveLength(expected);
    expect(rows).toHaveLength(32);
    expect(new Set(rows.map((r) => r.nodeKey)).size).toBe(rows.length);
  });

  it('分级座数对得上计划 §3.2：S1 / A8 / B12 / C9 / D2', () => {
    expect(gradeCounts(rows)).toEqual({ S: 1, A: 8, B: 12, C: 9, D: 2 });
  });

  it('有业务屏风的是 30 座，D 级两座显式豁免而不是漏掉', () => {
    const withScreen = rows.filter((r) => r.screenId !== null);
    expect(withScreen).toHaveLength(30);
    expect(
      rows
        .filter((r) => r.screenId === null)
        .map((r) => r.nodeKey)
        .sort(),
    ).toEqual(['dianji-pavilion', 'yuheng-pavilion']);
    expect(
      rows
        .filter((r) => r.grade === 'D')
        .map((r) => r.nodeKey)
        .sort(),
    ).toEqual(['dianji-pavilion', 'yuheng-pavilion']);
  });

  it('六项零缺项（缺哪座、缺什么直接打出来）', () => {
    expect(acceptanceGaps(rows)).toEqual([]);
  });

  it('主题陈设按等级达标，且不低于一件', () => {
    for (const row of rows) {
      expect(row.props, `${row.nodeKey} 陈设`).toBeGreaterThanOrEqual(GRADE_RULES[row.grade].props);
      expect(row.props, `${row.nodeKey} 陈设`).toBeGreaterThanOrEqual(1);
    }
  });

  it('有独立布局的 21 座：三句记忆点、引用闭合、屏风与注册表同 id', () => {
    const withLayout = rows.filter((r) => r.layoutRooms > 0);
    expect(withLayout).toHaveLength(21);
    for (const row of withLayout) {
      expect(row.memorySource, `${row.nodeKey} 应读布局`).toBe('layout');
      expect(row.memoryPoints, `${row.nodeKey} 记忆点`).toBeGreaterThanOrEqual(
        GRADE_RULES[row.grade].memoryPoints,
      );
      expect(row.layoutRefsOk, `${row.nodeKey} 引用不闭合`).toBe(true);
      expect(row.screenConsistent, `${row.nodeKey} 屏风与注册表不一致`).toBe(true);
    }
  });

  it('S/A/B/C 四级都可进入（D 级豁免）', () => {
    for (const row of rows) {
      if (row.grade === 'D') continue;
      expect(row.enterable, `${row.nodeKey} 不可进入`).toBe(true);
    }
  });

  it('每座都有英文名与副题（i18n 不是"中文兜底"）', () => {
    for (const row of rows) {
      expect(row.i18nName, `${row.nodeKey} 缺英文名`).not.toBe('');
      expect(row.i18nSub, `${row.nodeKey} 缺英文副题`).not.toBe('');
    }
  });

  it('穿模与 FPS 不假装被单测覆盖，写明由 e2e / 门禁判', () => {
    for (const row of rows) {
      expect(row.delegated.clipping).toBe('e2e');
      expect(row.delegated.fps).toBe('gate');
    }
  });

  it('渲染出的 markdown 表列数与行数对得上', () => {
    const table = renderAcceptanceTable(rows);
    const lines = table.split('\n');
    expect(lines[0].split('|')).toHaveLength(14);
    expect(lines).toHaveLength(rows.length + 2);
  });

  it('验收单可复现打印（PRINT_ACCEPTANCE=1 时输出整张表）', () => {
    // `docs/reviews` 里的验收单就是这张表的剪贴：改完数据跑
    // `PRINT_ACCEPTANCE=1 pnpm test city-acceptance` 刷新，别再手抄。
    if (process.env.PRINT_ACCEPTANCE === '1') {
      // 走 stdout 而不是 console.log：lint 的 no-console 只放行 warn/error
      process.stdout.write(`${renderAcceptanceTable(rows)}\n`);
    }
    expect(rows).toHaveLength(32);
  });
});
