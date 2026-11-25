// 工会活动（M-P3）：管理端「草稿 → 发布 → 结束 / 取消」+ 员工端活动园地报名。
//
// 管理端与园地放同一页的两个 Tab：工会管理员既管排期又要看报名名单，
// 普通员工只需要园地；园地接口只返回 PUBLISHED，草稿不会提前泄露。
// 取消报名由后端按「恢复同一行」处理，前端只负责刷新，避免重复报名产生多条记录。

import {
  Button,
  Card,
  DatePicker,
  Drawer,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { type Dayjs } from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import {
  cancelUnionActivity,
  cancelUnionActivitySignup,
  closeUnionActivity,
  createUnionActivity,
  pageMyUnionActivities,
  pageUnionActivities,
  pageUnionActivityPortal,
  pageUnionActivitySignups,
  publishUnionActivity,
  signupUnionActivity,
  updateUnionActivity,
  type UnionActivitySaveCommand,
  type UnionActivityView,
  type UnionSignupView,
} from '../api/party';
import { hasPermission } from '../api/client';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

/** 每页条数 */
const PAGE_SIZE = 10;

/** 活动状态选项：只存词条键，渲染时现翻 */
const STATUS_OPTIONS: Array<{ value: string; labelKey: MessageKey }> = [
  { value: 'DRAFT', labelKey: 'enum.draft' },
  { value: 'PUBLISHED', labelKey: 'enum.published' },
  { value: 'CLOSED', labelKey: 'enum.activityEnded' },
  { value: 'CANCELLED', labelKey: 'enum.cancelled' },
];

/** 状态 → 词条键 */
const STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  DRAFT: 'enum.draft',
  PUBLISHED: 'enum.published',
  CLOSED: 'enum.activityEnded',
  CANCELLED: 'enum.cancelled',
};

/** 状态颜色 */
const STATUS_COLOR: Record<string, string> = {
  DRAFT: 'default',
  PUBLISHED: 'green',
  CLOSED: 'gray',
  CANCELLED: 'red',
};

/** 表单值：时间字段在表单里是 Dayjs */
type UnionActivityFormValues = Omit<UnionActivitySaveCommand, 'startTime' | 'endTime'> & {
  startTime?: Dayjs;
  endTime?: Dayjs;
};

/**
 * 格式化活动时间。
 *
 * @param value 时间文本
 * @returns 展示用时间
 */
function formatTime(value?: string | null): string {
  return value ? dayjs(value).format('YYYY-MM-DD HH:mm') : '—';
}

