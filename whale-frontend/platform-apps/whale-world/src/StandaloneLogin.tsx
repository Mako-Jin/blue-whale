// 3D 独立登录页：不经过 2D 基座，直接在本应用内完成登录/注册
//
// 未登录时由 StandaloneRoot 渲染；登录成功后挂载 3D 世界。

import { useCallback, useEffect, useState } from 'react';
import { Alert, App as AntdApp, Button, Card, Form, Input, Segmented } from 'antd';
import { getUiLanguage, subscribeUiLanguage, type WorldLanguage } from './world/uiLang';
import {
  worldLogin,
  worldRegister,
  worldRegistrationCaptcha,
  worldRegistrationPolicy,
  type WorldCaptchaChallenge,
  type WorldRegistrationPolicy,
} from './worldAuth';
import { platformEntryUrl } from './platformEntry';

interface StandaloneLoginProps {
  /** 登录成功回调：由外层切换到 3D 世界 */
  onSignedIn: () => void;
}

interface AuthFormValues {
  tenantCode?: string;
  username: string;
  password: string;
  nickname?: string;
  confirm?: string;
  captchaAnswer?: string;
}

type Mode = 'login' | 'register';

/** 登录页中英文案（与城内 UI 语言共用同一偏好） */
const TEXT = {
  'zh-CN': {
    brand: '蓝鲸城',
    brandSub: 'BlueWhale City · Digital Realm',
    loginTab: '登录',
    registerTab: '注册',
    tenant: '租户编码（默认 default）',
    username: '用户名',
    nickname: '昵称（可选）',
    password: '密码',
    confirm: '确认密码',
    login: '入城',
    register: '注册账号',
    loginSuccess: '登录成功，正在入城…',
    registerSuccess: '注册成功，请使用新账号登录',
    mismatch: '两次输入的密码不一致',
    disabled: '当前租户未开放自助注册，请联系管理员添加账号',
    captcha: '验证码答案',
    captchaRefresh: '换一题',
    captchaLoadFailed: '验证码加载失败，请点击「换一题」重试',
    failed: '登录失败，请稍后重试',
  },
  'en-US': {
    brand: 'BlueWhale City',
    brandSub: 'Digital Realm',
    loginTab: 'Sign in',
    registerTab: 'Register',
    tenant: 'Tenant code (default: default)',
    username: 'Username',
    nickname: 'Nickname (optional)',
    password: 'Password',
    confirm: 'Confirm password',
    login: 'Enter city',
    register: 'Create account',
    loginSuccess: 'Signed in, entering the city…',
    registerSuccess: 'Registered successfully, please sign in',
    mismatch: 'Passwords do not match',
    disabled: 'Self-registration is disabled for this tenant. Please contact your administrator.',
    captcha: 'Captcha answer',
    captchaRefresh: 'New question',
    captchaLoadFailed: 'Failed to load captcha, please click "New question" to retry',
    failed: 'Sign-in failed, please try again later',
  },
} as const;

