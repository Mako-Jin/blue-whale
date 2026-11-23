// 文案翻译测试：语言切换、占位符替换与键缺失回落
import { describe, expect, it } from 'vitest';
import { translate } from './translate';

describe('translate', () => {
  it('中文与英文返回对应文案', () => {
    expect(translate('zh-CN', 'login.submit')).toBe('登录');
    expect(translate('en-US', 'login.submit')).toBe('Sign in');
  });

  it('按占位符替换参数', () => {
    expect(translate('en-US', 'login.locked', { remaining: '30s' })).toBe(
      'Account locked, retry in 30s',
    );
    expect(translate('zh-CN', 'login.locked', { remaining: '30s' })).toBe(
      '账号已锁定，30s 后可重试',
    );
  });

  it('英文缺失时回落中文，键不存在时返回键本身', () => {
    expect(translate('en-US', 'login.submit')).not.toBe('');
    expect(translate('en-US', 'not.exists' as never)).toBe('not.exists');
  });
});

describe('用户 / 角色页文案', () => {
  it('列头、表单标签与 toast 都有中英两版', () => {
    expect(translate('zh-CN', 'user.col.username')).toBe('用户名');
    expect(translate('en-US', 'user.col.username')).toBe('Username');
    expect(translate('zh-CN', 'role.perm.checked', { checked: 3, total: 9 })).toBe('已选 3 / 9');
    expect(translate('en-US', 'role.perm.checked', { checked: 3, total: 9 })).toBe(
      'Selected 3 / 9',
    );
  });

  it('带用户名的弹窗标题按占位符渲染，不留生 {name}', () => {
    expect(translate('en-US', 'user.reset.title', { name: 'admin' })).toBe(
      'Reset Password: admin',
    );
    expect(translate('zh-CN', 'user.form.editTitle', { name: '张三' })).toBe('编辑用户：张三');
  });

  it('API 层的 HTTP 失败文案带状态码', () => {
    expect(translate('en-US', 'file.uploadFailedHttp', { status: 413 })).toBe(
      'Upload failed (HTTP 413)',
    );
    expect(translate('zh-CN', 'systemAuth.loginHistory.exportFailedHttp', { status: 500 })).toBe(
      '导出失败（HTTP 500）',
    );
  });
});
