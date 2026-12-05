// 注册页（登录前）：租户开放自助注册时才允许创建账号
//
// 开关由后端 /auth/v1/register/policy 返回；加载失败时不禁用表单，
// 最终由注册接口按同一开关二次校验，避免前端状态陈旧造成误判。

import { useEffect, useState } from 'react';
import { Alert, App, Button, Card, Form, Input } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../i18n';
import { getRegistrationPolicy, register, type RegistrationPolicy } from '../api/auth';

interface RegisterFormValues {
  tenantCode?: string;
  username: string;
  nickname?: string;
  password: string;
  confirm: string;
}

export default function RegisterPage() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [form] = Form.useForm<RegisterFormValues>();
  const tenantCode = Form.useWatch('tenantCode', form);
  const [policy, setPolicy] = useState<RegistrationPolicy | null>(null);
  const [loading, setLoading] = useState(false);

  // 租户编码变化后 300ms 查询注册开关，避免逐字符请求
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      getRegistrationPolicy(tenantCode?.trim() || undefined)
        .then((data) => {
          if (!cancelled) {
            setPolicy(data);
          }
        })
        .catch(() => {
          // 查询失败不阻断提交，由注册接口兜底
          if (!cancelled) {
            setPolicy(null);
          }
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [tenantCode]);

  const handleFinish = async (values: RegisterFormValues) => {
    if (values.password !== values.confirm) {
      message.error(t('register.passwordMismatch'));
      return;
    }
    setLoading(true);
    try {
      await register({
        tenantCode: values.tenantCode?.trim() || undefined,
        username: values.username.trim(),
        password: values.password,
        nickname: values.nickname?.trim() || undefined,
      });
      message.success(t('register.success'));
      navigate('/login', { replace: true });
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('login.failed'));
    } finally {
      setLoading(false);
    }
  };

  const registrationDisabled = policy !== null && !policy.selfRegisterEnabled;

  return (
    <div className="login-page">
      <Card className="login-card">
        <div className="login-header">
          <div className="login-logo-mark">B</div>
          <h1>{t('register.title')}</h1>
          <p>{t('register.subtitle')}</p>
        </div>
        {registrationDisabled ? (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 16 }}
            message={t('register.disabled')}
          />
        ) : null}
        <Form<RegisterFormValues>
          form={form}
          onFinish={handleFinish}
          initialValues={{ tenantCode: 'default' }}
          size="large"
        >
          <Form.Item name="tenantCode">
            <Input placeholder={t('login.tenantPlaceholder')} autoComplete="organization" />
          </Form.Item>
          <Form.Item
            name="username"
            rules={[{ required: true, message: t('register.usernamePlaceholder') }]}
          >
            <Input placeholder={t('register.usernamePlaceholder')} autoComplete="username" />
          </Form.Item>
          <Form.Item name="nickname">
            <Input placeholder={t('register.nicknamePlaceholder')} autoComplete="nickname" />
          </Form.Item>
          <Form.Item
            name="password"
            rules={[
              { required: true, message: t('register.passwordPlaceholder') },
              { min: 6, message: t('register.passwordPlaceholder') },
            ]}
          >
            <Input.Password
              placeholder={t('register.passwordPlaceholder')}
              autoComplete="new-password"
            />
          </Form.Item>
          <Form.Item
            name="confirm"
            dependencies={['password']}
            rules={[
              { required: true, message: t('register.confirmPlaceholder') },
              ({ getFieldValue }) => ({
                validator: (_rule, value: string) => {
                  if (!value || getFieldValue('password') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error(t('register.passwordMismatch')));
                },
              }),
            ]}
          >
            <Input.Password
              placeholder={t('register.confirmPlaceholder')}
              autoComplete="new-password"
            />
          </Form.Item>
          <Form.Item style={{ marginBottom: 8 }}>
            <Button
              type="primary"
              htmlType="submit"
              block
              loading={loading}
              disabled={registrationDisabled}
            >
              {t('register.submit')}
            </Button>
          </Form.Item>
          <Button type="link" block onClick={() => navigate('/login')}>
            {t('register.backToLogin')}
          </Button>
        </Form>
      </Card>
    </div>
  );
}