export function StandaloneLogin({ onSignedIn }: StandaloneLoginProps) {
  const { message } = AntdApp.useApp();
  const [language, setLanguage] = useState<WorldLanguage>(getUiLanguage);
  const t = TEXT[language];
  const [mode, setMode] = useState<Mode>('login');
  const [policy, setPolicy] = useState<WorldRegistrationPolicy | null>(null);
  const [captcha, setCaptcha] = useState<WorldCaptchaChallenge | null>(null);
  const [captchaLoading, setCaptchaLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form] = Form.useForm<AuthFormValues>();
  const watchedTenantCode = Form.useWatch('tenantCode', form);

  useEffect(() => subscribeUiLanguage((next) => setLanguage(next)), []);

  // 租户编码变化后查询注册开关（失败按关闭处理，注册提交仍由后端兜底）
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      worldRegistrationPolicy(watchedTenantCode?.trim() || undefined)
        .then((next) => {
          if (!cancelled) {
            setPolicy(next);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setPolicy(null);
          }
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [watchedTenantCode]);

  const registrationEnabled = policy?.selfRegisterEnabled === true;
  const captchaEnabled = mode === 'register' && policy?.captchaEnabled === true;

  /** 拉取一道新验证码；失败时清空，由提交前的必填校验兜底 */
  const loadCaptcha = useCallback(async () => {
    setCaptchaLoading(true);
    try {
      setCaptcha(await worldRegistrationCaptcha());
    } catch {
      setCaptcha(null);
    } finally {
      setCaptchaLoading(false);
    }
  }, []);

  // 进入注册态且租户开启验证码时拉题，离开注册态则清空
  useEffect(() => {
    if (captchaEnabled) {
      void loadCaptcha();
    } else {
      setCaptcha(null);
    }
  }, [captchaEnabled, loadCaptcha]);

  // 开关关闭时强制回到登录态，避免停留在不可提交的注册表单
  useEffect(() => {
    if (mode === 'register' && policy !== null && !registrationEnabled) {
      setMode('login');
    }
  }, [mode, policy, registrationEnabled]);

  const handleSubmit = async (values: AuthFormValues) => {
    setError(null);
    if (mode === 'register' && values.password !== values.confirm) {
      setError(t.mismatch);
      return;
    }
    if (mode === 'register' && captchaEnabled && !captcha) {
      setError(t.captchaLoadFailed);
      return;
    }
    setLoading(true);
    try {
      if (mode === 'register') {
        await worldRegister({
          tenantCode: values.tenantCode,
          username: values.username.trim(),
          password: values.password,
          nickname: values.nickname,
          captchaId: captchaEnabled ? captcha?.captchaId : undefined,
          captchaAnswer: captchaEnabled ? values.captchaAnswer?.trim() : undefined,
        });
        message.success(t.registerSuccess);
        setMode('login');
        form.setFieldsValue({ password: '', confirm: '', nickname: '', captchaAnswer: '' });
        return;
      }
      await worldLogin(values.username.trim(), values.password, values.tenantCode);
      message.success(t.loginSuccess);
      onSignedIn();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.failed);
      // 验证码一次性：失败后刷新，避免用户拿旧题反复重试
      if (mode === 'register' && captchaEnabled) {
        form.setFieldValue('captchaAnswer', '');
        void loadCaptcha();
      }
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (next: Mode) => {
    setError(null);
    setMode(next);
    form.setFieldsValue({ password: '', confirm: '', captchaAnswer: '' });
  };

  return (
    <div className="bww-login-page">
      <div className="bww-login-glow" />
      <Card className="bww-login-card" bordered={false}>
        <div className="bww-login-brand">
          <div className="bww-login-seal">鲸</div>
          <div>
            <h1>{t.brand}</h1>
            <p>{t.brandSub}</p>
          </div>
        </div>

        {registrationEnabled ? (
          <Segmented<Mode>
            block
            className="bww-login-tabs"
            value={mode}
            onChange={(value) => switchMode(value)}
            options={[
              { label: t.loginTab, value: 'login' },
              { label: t.registerTab, value: 'register' },
            ]}
          />
        ) : null}

        {mode === 'register' && policy !== null && !registrationEnabled ? (
          <Alert type="warning" showIcon style={{ marginBottom: 16 }} message={t.disabled} />
        ) : null}
        {error ? (
          <Alert type="error" showIcon style={{ marginBottom: 16 }} message={error} />
        ) : null}

        <Form<AuthFormValues>
          form={form}
          layout="vertical"
          initialValues={{ tenantCode: 'default' }}
          onFinish={(values) => void handleSubmit(values)}
          requiredMark={false}
          size="large"
        >
          <Form.Item name="tenantCode">
            <Input placeholder={t.tenant} autoComplete="organization" />
          </Form.Item>
          <Form.Item name="username" rules={[{ required: true, message: t.username }]}>
            <Input placeholder={t.username} autoComplete="username" />
          </Form.Item>
          {mode === 'register' ? (
            <Form.Item name="nickname">
              <Input placeholder={t.nickname} autoComplete="nickname" />
            </Form.Item>
          ) : null}
          <Form.Item
            name="password"
            rules={[
              { required: true, message: t.password },
              { min: 6, message: t.password },
            ]}
          >
            <Input.Password
              placeholder={t.password}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            />
          </Form.Item>
          {mode === 'register' ? (
            <Form.Item
              name="confirm"
              dependencies={['password']}
              rules={[
                { required: true, message: t.confirm },
                ({ getFieldValue }) => ({
                  validator: (_rule, value: string) => {
                    if (!value || getFieldValue('password') === value) {
                      return Promise.resolve();
                    }
                    return Promise.reject(new Error(t.mismatch));
                  },
                }),
              ]}
            >
              <Input.Password placeholder={t.confirm} autoComplete="new-password" />
            </Form.Item>
          ) : null}
          {mode === 'register' && captchaEnabled ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <span style={{ fontFamily: 'monospace', fontSize: 16 }}>
                  {captcha?.question ?? '—'}
                </span>
                <Button
                  type="link"
                  size="small"
                  loading={captchaLoading}
                  onClick={() => void loadCaptcha()}
                >
                  {t.captchaRefresh}
                </Button>
              </div>
              <Form.Item
                name="captchaAnswer"
                rules={[{ required: true, message: t.captcha }]}
              >
                <Input placeholder={t.captcha} autoComplete="off" inputMode="numeric" />
              </Form.Item>
            </>
          ) : null}
          <Form.Item style={{ marginBottom: 0 }}>
            <Button type="primary" htmlType="submit" block loading={loading}>
              {mode === 'register' ? t.register : t.login}
            </Button>
          </Form.Item>
          <Button type="link" block onClick={() => window.location.assign(platformEntryUrl())}>
            {language === 'en-US' ? 'Back to workspace' : '返回工作台'}
          </Button>
        </Form>
      </Card>
    </div>
  );
}
