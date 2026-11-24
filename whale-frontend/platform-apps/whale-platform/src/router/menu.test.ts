// 基座菜单测试：钉死词条覆盖、中英对齐、标题/面包屑跟随语言、权限裁剪不变。
//
// 菜单的文案从 `label + menuLabelEn` 两张表搬进词典后，这里也从"比对两张表"
// 变成"比对词条键"——漏登记一条（菜单加了、词条没加）在 tsc 就报错，这里再兜一层。

import { translateWith, type Language } from '@bluewhale/whale-common-i18n';
import { describe, expect, it } from 'vitest';

import { dictionary, type MessageKey } from '../i18n/messages';
import {
  filterMenuByPermissions,
  getBreadcrumbItems,
  getRouteTitle,
  hasMenuEntry,
  localizedMenuLabel,
  menuConfig,
  type MenuNode,
} from './menu';

/** 取词函数：直接走共享包的翻译实现，和界面上同一条路径 */
const t = (language: Language) => (key: MessageKey) => translateWith(dictionary, language, key);

const zh = t('zh-CN');
const en = t('en-US');

/** 展平菜单树 */
function flatten(nodes: MenuNode[]): MenuNode[] {
  return nodes.flatMap((node) => [node, ...(node.children ? flatten(node.children) : [])]);
}

const allNodes = flatten(menuConfig);
const han = /[\u4e00-\u9fff]/;

/** 由路由路径派生词条键，与 menu.ts 的注释口径一致 */
function deriveKey(path: string): string {
  const segment = path.replace(/^\//, '').replace(/\//g, '.');
  return `menu.${segment || 'home'}`;
}

describe('菜单词条', () => {
  it('每个节点的 labelKey 都由路由路径派生（防止抄错键）', () => {
    for (const node of allNodes) {
      expect(node.labelKey, `菜单项 ${node.key} 的词条键不符`).toBe(deriveKey(node.key));
    }
  });

  it('每个 labelKey 在中英两侧都有文案（漏登记在英文界面会露中文）', () => {
    for (const node of allNodes) {
      // 词典缺键时 translateWith 返回键本身，这里据此判失败
      expect(zh(node.labelKey), `缺少中文词条 ${node.labelKey}`).not.toBe(node.labelKey);
      expect(en(node.labelKey), `缺少英文词条 ${node.labelKey}`).not.toBe(node.labelKey);
    }
  });

  it('英文文案不含中文字符', () => {
    for (const node of allNodes) {
      const value = en(node.labelKey);
      expect(han.test(value), `${node.labelKey} 英文含中文: ${value}`).toBe(false);
    }
  });
});

describe('localizedMenuLabel', () => {
  it('按传入的取词函数出词', () => {
    const users = allNodes.find((node) => node.key === '/system/users')!;
    expect(localizedMenuLabel(users, zh)).toBe('用户管理');
    expect(localizedMenuLabel(users, en)).toBe('Users');
  });
});

describe('getRouteTitle / getBreadcrumbItems', () => {
  it('中文标题与面包屑', () => {
    expect(getRouteTitle('/system/users', zh)).toBe('用户管理');
    expect(getBreadcrumbItems('/system/users', zh)).toEqual(['系统管理', '用户管理']);
  });

  it('英文标题与面包屑跟随语言', () => {
    expect(getRouteTitle('/system/users', en)).toBe('Users');
    expect(getBreadcrumbItems('/system/users', en)).toEqual(['System Management', 'Users']);
  });

  it('子应用子路由取第一段入口标题', () => {
    expect(getRouteTitle('/agent/chat', zh)).toBe('知识助手');
    expect(getRouteTitle('/agent/chat', en)).toBe('Knowledge Assistant');
    expect(hasMenuEntry('/agent/chat')).toBe(false);
    expect(hasMenuEntry('/agent')).toBe(true);
  });

  it('未登记路由回落路径本身', () => {
    expect(getRouteTitle('/unknown/path', en)).toBe('/unknown/path');
  });
});

describe('filterMenuByPermissions', () => {
  it('英文语言下权限裁剪逻辑不变（只返回有权限节点）', () => {
    const visible = filterMenuByPermissions(menuConfig, ['sys:user:list']);
    const system = visible.find((node) => node.key === '/system');
    expect(system?.children?.map((node) => node.key)).toEqual(['/system/users']);
    expect(localizedMenuLabel(system!.children![0], en)).toBe('Users');
  });
});
