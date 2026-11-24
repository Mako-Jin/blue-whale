// 登录页：表单标签、错误兜底与锁定倒计时。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const loginMessages = defineMessages(
  {
    'login.success': '登录成功',
    'login.failed': '登录失败，请稍后重试',
    'login.passwordChanged': '密码修改成功，请使用新密码重新登录',
    'login.tagline': '自由画布流程设计 · 统一身份认证',
    'login.lockedAlert': '账号已锁定，{seconds} 后可重试',
    'login.lockedButton': '已锁定，{seconds} 后可重试',
    'login.tenantPlaceholder': '租户编码（默认 default）',
    'login.usernamePlaceholder': '用户名（admin）',
    'login.passwordPlaceholder': '密码（123456）',
    'login.usernameRequired': '请输入用户名',
    'login.passwordRequired': '请输入密码',
    'login.submit': '登录',
  },
  {
    'login.success': 'Signed in',
    'login.failed': 'Sign-in failed. Try again later.',
    'login.passwordChanged': 'Password changed. Sign in again with the new password.',
    'login.tagline': 'Free-form process design · Unified identity',
    'login.lockedAlert': 'Account locked. Try again in {seconds}.',
    'login.lockedButton': 'Locked ({seconds})',
    'login.tenantPlaceholder': 'Tenant code (default: default)',
    'login.usernamePlaceholder': 'Username (admin)',
    'login.passwordPlaceholder': 'Password (123456)',
    'login.usernameRequired': 'Enter your username',
    'login.passwordRequired': 'Enter your password',
    'login.submit': 'Sign in',
  },
);
