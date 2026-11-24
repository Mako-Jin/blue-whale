// 外框与登录页：品牌名、退出登录、登录表单。

import { defineMessages } from '@bluewhale/whale-common-i18n';

/** 外框与登录文案 */
export const shellMessages = defineMessages(
  {
    'shell.brand': '蓝鲸知识助手',
    'shell.brand.short': '知识助手',
    'shell.logout': '退出登录',
    'shell.loggedOut': '已退出登录',
    'login.subtitle': '平台与项目知识问答 · 统一身份认证',
    'login.tenant.placeholder': '租户编码（默认 default）',
    'login.username.placeholder': '用户名（admin）',
    'login.username.required': '请输入用户名',
    'login.password.placeholder': '密码（123456）',
    'login.password.required': '请输入密码',
    'login.submit': '登录',
    'login.locked': '账号已锁定，{time} 后可重试',
    'login.lockedButton': '已锁定，{time} 后可重试',
    'login.success': '登录成功',
    'login.failed': '登录失败，请稍后重试',
    'login.passwordChanged': '密码修改成功，请使用新密码重新登录',
  },
  {
    'shell.brand': 'Whale Knowledge Agent',
    'shell.brand.short': 'Knowledge Agent',
    'shell.logout': 'Sign out',
    'shell.loggedOut': 'Signed out',
    'login.subtitle': 'Platform & project Q&A · Unified sign-in',
    'login.tenant.placeholder': 'Tenant code (default: default)',
    'login.username.placeholder': 'Username (admin)',
    'login.username.required': 'Please enter the username',
    'login.password.placeholder': 'Password',
    'login.password.required': 'Please enter the password',
    'login.submit': 'Sign in',
    'login.locked': 'Account locked, retry in {time}',
    'login.lockedButton': 'Locked, retry in {time}',
    'login.success': 'Signed in',
    'login.failed': 'Sign-in failed, please retry later',
    'login.passwordChanged': 'Password changed, please sign in with the new password',
  },
);
