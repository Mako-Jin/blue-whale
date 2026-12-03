// 用户页组件测试：列头 / 弹窗标题 / 按钮文案必须跟着界面语言走。
//
// 这一页长期把中文写死在 JSX 里——词典建好了也没接进去，英文界面下整页中文。
// 只靠门禁扫静态文本不够，这里真渲染一次：切到 en-US 后表格与表单必须没有中文残留。
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import UserList from './UserList';
import {
  approveUserEnableRequest,
  pageUserEnableRequests,
  pageUsers,
  requestUserEnable,
  type UserVO,
} from '../../api/user';
import { pageRoles } from '../../api/role';
import { treeDepts } from '../../api/dept';
import { pageResult, renderPage } from '../../test/test-utils';

vi.mock('../../api/user', () => ({
  pageUsers: vi.fn(),
  createUser: vi.fn(),
  updateUser: vi.fn(),
  deleteUser: vi.fn(),
  changeUserStatus: vi.fn(),
  resetUserPassword: vi.fn(),
  getUserRoleIds: vi.fn(),
  assignUserRoles: vi.fn(),
  requestUserEnable: vi.fn(),
  pageUserEnableRequests: vi.fn(),
  approveUserEnableRequest: vi.fn(),
  rejectUserEnableRequest: vi.fn(),
}));
vi.mock('../../api/role', () => ({ pageRoles: vi.fn() }));
vi.mock('../../api/dept', () => ({ treeDepts: vi.fn() }));

const PERMS = [
  'sys:user:list',
  'sys:user:add',
  'sys:user:edit',
  'sys:user:delete',
  'sys:user:status',
  'sys:user:resetpwd',
  'sys:user:assign',
];

const user: UserVO = {
  id: '1001',
  username: 'qa_verify_1114',
  nickname: '验收账号',
  phone: '13800000000',
  email: 'qa@bluewhale.test',
  deptId: '10',
  status: 1,
  createTime: '2026-11-23 10:00:00',
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(pageUsers).mockResolvedValue(pageResult([user]));
  vi.mocked(pageRoles).mockResolvedValue(pageResult([]));
  vi.mocked(treeDepts).mockResolvedValue([{ id: '10', parentId: '0', deptName: '平台组' }]);
  vi.mocked(pageUserEnableRequests).mockResolvedValue(pageResult([]));
  vi.mocked(requestUserEnable).mockResolvedValue('9001');
});

describe('UserList 用户管理页', () => {
  it('中文界面：列头、标题与操作按钮都是中文', async () => {
    renderPage(<UserList />, PERMS);
    expect(await screen.findByText('用户列表')).toBeInTheDocument();
    expect(await screen.findByText('用户名')).toBeInTheDocument();
    expect(await screen.findByText('新增用户')).toBeInTheDocument();
  });

  it('英文界面：同一页没有任何中文残留', async () => {
    window.localStorage.setItem('whale-admin-lang', 'en-US');
    renderPage(<UserList />, PERMS);

    expect(await screen.findByText('Users')).toBeInTheDocument();
    expect(await screen.findByText('Username')).toBeInTheDocument();
    expect(await screen.findByText('Create User')).toBeInTheDocument();
    expect(await screen.findByText('Reset Password')).toBeInTheDocument();
    expect(await screen.findByText('Assign Roles')).toBeInTheDocument();
    // 数据本身（昵称、部门名）按原样显示，不算界面文案
    expect(await screen.findByText('qa_verify_1114')).toBeInTheDocument();

    await waitFor(() => {
      const text = document.body.textContent ?? '';
      expect(/[\u4e00-\u9fff]/.test(text.replace('验收账号', '').replace('平台组', ''))).toBe(
        false,
      );
    });
  });

  it('停用账号可提交启用申请，待审申请可批准并刷新列表', async () => {
    vi.mocked(pageUsers).mockResolvedValue(pageResult([{ ...user, status: 0 }]));
    vi.mocked(pageUserEnableRequests).mockResolvedValue(
      pageResult([
        {
          id: '9001',
          userId: '1001',
          status: 'PENDING',
          reason: '回归验证',
          requestedBy: '2001',
          requestedAt: '2026-12-03 10:00:00',
        },
      ]),
    );

    renderPage(<UserList />, PERMS);

    fireEvent.click(await screen.findByRole('button', { name: /申请启用/ }));
    expect(await screen.findByText('申请启用：qa_verify_1114')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '提交申请' }));
    await waitFor(() => {
      expect(requestUserEnable).toHaveBeenCalledWith('1001', undefined);
    });

    fireEvent.click(screen.getByRole('button', { name: '启用申请' }));
    await waitFor(() => {
      expect(pageUserEnableRequests).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'PENDING' }),
      );
    });
    expect(await screen.findByText('回归验证')).toBeInTheDocument();

    fireEvent.click(await screen.findByRole('button', { name: /^批\s*准$/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'OK' }));
    await waitFor(() => {
      expect(approveUserEnableRequest).toHaveBeenCalledWith('9001');
    });
  });
});
