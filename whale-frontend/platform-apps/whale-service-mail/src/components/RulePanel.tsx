// 收信规则：条件 + 动作，按优先级从上到下执行，命中第一条即停。
//
// 两个刻意的限制，界面上都要说清楚：
// 1. 规则只改「平台里的归类」，不动服务器上的文件夹。手机客户端或其它 IMAP 客户端
//    看到的仍是原文件夹——这句必须写在页面上，否则用户会以为邮件真的被搬走了。
// 2. 目标文件夹不能选回收站。删信必须是人点的动作，规则静默丢回收站等于「邮件莫名消失」。

import {
  Alert,
  Button,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
  message as toast,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import {
  applyRules,
  listAccounts,
  listFolders,
  listRules,
  removeRule,
  saveRule,
  setRuleEnabled,
  type MailAccount,
  type MailFolder,
  type MailRule,
  type MailRuleSaveCommand,
} from '../api/mail';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';

/** 规则表单值（开关用布尔，提交前再归一） */
interface RuleFormValues extends MailRuleSaveCommand {
  enabled: boolean;
  onlyWithAttachment: boolean;
  actionMarkSeen: boolean;
  actionFlagged: boolean;
}

/**
 * 把多值条件渲染成标签，空条件显示为「不限」。
 *
 * @param value 原始条件
 * @param anyLabel 空条件的文案（由调用方按当前语言传入）
 * @returns 渲染文本
 */
function renderCondition(value: string | null | undefined, anyLabel: string): string {
  if (!value) {
    return anyLabel;
  }
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .join(' / ');
}

/** 规则面板 */
export default function RulePanel() {
  const { t } = useI18n();
  const [accounts, setAccounts] = useState<MailAccount[]>([]);
  const [accountId, setAccountId] = useState<number | undefined>();
  const [folders, setFolders] = useState<MailFolder[]>([]);
  const [rows, setRows] = useState<MailRule[]>([]);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MailRule | null>(null);
  const [form] = Form.useForm<RuleFormValues>();

  const loadAccounts = useCallback(async () => {
    try {
      const list = await listAccounts();
      setAccounts(list);
      setAccountId((prev) => prev ?? list[0]?.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tt('rule.msg.accountLoadFailed'));
    }
  }, []);

  const loadRules = useCallback(async () => {
    if (!accountId) {
      return;
    }
    setLoading(true);
    try {
      const [rules, folderList] = await Promise.all([listRules(accountId), listFolders(accountId)]);
      setRows(rules);
      // 回收站不进下拉：规则不允许把邮件静默丢进回收站，后端也会拒
      setFolders(folderList.filter((item) => item.folderCode !== 'TRASH'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tt('rule.msg.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [accountId]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  useEffect(() => {
    void loadRules();
  }, [loadRules]);

  /** 打开新建 / 编辑弹窗 */
  const openForm = (rule?: MailRule) => {
    setEditing(rule ?? null);
    setOpen(true);
    if (rule) {
      form.setFieldsValue({
        id: rule.id,
        name: rule.name,
        sortNo: rule.sortNo,
        enabled: rule.enabled,
        matchFrom: rule.matchFrom ?? undefined,
        matchSubject: rule.matchSubject ?? undefined,
        matchTo: rule.matchTo ?? undefined,
        onlyWithAttachment: rule.onlyWithAttachment === true,
        actionFolderId: rule.actionFolderId ?? undefined,
        actionMarkSeen: rule.actionMarkSeen === true,
        actionFlagged: rule.actionFlagged === true,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        sortNo: 100,
        enabled: true,
        onlyWithAttachment: false,
        actionMarkSeen: false,
        actionFlagged: false,
      });
    }
  };

  /** 提交表单 */
  const handleSubmit = async () => {
    let values: RuleFormValues;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    try {
      await saveRule({
        ...values,
        accountId,
        actionFolderId: values.actionFolderId ?? undefined,
      });
      toast.success(editing ? t('rule.msg.updated') : t('rule.msg.created'));
      setOpen(false);
      await loadRules();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tt('rule.msg.saveFailed'));
    }
  };

  /** 切换启用状态 */
  const handleToggle = async (rule: MailRule, enabled: boolean) => {
    try {
      await setRuleEnabled(rule.id, enabled);
      setRows((prev) => prev.map((item) => (item.id === rule.id ? { ...item, enabled } : item)));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tt('rule.msg.toggleFailed'));
    }
  };

  /** 删除规则 */
  const handleRemove = async (rule: MailRule) => {
    try {
      await removeRule(rule.id);
      toast.success(tt('rule.msg.deleted'));
      await loadRules();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tt('rule.msg.deleteFailed'));
    }
  };

  /** 回填收件箱存量邮件 */
  const handleApply = async () => {
    setApplying(true);
    try {
      const result = await applyRules(accountId);
      if (result.scanned === 0) {
        toast.info(tt('rule.msg.backfillNoMatch'));
      } else if (result.changed === 0) {
        toast.success(tt('rule.msg.backfillNothing', { scanned: result.scanned }));
      } else {
        toast.success(
          tt('rule.msg.backfillDone', { scanned: result.scanned, changed: result.changed }),
        );
      }
      await loadRules();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tt('rule.msg.backfillFailed'));
    } finally {
      setApplying(false);
    }
  };

  const columns: ColumnsType<MailRule> = [
    {
      title: t('rule.col.order'),
      dataIndex: 'sortNo',
      width: 70,
      render: (value: number) => <Typography.Text type="secondary">{value}</Typography.Text>,
    },
    {
      title: t('rule.col.rule'),
      dataIndex: 'name',
      render: (_, row) => (
        <Space direction="vertical" size={2}>
          <Typography.Text strong>{row.name}</Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {t('rule.cond.from', { value: renderCondition(row.matchFrom, t('rule.any')) })}
            {t('rule.cond.sep')}
            {t('rule.cond.subject', {
              value: renderCondition(row.matchSubject, t('rule.any')),
            })}
          </Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {t('rule.cond.to', { value: renderCondition(row.matchTo, t('rule.any')) })}
            {row.onlyWithAttachment ? t('rule.cond.attachmentOnly') : ''}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: t('rule.col.action'),
      key: 'actions',
      width: 240,
      render: (_, row) => (
        <Space size={4} wrap>
          {row.actionFolderId ? (
            <Tag color="blue">
              {t('rule.action.move', {
                folder: row.actionFolderName ?? t('rule.action.folderOffline'),
              })}
            </Tag>
          ) : null}
          {row.actionMarkSeen ? <Tag>{t('rule.action.markSeen')}</Tag> : null}
          {row.actionFlagged ? <Tag>{t('rule.action.starred')}</Tag> : null}
        </Space>
      ),
    },
    {
      title: t('rule.col.hits'),
      dataIndex: 'hitCount',
      width: 130,
      render: (value: number, row) => (
        <Tooltip
          title={
            row.lastHitTime
              ? t('rule.hits.recent', { time: dayjs(row.lastHitTime).format('YYYY-MM-DD HH:mm') })
              : t('rule.hits.never')
          }
        >
          <span>{t('rule.hits.count', { count: value })}</span>
        </Tooltip>
      ),
    },
    {
      title: t('rule.col.enabled'),
      dataIndex: 'enabled',
      width: 80,
      render: (value: boolean, row) => (
        <Switch
          size="small"
          checked={value}
          onChange={(checked) => void handleToggle(row, checked)}
        />
      ),
    },
    {
      title: t('rule.col.ops'),
      key: 'ops',
      width: 130,
      render: (_, row) => (
        <Space size={4}>
          <Button size="small" type="link" onClick={() => openForm(row)}>
            {t('common.edit')}
          </Button>
          <Popconfirm
            title={t('rule.delete.confirm')}
            okText={t('common.delete')}
            okButtonProps={{ danger: true }}
            cancelText={t('common.cancel')}
            onConfirm={() => handleRemove(row)}
          >
            <Button size="small" type="link" danger>
              {t('common.delete')}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message={t('rule.notice.title')}
        description={<span>{t('rule.notice.desc')}</span>}
      />
      <Space style={{ marginBottom: 16 }} wrap>
        <Select
          style={{ width: 240 }}
          placeholder={t('rule.account.placeholder')}
          value={accountId}
          onChange={(value) => setAccountId(value)}
          options={accounts.map((item) => ({ label: item.email, value: item.id }))}
        />
        <Button type="primary" onClick={() => openForm()}>
          {t('rule.new')}
        </Button>
        <Button loading={applying} onClick={handleApply}>
          {t('rule.backfill')}
        </Button>
      </Space>
      <Table<MailRule>
        rowKey="id"
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={false}
        locale={{
          emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('rule.empty')} />,
        }}
      />
      <Modal
        open={open}
        title={editing ? t('rule.dialog.edit') : t('rule.dialog.new')}
        width={680}
        onCancel={() => setOpen(false)}
        onOk={handleSubmit}
        okText={t('common.save')}
        destroyOnClose
      >
        <Form form={form} layout="vertical" requiredMark={false}>
          <Space style={{ width: '100%' }} size={16}>
            <Form.Item
              name="name"
              label={t('rule.name')}
              style={{ flex: 1 }}
              rules={[{ required: true, message: t('rule.name.required') }]}
            >
              <Input placeholder={t('rule.name.placeholder')} maxLength={64} />
            </Form.Item>
            <Form.Item
              name="sortNo"
              label={t('rule.priority')}
              style={{ width: 130 }}
              tooltip={t('rule.priority.tip')}
            >
              <InputNumber min={1} max={9999} style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {t('rule.cond.hint')}
          </Typography.Text>
          <Form.Item name="matchFrom" label={t('rule.matchFrom')} style={{ marginTop: 8 }}>
            <Input placeholder="finance@example.com, noreply@invoice.com" maxLength={190} />
          </Form.Item>
          <Form.Item name="matchSubject" label={t('rule.matchSubject')}>
            <Input placeholder={t('rule.matchSubject.placeholder')} maxLength={255} />
          </Form.Item>
          <Form.Item name="matchTo" label={t('rule.matchTo')}>
            <Input placeholder="team@example.com" maxLength={190} />
          </Form.Item>
          <Form.Item
            name="onlyWithAttachment"
            label={t('rule.onlyWithAttachment')}
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
          <Form.Item name="actionFolderId" label={t('rule.actionFolder')}>
            <Select
              allowClear
              placeholder={t('rule.actionFolder.placeholder')}
              options={folders.map((item) => ({ label: item.name, value: item.id }))}
            />
          </Form.Item>
          <Space size={32}>
            <Form.Item
              name="actionMarkSeen"
              label={t('rule.actionMarkSeen')}
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>
            <Form.Item name="actionFlagged" label={t('rule.actionFlagged')} valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="enabled" label={t('rule.enabled')} valuePropName="checked">
              <Switch />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
    </>
  );
}
