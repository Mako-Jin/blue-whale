// 登录页文案：品牌、字段占位、校验提示、锁定倒计时、改密成功提示。

import { defineMessages } from '@bluewhale/whale-common-i18n';

/** 登录页文案 */
export const loginMessages = defineMessages(
  {
    'login.subtitle': '统一身份认证',
    'login.tenant.placeholder': '租户编码（默认 default）',
    'login.username.placeholder': '请输入用户名',
    'login.username.required': '请输入用户名',
    'login.password.placeholder': '请输入密码',
    'login.password.required': '请输入密码',
    'login.submit': '登录',
    'login.locked.alert': '账号已锁定，{time} 后可重试',
    'login.locked.submit': '已锁定，{time} 后可重试',
    'login.success': '登录成功',
    'login.failed': '登录失败，请稍后重试',
    'login.passwordChanged': '密码修改成功，请使用新密码重新登录',
  },
  {
    'login.subtitle': 'Unified sign-in',
    'login.tenant.placeholder': 'Tenant code (default: default)',
    'login.username.placeholder': 'Username',
    'login.username.required': 'Please enter your username',
    'login.password.placeholder': 'Password',
    'login.password.required': 'Please enter your password',
    'login.submit': 'Sign in',
    'login.locked.alert': 'Account locked, retry in {time}',
    'login.locked.submit': 'Locked, retry in {time}',
    'login.success': 'Signed in',
    'login.failed': 'Sign-in failed, please try again later',
    'login.passwordChanged': 'Password changed, please sign in with the new one',
  },
);
