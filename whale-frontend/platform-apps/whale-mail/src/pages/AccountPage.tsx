// 邮箱账号设置：绑定 / 编辑 / 解绑 / 单账号同步。
//
// 关键约束：**页面不收集邮箱密码**。表里只存「凭据引用」(`secretRef`)，
// 也就是配置中心 / 环境变量里的键名，真实值由部署侧注入。
// 若在页面里输入密码，密码就会经过浏览器与后端日志、并在库里留下密文，
// 轮换时还得改数据库——这条线一开始就不能开。

import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
  Typography,
  message as toast,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import {
  createAccount,
  listAccounts,
  removeAccount,
  syncAccount,
  updateAccount,
  type MailAccount,
  type MailAccountSaveCommand,
} from '../api/mail';
import RulePanel from '../components/RulePanel';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';

/** 账号表单值 */
type AccountFormValues = MailAccountSaveCommand;

/** 账号设置页 */
export default function AccountPage() {
  const { t } = useI18n();
  const [rows, setRows] = useState<MailAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncingId, setSyncingId] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MailAccount | null>(null);
  const [form] = Form.useForm<AccountFormValues>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await listAccounts());
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tt('account.msg.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** 打开新建 / 编辑弹窗 */
  const openForm = (account?: MailAccount) => {
    setEditing(account ?? null);
    setOpen(true);
    if (account) {
      form.setFieldsValue({
        email: account.email,
        displayName: account.displayName ?? undefined,
        accountType: account.accountType ?? 'PERSONAL',
        imapHost: account.imapHost ?? undefined,
        imapPort: account.imapPort ?? undefined,
        smtpHost: account.smtpHost ?? undefined,
        smtpPort: account.smtpPort ?? undefined,
        syncEnabled: account.syncEnabled === 1,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ accountType: 'PERSONAL', syncEnabled: true });
    }
  };

  /** 提交表单 */
  const handleSubmit = async () => {
    let values: AccountFormValues;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    try {
      if (editing) {
        await updateAccount(editing.id, values);
        toast.success(tt('account.msg.updated'));
      } else {
        await createAccount(values);
        toast.success(tt('account.msg.bound'));
      }
      setOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tt('account.msg.saveFailed'));
    }
  };

  /** 解绑账号 */
  const handleRemove = async (account: MailAccount) => {
    try {
      await removeAccount(account.id);
      toast.success(tt('account.msg.unbound'));
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tt('account.msg.unbindFailed'));
    }
  };

  /** 单账号手动同步 */
  const handleSync = async (account: MailAccount) => {
    setSyncingId(account.id);
    try {
      const added = await syncAccount(account.id);
      toast.success(
        added > 0 ? t('account.msg.syncDone', { count: added }) : t('account.msg.syncNoNew'),
      );
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tt('account.msg.syncFailed'));
    } finally {
      setSyncingId(null);
    }
  };

  const columns: ColumnsType<MailAccount> = [
    {
      title: t('account.col.email'),
      dataIndex: 'email',
      render: (_, row) => (
        <Space direction="vertical" size={0}>
          <Typography.Text strong>{row.email}</Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {row.displayName || t('account.displayName.missing')}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: t('account.col.endpoint'),
      dataIndex: 'imapHost',
      render: (_, row) => (
        <Space direction="vertical" size={0}>
          <Typography.Text style={{ fontSize: 12 }}>
            IMAP {row.imapHost || '-'}:{row.imapPort ?? '-'}
          </Typography.Text>
          <Typography.Text style={{ fontSize: 12 }}>
            SMTP {row.smtpHost || '-'}:{row.smtpPort ?? '-'}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: t('account.col.type'),
      dataIndex: 'accountType',
      width: 90,
      render: (value: string | null) =>
        value === 'SHARED' ? (
          <Tag color="blue">{t('account.type.shared')}</Tag>
        ) : (
          <Tag>{t('account.type.personal')}</Tag>
        ),
    },
    {
      title: t('account.col.sync'),
      dataIndex: 'syncEnabled',
      width: 100,
      render: (value: number | null) =>
        value === 1 ? (
          <Tag color="green">{t('account.sync.on')}</Tag>
        ) : (
          <Tag color="default">{t('account.sync.off')}</Tag>
        ),
    },
    {
      title: t('account.col.lastSync'),
      dataIndex: 'lastSyncTime',
      width: 170,
      render: (value: string | null) =>
        value ? (
          dayjs(value).format('YYYY-MM-DD HH:mm')
        ) : (
          <Typography.Text type="secondary">{t('account.sync.never')}</Typography.Text>
        ),
    },
    {
      title: t('account.col.ops'),
      key: 'actions',
      width: 200,
      render: (_, row) => (
        <Space size={4}>
          <Button size="small" type="link" onClick={() => openForm(row)}>
            {t('common.edit')}
          </Button>
          <Button
            size="small"
            type="link"
            loading={syncingId === row.id}
            onClick={() => handleSync(row)}
          >
            {t('account.sync.action')}
          </Button>
          <Popconfirm
            title={t('account.unbind.confirm')}
            okText={t('account.unbind')}
            okButtonProps={{ danger: true }}
            cancelText={t('common.cancel')}
            onConfirm={() => handleRemove(row)}
          >
            <Button size="small" type="link" danger>
              {t('account.unbind')}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ width: '100%', overflow: 'auto' }}>
      <Tabs
        items={[
          {
            key: 'account',
            label: t('account.tab.account'),
            children: (
              <Card
                title={t('account.tab.account')}
                extra={
                  <Button type="primary" onClick={() => openForm()}>
                    {t('account.bind')}
                  </Button>
                }
                style={{ borderRadius: 8 }}
              >
                <Alert
                  type="info"
                  showIcon
                  style={{ marginBottom: 16 }}
                  message={t('account.notice.title')}
                  description={
                    <span>
                      {t('account.notice.before')}
                      <Typography.Text code>mail.credential.zhangsan</Typography.Text>
                      {t('account.notice.after')}
                    </span>
                  }
                />
                <Table<MailAccount>
                  rowKey="id"
                  size="middle"
                  loading={loading}
                  columns={columns}
                  dataSource={rows}
                  pagination={false}
                  locale={{ emptyText: t('account.empty') }}
                />
              </Card>
            ),
          },
          { key: 'rule', label: t('account.tab.rule'), children: <RulePanel /> },
        ]}
      />

      <Modal
        open={open}
        title={editing ? t('account.dialog.edit') : t('account.dialog.bind')}
        width={640}
        onCancel={() => setOpen(false)}
        onOk={handleSubmit}
        okText={editing ? t('common.save') : t('account.okBind')}
        destroyOnClose
      >
        <Form form={form} layout="vertical" requiredMark={false}>
          <Form.Item
            name="email"
            label={t('account.email')}
            rules={[
              { required: true, message: t('account.email.required') },
              { type: 'email', message: t('account.email.invalid') },
            ]}
          >
            <Input placeholder="zhangsan@example.com" maxLength={190} />
          </Form.Item>
          <Space style={{ width: '100%' }} size={16}>
            <Form.Item name="displayName" label={t('account.displayName')} style={{ flex: 1 }}>
              <Input placeholder={t('account.displayName.placeholder')} maxLength={96} />
            </Form.Item>
            <Form.Item name="accountType" label={t('account.accountType')} style={{ width: 160 }}>
              <Input placeholder="PERSONAL / SHARED" maxLength={16} />
            </Form.Item>
          </Space>
          <Form.Item
            name="secretRef"
            label={t('account.credential')}
            tooltip={t('account.credential.tip')}
            rules={[{ required: !editing, message: t('account.credential.required') }]}
          >
            <Input placeholder="mail.credential.zhangsan" maxLength={190} />
          </Form.Item>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {t('account.endpoint.hint')}
          </Typography.Text>
          <Space style={{ width: '100%', marginTop: 8 }} size={16}>
            <Form.Item name="imapHost" label={t('account.imapHost')} style={{ flex: 1 }}>
              <Input placeholder="imap.example.com" maxLength={128} />
            </Form.Item>
            <Form.Item name="imapPort" label={t('account.imapPort')} style={{ width: 140 }}>
              <InputNumber min={1} max={65535} style={{ width: '100%' }} placeholder="993" />
            </Form.Item>
            <Form.Item
              name="imapSsl"
              label="IMAP SSL"
              valuePropName="checked"
              style={{ width: 100 }}
            >
              <Switch />
            </Form.Item>
          </Space>
          <Space style={{ width: '100%' }} size={16}>
            <Form.Item name="smtpHost" label={t('account.smtpHost')} style={{ flex: 1 }}>
              <Input placeholder="smtp.example.com" maxLength={128} />
            </Form.Item>
            <Form.Item name="smtpPort" label={t('account.smtpPort')} style={{ width: 140 }}>
              <InputNumber min={1} max={65535} style={{ width: '100%' }} placeholder="465" />
            </Form.Item>
            <Form.Item
              name="smtpSsl"
              label="SMTP SSL"
              valuePropName="checked"
              style={{ width: 100 }}
            >
              <Switch />
            </Form.Item>
          </Space>
          <Form.Item name="syncEnabled" label={t('account.syncEnabled')} valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
