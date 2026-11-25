// 节日福利（M-P3）：批次 → 发放（全量或指定名单）→ 按人签收 → 关闭。
//
// 发放与签收分两步：发放生成名单并快照标准金额，签收才是「钱到人手里」的凭证。
// 明细抽屉顶部用接口总数做已签/未签对账，不拿当前页条数充数——翻页时对账数字必须稳定。
// 关闭后不可再签收，因此关闭按钮带 Popconfirm 明确终态。

import {
  Button,
  Card,
  Descriptions,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Radio,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import {
  closeUnionWelfare,
  createUnionWelfare,
  issueUnionWelfare,
  pageUnionWelfareItems,
  pageUnionWelfares,
  signUnionWelfareItem,
  updateUnionWelfare,
  type UnionWelfareItemView,
  type UnionWelfareSaveCommand,
  type UnionWelfareView,
} from '../api/party';
import { hasPermission } from '../api/client';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

/** 每页条数 */
const PAGE_SIZE = 10;

/** 状态选项：只存词条键，渲染时现翻 */
const STATUS_OPTIONS: Array<{ value: string; labelKey: MessageKey }> = [
  { value: 'DRAFT', labelKey: 'enum.draft' },
  { value: 'ISSUED', labelKey: 'enum.welfareIssued' },
  { value: 'CLOSED', labelKey: 'enum.welfareClosed' },
];

/** 状态 → 词条键 */
const STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  DRAFT: 'enum.draft',
  ISSUED: 'enum.welfareIssued',
  CLOSED: 'enum.welfareClosed',
};

/** 状态颜色 */
const STATUS_COLOR: Record<string, string> = {
  DRAFT: 'default',
  ISSUED: 'green',
  CLOSED: 'gray',
};

/** 签收状态选项：只存词条键，渲染时现翻 */
const SIGN_OPTIONS: Array<{ value: string; labelKey: MessageKey }> = [
  { value: 'UNSIGNED', labelKey: 'enum.unsigned' },
  { value: 'SIGNED', labelKey: 'enum.signed' },
];

/** 发放表单值 */
interface IssueFormValues {
  scope: 'ALL' | 'PARTIAL';
  memberIds?: string;
}

/**
 * 逗号 / 空格分隔的会员 ID 转数组。
 *
 * @param text 输入文本
 * @returns 会员 ID 数组（去重后）
 */
function parseMemberIds(text?: string): number[] {
  if (!text) {
    return [];
  }
  const ids = text
    .split(/[,，\s]+/)
    .map((part) => Number(part))
    .filter((value) => Number.isFinite(value) && value > 0);
  return Array.from(new Set(ids));
}

/**
 * 格式化时间。
 *
 * @param value 时间文本
 * @returns 展示用时间
 */
function formatTime(value?: string | null): string {
  return value ? dayjs(value).format('YYYY-MM-DD HH:mm') : '—';
}

