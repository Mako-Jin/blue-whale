// 角色页组件测试：内置/三员标签、列头与分配权限弹窗都要跟着语言走。
import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RoleList from './RoleList';
import { pageRoles, type RoleVO } from '../../api/role';
import { pagePermissions } from '../../api/permission';
import { pageResult, renderPage } from '../../test/test-utils';

vi.mock('../../api/role', () => ({
  pageRoles: vi.fn(),
  createRole: vi.fn(),
  updateRole: vi.fn(),
  deleteRole: vi.fn(),
  getRolePermissionIds: vi.fn(),
  assignRolePermissions: vi.fn(),
  listRoleGroups: vi.fn(),
  createRoleGroup: vi.fn(),
  updateRoleGroup: vi.fn(),
  deleteRoleGroup: vi.fn(),
  getRoleGroupRoleIds: vi.fn(),
  assignRoleGroupRoles: vi.fn(),
}));
vi.mock('../../api/permission', () => ({ pagePermissions: vi.fn() }));

const builtIn: RoleVO = {
  id: '1',
  roleCode: 'ROLE_AUDITOR',
  roleName: '安全审计员',
  description: '等保三员之一',
  sortNo: 3,
  status: 1,
  builtIn: true,
  threeAdmin: true,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(pageRoles).mockResolvedValue(pageResult([builtIn]));
  vi.mocked(pagePermissions).mockResolvedValue(pageResult([]));
});

describe('RoleList 角色管理页', () => {
  it('英文界面：列头、标签与新增按钮都是英文', async () => {
    window.localStorage.setItem('whale-admin-lang', 'en-US');
    renderPage(<RoleList />, ['sys:role:add', 'sys:role:edit', 'sys:role:delete']);

    expect(await screen.findByText('Roles')).toBeInTheDocument();
    expect(await screen.findByText('Role Code')).toBeInTheDocument();
    expect(await screen.findByText('Create Role')).toBeInTheDocument();
    expect(await screen.findByText('Built-in')).toBeInTheDocument();
    // 三员标签与状态标签在表格里，各自一份
    expect((await screen.findAllByText('Tri-role')).length).toBeGreaterThan(0);
    expect(await screen.findByText('Enabled')).toBeInTheDocument();

    await waitFor(() => {
      // 角色名与描述是数据，允许中文；去掉它们后不该再有中文
      const text = (document.body.textContent ?? '')
        .replace('安全审计员', '')
        .replace('等保三员之一', '');
      expect(/[\u4e00-\u9fff]/.test(text)).toBe(false);
    });
  });
});