/** 工会活动页 */
export default function UnionActivityPage() {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState(
    hasPermission('sys:union:activity:list') ? 'manage' : 'portal',
  );

  const [rows, setRows] = useState<UnionActivityView[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  const [editing, setEditing] = useState<UnionActivityView | null>(null);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm<UnionActivityFormValues>();

  const [signupTarget, setSignupTarget] = useState<UnionActivityView | null>(null);
  const [signups, setSignups] = useState<UnionSignupView[]>([]);
  const [signupTotal, setSignupTotal] = useState(0);
  const [signupCurrent, setSignupCurrent] = useState(1);
  const [signupLoading, setSignupLoading] = useState(false);

  const [portalRows, setPortalRows] = useState<UnionActivityView[]>([]);
  const [portalTotal, setPortalTotal] = useState(0);
  const [portalCurrent, setPortalCurrent] = useState(1);
  const [portalKeyword, setPortalKeyword] = useState('');
  const [portalLoading, setPortalLoading] = useState(false);

  const [myOpen, setMyOpen] = useState(false);
  const [myRows, setMyRows] = useState<UnionSignupView[]>([]);
  const [myTotal, setMyTotal] = useState(0);
  const [myCurrent, setMyCurrent] = useState(1);
  const [myLoading, setMyLoading] = useState(false);

  const canManage = hasPermission('sys:union:activity:manage');
  const canList = hasPermission('sys:union:activity:list');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageUnionActivities({
        keyword: keyword || undefined,
        status,
        current,
        size: PAGE_SIZE,
      });
      setRows(page.records);
      setTotal(Number(page.total));
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('unionActivity.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [current, keyword, status, t]);

  const loadPortal = useCallback(async () => {
    setPortalLoading(true);
    try {
      const page = await pageUnionActivityPortal({
        keyword: portalKeyword || undefined,
        current: portalCurrent,
        size: PAGE_SIZE,
      });
      setPortalRows(page.records);
      setPortalTotal(Number(page.total));
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('unionActivity.portalLoadFailed'));
    } finally {
      setPortalLoading(false);
    }
  }, [portalCurrent, portalKeyword, t]);

  const loadSignups = useCallback(async () => {
    if (!signupTarget) {
      return;
    }
    setSignupLoading(true);
    try {
      const page = await pageUnionActivitySignups(signupTarget.id, {
        current: signupCurrent,
        size: PAGE_SIZE,
      });
      setSignups(page.records);
      setSignupTotal(Number(page.total));
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('unionActivity.signupsLoadFailed'));
    } finally {
      setSignupLoading(false);
    }
  }, [signupCurrent, signupTarget, t]);

  const loadMy = useCallback(async () => {
    setMyLoading(true);
    try {
      const page = await pageMyUnionActivities({ current: myCurrent, size: PAGE_SIZE });
      setMyRows(page.records);
      setMyTotal(Number(page.total));
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('unionActivity.myLoadFailed'));
    } finally {
      setMyLoading(false);
    }
  }, [myCurrent, t]);

  useEffect(() => {
    if (activeTab === 'manage') {
      void load();
    }
  }, [activeTab, load]);

  useEffect(() => {
    if (activeTab === 'portal') {
      void loadPortal();
    }
  }, [activeTab, loadPortal]);

  useEffect(() => {
    void loadSignups();
  }, [loadSignups]);

  useEffect(() => {
    if (myOpen) {
      void loadMy();
    }
  }, [loadMy, myOpen]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ quota: 0 });
    setOpen(true);
  };

  const openEdit = (row: UnionActivityView) => {
    setEditing(row);
    form.setFieldsValue({
      title: row.title,
      activityType: row.activityType ?? undefined,
      startTime: dayjs(row.startTime),
      endTime: dayjs(row.endTime),
      location: row.location ?? undefined,
      quota: row.quota,
      remark: row.remark ?? undefined,
    });
    setOpen(true);
  };

  const submitEditor = async () => {
    const values = await form.validateFields();
    const payload: UnionActivitySaveCommand = {
      title: values.title,
      activityType: values.activityType ?? null,
      startTime: values.startTime ? values.startTime.format('YYYY-MM-DDTHH:mm:ss') : '',
      endTime: values.endTime ? values.endTime.format('YYYY-MM-DDTHH:mm:ss') : '',
      location: values.location ?? null,
      quota: values.quota ?? null,
      remark: values.remark ?? null,
    };
    try {
      if (editing) {
        await updateUnionActivity(editing.id, payload);
        message.success(t('unionActivity.updated'));
      } else {
        await createUnionActivity(payload);
        message.success(t('unionActivity.created'));
      }
      setOpen(false);
      await load();
      await loadPortal();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  };

  const publish = async (row: UnionActivityView) => {
    try {
      await publishUnionActivity(row.id);
      message.success(t('unionActivity.published'));
      await load();
      await loadPortal();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('unionActivity.publishFailed'));
    }
  };

  const close = async (row: UnionActivityView) => {
    try {
      await closeUnionActivity(row.id);
      message.success(t('unionActivity.closed'));
      await load();
      await loadPortal();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('unionActivity.closeFailed'));
    }
  };

  const cancel = async (row: UnionActivityView) => {
    try {
      await cancelUnionActivity(row.id);
      message.success(t('unionActivity.cancelled'));
      await load();
      await loadPortal();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('unionActivity.cancelFailed'));
    }
  };

  const openSignups = (row: UnionActivityView) => {
    setSignupCurrent(1);
    setSignupTarget(row);
  };

  const signup = async (row: UnionActivityView) => {
    try {
      await signupUnionActivity(row.id);
      message.success(t('unionActivity.signupOk'));
      await loadPortal();
      if (myOpen) {
        await loadMy();
      }
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('unionActivity.signupFailed'));
    }
  };

  const cancelSignup = async (activityId: number) => {
    try {
      await cancelUnionActivitySignup(activityId);
      message.success(t('unionActivity.cancelSignupOk'));
      await loadPortal();
      if (myOpen) {
        await loadMy();
      }
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('unionActivity.cancelSignupFailed'));
    }
  };

  const columns: ColumnsType<UnionActivityView> = [
    { title: t('unionActivity.no'), dataIndex: 'activityNo', width: 130 },
    { title: t('unionActivity.colTitle'), dataIndex: 'title', ellipsis: true },
    {
      title: t('common.type'),
      dataIndex: 'activityType',
      width: 110,
      render: (value) => value ?? '—',
    },
    {
      title: t('unionActivity.startTime'),
      dataIndex: 'startTime',
      width: 150,
      render: (value: string) => formatTime(value),
    },
    {
      title: t('unionActivity.endTime'),
      dataIndex: 'endTime',
      width: 150,
      render: (value: string) => formatTime(value),
    },
    {
      title: t('unionActivity.location'),
      dataIndex: 'location',
      width: 130,
      render: (value) => value ?? '—',
    },
    {
      title: t('unionActivity.quota'),
      dataIndex: 'quota',
      width: 100,
      render: (value: number, row) =>
        value > 0 ? `${row.signupCount ?? 0} / ${value}` : t('common.unlimited'),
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
      title: t('common.operation'),
      key: 'actions',
      width: 230,
      render: (_value, row) => (
        <Space size={4} wrap>
          {canManage && row.status === 'DRAFT' ? (
            <>
              <Button type="link" size="small" onClick={() => openEdit(row)}>
                {t('common.edit')}
              </Button>
              <Button type="link" size="small" onClick={() => void publish(row)}>
                {t('unionActivity.publish')}
              </Button>
            </>
          ) : null}
          {row.status !== 'DRAFT' ? (
            <Button type="link" size="small" onClick={() => openSignups(row)}>
              {t('unionActivity.signups')}
            </Button>
          ) : null}
          {canManage && row.status === 'PUBLISHED' ? (
            <Popconfirm title={t('unionActivity.closeConfirm')} onConfirm={() => void close(row)}>
              <Button type="link" size="small">
                {t('unionActivity.close')}
              </Button>
            </Popconfirm>
          ) : null}
          {canManage && (row.status === 'DRAFT' || row.status === 'PUBLISHED') ? (
            <Popconfirm
              title={t('unionActivity.cancelConfirm')}
              onConfirm={() => void cancel(row)}
            >
              <Button type="link" size="small" danger>
                {t('unionActivity.cancel')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  const portalColumns: ColumnsType<UnionActivityView> = [
    { title: t('unionActivity.no'), dataIndex: 'activityNo', width: 130 },
    { title: t('unionActivity.colTitle'), dataIndex: 'title', ellipsis: true },
    {
      title: t('common.type'),
      dataIndex: 'activityType',
      width: 110,
      render: (value) => value ?? '—',
    },
    {
      title: t('unionActivity.startTime'),
      dataIndex: 'startTime',
      width: 150,
      render: (value: string) => formatTime(value),
    },
    {
      title: t('unionActivity.location'),
      dataIndex: 'location',
      width: 130,
      render: (value) => value ?? '—',
    },
    {
      title: t('unionActivity.signupStatus'),
      dataIndex: 'quota',
      width: 110,
      render: (value: number, row) =>
        value > 0
          ? `${row.signupCount ?? 0} / ${value}`
          : t('common.peopleCount', { count: row.signupCount ?? 0 }),
    },
    {
      title: t('common.operation'),
      key: 'actions',
      width: 130,
      render: (_value, row) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => void signup(row)}>
            {t('unionActivity.signup')}
          </Button>
          <Button type="link" size="small" danger onClick={() => void cancelSignup(row.id)}>
            {t('unionActivity.cancel')}
          </Button>
        </Space>
      ),
    },
  ];

  const signupColumns: ColumnsType<UnionSignupView> = [
    {
      title: t('common.name'),
      dataIndex: 'memberName',
      width: 110,
      render: (value) => value ?? '—',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={value === 'SIGNED' ? 'green' : 'default'}>
          {value === 'SIGNED' ? t('enum.signedUp') : t('enum.cancelled')}
        </Tag>
      ),
    },
    {
      title: t('unionActivity.signupTime'),
      dataIndex: 'signupAt',
      width: 160,
      render: (value) => formatTime(value),
    },
    {
      title: t('unionActivity.cancelTime'),
      dataIndex: 'cancelledAt',
      width: 160,
      render: (value) => formatTime(value),
    },
  ];

  const myColumns: ColumnsType<UnionSignupView> = [
    {
      title: t('unionActivity.activity'),
      dataIndex: 'activityTitle',
      ellipsis: true,
      render: (value) => value ?? '—',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={value === 'SIGNED' ? 'green' : 'default'}>
          {value === 'SIGNED' ? t('enum.signedUp') : t('enum.cancelled')}
        </Tag>
      ),
    },
    {
      title: t('unionActivity.signupTime'),
      dataIndex: 'signupAt',
      width: 160,
      render: (value) => formatTime(value),
    },
    {
      title: t('common.operation'),
      key: 'actions',
      width: 90,
      render: (_value, row) =>
        row.status === 'SIGNED' ? (
          <Popconfirm
            title={t('unionActivity.cancelSignupConfirm')}
            onConfirm={() => void cancelSignup(row.activityId)}
          >
            <Button type="link" size="small" danger>
              {t('unionActivity.cancel')}
            </Button>
          </Popconfirm>
        ) : (
          '—'
        ),
    },
  ];

  const manageTab = (
    <Card
      title={t('unionActivity.manageTab')}
      size="small"
      extra={
        <Space>
          <Input.Search
            allowClear
            placeholder={t('unionActivity.searchPlaceholder')}
            style={{ width: 200 }}
            onSearch={(value) => {
              setCurrent(1);
              setKeyword(value.trim());
            }}
          />
          <Select
            allowClear
            placeholder={t('common.allStatus')}
            style={{ width: 120 }}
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
          {canManage ? (
            <Button type="primary" onClick={openCreate}>
              {t('unionActivity.create')}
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
        scroll={{ x: 1400 }}
        pagination={{
          current,
          pageSize: PAGE_SIZE,
          total,
          showSizeChanger: false,
          onChange: setCurrent,
        }}
      />
    </Card>
  );

  const portalTab = (
    <Card
      title={t('unionActivity.portalTab')}
      size="small"
      extra={
        <Space>
          <Input.Search
            allowClear
            placeholder={t('unionActivity.portalSearchPlaceholder')}
            style={{ width: 200 }}
            onSearch={(value) => {
              setPortalCurrent(1);
              setPortalKeyword(value.trim());
            }}
          />
          <Button
            onClick={() => {
              setMyCurrent(1);
              setMyOpen(true);
            }}
          >
            {t('unionActivity.mySignups')}
          </Button>
        </Space>
      }
    >
      <Table
        rowKey="id"
        size="small"
        loading={portalLoading}
        columns={portalColumns}
        dataSource={portalRows}
        scroll={{ x: 1000 }}
        locale={{ emptyText: t('unionActivity.emptyPortal') }}
        pagination={{
          current: portalCurrent,
          pageSize: PAGE_SIZE,
          total: portalTotal,
          showSizeChanger: false,
          onChange: setPortalCurrent,
        }}
      />
    </Card>
  );

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={
          canList
            ? [
                { key: 'manage', label: t('unionActivity.manageTab'), children: manageTab },
                { key: 'portal', label: t('unionActivity.portalTab'), children: portalTab },
              ]
            : [{ key: 'portal', label: t('unionActivity.portalTab'), children: portalTab }]
        }
      />

      <Drawer
        title={editing ? t('unionActivity.editTitle') : t('unionActivity.newTitle')}
        width={560}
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
            label={t('unionActivity.titleLabel')}
            rules={[{ required: true, message: t('unionActivity.titleRequired') }]}
          >
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item name="activityType" label={t('unionActivity.typeLabel')}>
            <Input maxLength={64} placeholder={t('unionActivity.typePlaceholder')} />
          </Form.Item>
          <Form.Item
            name="startTime"
            label={t('unionActivity.startTime')}
            rules={[{ required: true, message: t('unionActivity.startRequired') }]}
          >
            <DatePicker showTime style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="endTime"
            label={t('unionActivity.endTime')}
            rules={[{ required: true, message: t('unionActivity.endRequired') }]}
          >
            <DatePicker showTime style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="location" label={t('unionActivity.location')}>
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item name="quota" label={t('unionActivity.quotaLabel')}>
            <InputNumber min={0} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={3} maxLength={255} showCount />
          </Form.Item>
        </Form>
      </Drawer>

      <Drawer
        title={t('unionActivity.signupsTitle', { title: signupTarget?.title ?? '' })}
        width={620}
        open={signupTarget !== null}
        onClose={() => setSignupTarget(null)}
      >
        <Table
          rowKey="id"
          size="small"
          loading={signupLoading}
          columns={signupColumns}
          dataSource={signups}
          locale={{ emptyText: t('unionActivity.noSignups') }}
          pagination={{
            current: signupCurrent,
            pageSize: PAGE_SIZE,
            total: signupTotal,
            showSizeChanger: false,
            onChange: setSignupCurrent,
          }}
        />
      </Drawer>

      <Drawer
        title={t('unionActivity.mySignups')}
        width={620}
        open={myOpen}
        onClose={() => setMyOpen(false)}
      >
        <Table
          rowKey="id"
          size="small"
          loading={myLoading}
          columns={myColumns}
          dataSource={myRows}
          locale={{ emptyText: t('unionActivity.myEmpty') }}
          pagination={{
            current: myCurrent,
            pageSize: PAGE_SIZE,
            total: myTotal,
            showSizeChanger: false,
            onChange: setMyCurrent,
          }}
        />
      </Drawer>
    </Space>
  );
}