/** 节日福利页 */
export default function UnionWelfarePage() {
  const { t } = useI18n();
  const [rows, setRows] = useState<UnionWelfareView[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [year, setYear] = useState<number | undefined>();
  const [loading, setLoading] = useState(false);

  const [editing, setEditing] = useState<UnionWelfareView | null>(null);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm<UnionWelfareSaveCommand>();

  const [issueTarget, setIssueTarget] = useState<UnionWelfareView | null>(null);
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueForm] = Form.useForm<IssueFormValues>();
  const issueScope = Form.useWatch('scope', issueForm);

  const [detailTarget, setDetailTarget] = useState<UnionWelfareView | null>(null);
  const [items, setItems] = useState<UnionWelfareItemView[]>([]);
  const [itemsTotal, setItemsTotal] = useState(0);
  const [itemCurrent, setItemCurrent] = useState(1);
  const [signStatus, setSignStatus] = useState<string | undefined>();
  const [itemsLoading, setItemsLoading] = useState(false);
  const [signedTotal, setSignedTotal] = useState(0);
  const [unsignedTotal, setUnsignedTotal] = useState(0);

  const canManage = hasPermission('sys:union:welfare:manage');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageUnionWelfares({
        keyword: keyword || undefined,
        year,
        status,
        current,
        size: PAGE_SIZE,
      });
      setRows(page.records);
      setTotal(Number(page.total));
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('welfare.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [current, keyword, status, t, year]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadItems = useCallback(async () => {
    if (!detailTarget) {
      return;
    }
    setItemsLoading(true);
    try {
      const [page, signed, unsigned] = await Promise.all([
        pageUnionWelfareItems(detailTarget.id, {
          signStatus,
          current: itemCurrent,
          size: PAGE_SIZE,
        }),
        pageUnionWelfareItems(detailTarget.id, { signStatus: 'SIGNED', current: 1, size: 1 }),
        pageUnionWelfareItems(detailTarget.id, { signStatus: 'UNSIGNED', current: 1, size: 1 }),
      ]);
      setItems(page.records);
      setItemsTotal(Number(page.total));
      setSignedTotal(Number(signed.total));
      setUnsignedTotal(Number(unsigned.total));
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('welfare.itemsLoadFailed'));
    } finally {
      setItemsLoading(false);
    }
  }, [detailTarget, itemCurrent, signStatus, t]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ welfareYear: new Date().getFullYear(), standardAmount: 0 });
    setOpen(true);
  };

  const openEdit = (row: UnionWelfareView) => {
    setEditing(row);
    form.setFieldsValue({
      title: row.title,
      welfareYear: row.welfareYear,
      standardAmount: row.standardAmount,
      remark: row.remark ?? undefined,
    });
    setOpen(true);
  };

  const submitEditor = async () => {
    const values = await form.validateFields();
    const payload: UnionWelfareSaveCommand = {
      title: values.title,
      welfareYear: values.welfareYear,
      standardAmount: values.standardAmount,
      remark: values.remark ?? null,
    };
    try {
      if (editing) {
        await updateUnionWelfare(editing.id, payload);
        message.success(t('welfare.updated'));
      } else {
        await createUnionWelfare(payload);
        message.success(t('welfare.created'));
      }
      setOpen(false);
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  };

  const openIssue = (row: UnionWelfareView) => {
    setIssueTarget(row);
    issueForm.resetFields();
    issueForm.setFieldsValue({ scope: 'ALL' });
    setIssueOpen(true);
  };

  const submitIssue = async () => {
    if (!issueTarget) {
      return;
    }
    const values = await issueForm.validateFields();
    const ids = values.scope === 'PARTIAL' ? parseMemberIds(values.memberIds) : [];
    if (values.scope === 'PARTIAL' && ids.length === 0) {
      message.warning(t('welfare.noMemberIds'));
    }
    try {
      const view = await issueUnionWelfare(
        issueTarget.id,
        ids.length > 0 ? { memberIds: ids } : {},
      );
      message.success(
        view.issueCount !== null && view.issueCount !== undefined
          ? t('welfare.issuedCount', { count: view.issueCount })
          : t('welfare.issuedPlain'),
      );
      setIssueOpen(false);
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('welfare.issueFailed'));
    }
  };

  const openDetail = (row: UnionWelfareView) => {
    setItemCurrent(1);
    setSignStatus(undefined);
    setDetailTarget(row);
  };

  const signItem = async (item: UnionWelfareItemView) => {
    try {
      await signUnionWelfareItem(item.id);
      message.success(t('welfare.signedOk', { name: item.memberName }));
      await loadItems();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('welfare.signFailed'));
    }
  };

  const close = async (row: UnionWelfareView) => {
    try {
      await closeUnionWelfare(row.id);
      message.success(t('welfare.closed'));
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('welfare.closeFailed'));
    }
  };

  const columns: ColumnsType<UnionWelfareView> = [
    { title: t('welfare.no'), dataIndex: 'welfareNo', width: 130 },
    { title: t('welfare.name'), dataIndex: 'title', ellipsis: true },
    { title: t('common.year'), dataIndex: 'welfareYear', width: 80 },
    {
      title: t('welfare.standardAmount'),
      dataIndex: 'standardAmount',
      width: 110,
      render: (value: number) => `¥${Number(value ?? 0).toFixed(2)}`,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 90,
      render: (value: string) => {
        const key = STATUS_LABEL_KEYS[value];
        return <Tag color={STATUS_COLOR[value] ?? 'default'}>{key ? t(key) : value}</Tag>;
      },
    },
    {
      title: t('welfare.issueCount'),
      dataIndex: 'issueCount',
      width: 90,
      render: (value?: number | null) =>
        value === null || value === undefined
          ? '—'
          : t('common.peopleCount', { count: value }),
    },
    {
      title: t('welfare.issuedAt'),
      dataIndex: 'issuedAt',
      width: 160,
      render: (value?: string | null) => formatTime(value),
    },
    {
      title: t('common.operation'),
      key: 'actions',
      width: 220,
      render: (_value, row) => (
        <Space size={4} wrap>
          {canManage && row.status === 'DRAFT' ? (
            <>
              <Button type="link" size="small" onClick={() => openEdit(row)}>
                {t('common.edit')}
              </Button>
              <Button type="link" size="small" onClick={() => openIssue(row)}>
                {t('welfare.issue')}
              </Button>
            </>
          ) : null}
          {row.status !== 'DRAFT' ? (
            <Button type="link" size="small" onClick={() => openDetail(row)}>
              {t('welfare.detail')}
            </Button>
          ) : null}
          {canManage && row.status === 'ISSUED' ? (
            <Popconfirm
              title={t('welfare.closeConfirm')}
              onConfirm={() => void close(row)}
            >
              <Button type="link" size="small" danger>
                {t('welfare.close')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  const itemColumns: ColumnsType<UnionWelfareItemView> = [
    { title: t('common.name'), dataIndex: 'memberName', width: 110 },
    { title: t('common.employeeNo'), dataIndex: 'employeeNo', width: 110 },
    {
      title: t('common.amount'),
      dataIndex: 'amount',
      width: 100,
      render: (value: number) => `¥${Number(value ?? 0).toFixed(2)}`,
    },
    {
      title: t('welfare.colSignStatus'),
      dataIndex: 'signStatus',
      width: 100,
      render: (value: string) => (
        <Tag color={value === 'SIGNED' ? 'green' : 'orange'}>
          {value === 'SIGNED' ? t('enum.signed') : t('enum.unsigned')}
        </Tag>
      ),
    },
    {
      title: t('welfare.colSignedAt'),
      dataIndex: 'signedAt',
      width: 160,
      render: (value?: string | null) => formatTime(value),
    },
    {
      title: t('common.operation'),
      key: 'actions',
      width: 90,
      render: (_value, row) =>
        canManage && detailTarget?.status === 'ISSUED' && row.signStatus === 'UNSIGNED' ? (
          <Popconfirm
            title={t('welfare.signConfirm', { name: row.memberName })}
            onConfirm={() => void signItem(row)}
          >
            <Button type="link" size="small">
              {t('welfare.sign')}
            </Button>
          </Popconfirm>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card
        title={t('welfare.title')}
        size="small"
        extra={
          <Space wrap>
            <Input.Search
              allowClear
              placeholder={t('welfare.searchPlaceholder')}
              style={{ width: 200 }}
              onSearch={(value) => {
                setCurrent(1);
                setKeyword(value.trim());
              }}
            />
            <Select
              allowClear
              placeholder={t('common.allStatus')}
              style={{ width: 110 }}
              options={STATUS_OPTIONS.map((item) => ({
                value: item.value,
                label: t(item.labelKey),
              }))}
              value={status}
              onChange={(value) => {
                setCurrent(1);
                setStatus(value);
              }}
            />
            <InputNumber
              placeholder={t('common.year')}
              min={2000}
              max={2100}
              style={{ width: 100 }}
              value={year ?? null}
              onChange={(value) => {
                setCurrent(1);
                setYear(typeof value === 'number' ? value : undefined);
              }}
            />
            {canManage ? (
              <Button type="primary" onClick={openCreate}>
                {t('welfare.create')}
              </Button>
            ) : null}
          </Space>
        }
      >
        <Table
          rowKey="id"
          size="small"
          loading={loading}
          columns={columns}
          dataSource={rows}
          scroll={{ x: 1100 }}
          pagination={{
            current,
            pageSize: PAGE_SIZE,
            total,
            showSizeChanger: false,
            onChange: setCurrent,
          }}
        />
      </Card>

      <Drawer
        title={editing ? t('welfare.editTitle') : t('welfare.newTitle')}
        width={520}
        open={open}
        onClose={() => setOpen(false)}
        extra={
          <Space>
            <Button onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
            <Button type="primary" onClick={() => void submitEditor()}>
              {t('common.save')}
            </Button>
          </Space>
        }
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            name="title"
            label={t('welfare.nameLabel')}
            rules={[{ required: true, message: t('welfare.nameRequired') }]}
          >
            <Input maxLength={128} placeholder={t('welfare.namePlaceholder')} />
          </Form.Item>
          <Form.Item
            name="welfareYear"
            label={t('welfare.yearLabel')}
            rules={[{ required: true, message: t('welfare.yearRequired') }]}
          >
            <InputNumber min={2000} max={2100} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="standardAmount"
            label={t('welfare.standardLabel')}
            rules={[{ required: true, message: t('welfare.standardRequired') }]}
          >
            <InputNumber min={0} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={3} maxLength={255} showCount />
          </Form.Item>
        </Form>
      </Drawer>

      <Modal
        title={t('welfare.issueTitle', { title: issueTarget?.title ?? '' })}
        open={issueOpen}
        onCancel={() => setIssueOpen(false)}
        onOk={() => void submitIssue()}
        okText={t('welfare.issueOk')}
        destroyOnClose
      >
        <Form form={issueForm} layout="vertical" preserve={false}>
          <Form.Item name="scope" label={t('welfare.scope')} rules={[{ required: true }]}>
            <Radio.Group
              options={[
                { value: 'ALL', label: t('welfare.scopeAll') },
                { value: 'PARTIAL', label: t('welfare.scopePartial') },
              ]}
            />
          </Form.Item>
          {issueScope === 'PARTIAL' ? (
            <Form.Item
              name="memberIds"
              label={t('welfare.memberIds')}
              extra={t('welfare.memberIdsExtra')}
            >
              <Input.TextArea rows={3} placeholder={t('welfare.memberIdsPlaceholder')} />
            </Form.Item>
          ) : null}
        </Form>
      </Modal>

      <Drawer
        title={t('welfare.detailTitle', { title: detailTarget?.title ?? '' })}
        width={760}
        open={detailTarget !== null}
        onClose={() => setDetailTarget(null)}
      >
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <Descriptions size="small" column={3}>
            <Descriptions.Item label={t('welfare.no')}>
              {detailTarget?.welfareNo ?? '—'}
            </Descriptions.Item>
            <Descriptions.Item label={t('common.year')}>
              {detailTarget?.welfareYear ?? '—'}
            </Descriptions.Item>
            <Descriptions.Item label={t('welfare.standardAmount')}>
              {detailTarget ? `¥${Number(detailTarget.standardAmount ?? 0).toFixed(2)}` : '—'}
            </Descriptions.Item>
          </Descriptions>
          <Space size={8} wrap>
            <Tag color="green">{t('welfare.signedCount', { count: signedTotal })}</Tag>
            <Tag color="orange">{t('welfare.unsignedCount', { count: unsignedTotal })}</Tag>
            <Typography.Text type="secondary">
              {t('welfare.totalPeople', { count: signedTotal + unsignedTotal })}
            </Typography.Text>
            <Select
              allowClear
              placeholder={t('welfare.signStatusPlaceholder')}
              style={{ width: 140 }}
              options={SIGN_OPTIONS.map((item) => ({
                value: item.value,
                label: t(item.labelKey),
              }))}
              value={signStatus}
              onChange={(value) => {
                setItemCurrent(1);
                setSignStatus(value);
              }}
            />
          </Space>
          <Table
            rowKey="id"
            size="small"
            loading={itemsLoading}
            columns={itemColumns}
            dataSource={items}
            scroll={{ x: 700 }}
            pagination={{
              current: itemCurrent,
              pageSize: PAGE_SIZE,
              total: itemsTotal,
              showSizeChanger: false,
              onChange: setItemCurrent,
            }}
          />
        </Space>
      </Drawer>
    </Space>
  );
}
