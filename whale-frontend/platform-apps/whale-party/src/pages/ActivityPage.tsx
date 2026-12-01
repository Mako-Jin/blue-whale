// 组织生活（M-P1）：计划 → 完成 → 归档 三态流转 + 整场签到录入。
//
// 归档是终态，页面在归档后隐藏一切写操作按钮：归档语义是「材料定稿」，
// 允许事后改签到会让「这次会议到会几人」在考核时被悄悄改写。

import {
  Button,
  Card,
  Checkbox,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { type Dayjs } from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import {
  archiveActivity,
  branchTree,
  completeActivity,
  createActivity,
  getActivity,
  pageActivity,
  pageMember,
  signinActivity,
  updateActivity,
  type ActivitySaveCommand,
  type ActivityView,
  type BranchTreeView,
} from '../api/party';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

/** 每页条数 */
const PAGE_SIZE = 10;

/** 组织生活类型选项：只存词条键，渲染时现翻 */
const TYPE_OPTIONS: Array<{ value: string; labelKey: MessageKey }> = [
  { value: 'BRANCH_COMMITTEE', labelKey: 'enum.activityCommittee' },
  { value: 'MEMBER_ASSEMBLY', labelKey: 'enum.activityAssembly' },
  { value: 'PARTY_GROUP', labelKey: 'enum.activityGroup' },
  { value: 'PARTY_LECTURE', labelKey: 'enum.activityLecture' },
  { value: 'THEME_DAY', labelKey: 'enum.activityThemeDay' },
];

/** 表单值：计划日期在表单里是 Dayjs */
type ActivityFormValues = Omit<ActivitySaveCommand, 'plannedDate'> & { plannedDate?: Dayjs };

/**
 * 把支部树拍平成下拉选项。
 *
 * @param nodes 树节点
 * @param depth 当前层级
 * @returns 选项列表
 */
function flattenBranches(
  nodes: BranchTreeView[],
  depth = 0,
): Array<{ value: number; label: string }> {
  return nodes.flatMap((node) => [
    { value: node.id, label: `${'　'.repeat(depth)}${node.branchCode} ${node.branchName}` },
    ...flattenBranches(node.children ?? [], depth + 1),
  ]);
}

/** 组织生活页 */
export default function ActivityPage() {
  const { t } = useI18n();
  const [rows, setRows] = useState<ActivityView[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [tree, setTree] = useState<BranchTreeView[]>([]);
  const [editing, setEditing] = useState<ActivityView | null>(null);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm<ActivityFormValues>();

  const [signinOpen, setSigninOpen] = useState(false);
  const [signinTarget, setSigninTarget] = useState<ActivityView | null>(null);
  const [signinChoices, setSigninChoices] = useState<
    Array<{ id: number; name: string; present: boolean }>
  >([]);
  const [signinBusy, setSigninBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageActivity({
        keyword: keyword || undefined,
        status,
        current,
        size: PAGE_SIZE,
      });
      setRows(page.records);
      setTotal(Number(page.total));
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('activity.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [current, keyword, status, t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    branchTree()
      .then(setTree)
      .catch(() => setTree([]));
  }, []);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      activityType: 'MEMBER_ASSEMBLY',
      plannedDate: dayjs(),
      expectedCount: 0,
    } as ActivityFormValues);
    setOpen(true);
  };

  const openEdit = (row: ActivityView) => {
    setEditing(row);
    form.setFieldsValue({
      branchId: row.branchId,
      activityType: row.activityType,
      title: row.title,
      plannedDate: dayjs(row.plannedDate),
      location: row.location ?? undefined,
      hostName: row.hostName ?? undefined,
      expectedCount: row.expectedCount,
      summary: row.summary ?? undefined,
      remark: row.remark ?? undefined,
    });
    setOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields();
    const payload: ActivitySaveCommand = {
      ...values,
      plannedDate: values.plannedDate ? values.plannedDate.format('YYYY-MM-DD') : '',
    };
    try {
      if (editing) {
        await updateActivity(editing.id, payload);
        message.success(t('activity.updated'));
      } else {
        await createActivity(payload);
        message.success(t('activity.created'));
      }
      setOpen(false);
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  };

  const complete = async (row: ActivityView) => {
    try {
      await completeActivity(row.id, dayjs().format('YYYY-MM-DD'));
      message.success(t('activity.completed'));
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  };

  const archive = async (row: ActivityView) => {
    try {
      await archiveActivity(row.id);
      message.success(t('activity.archived'));
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('activity.archiveFailed'));
    }
  };

  const openSignin = async (row: ActivityView) => {
    setSigninBusy(true);
    try {
      const detail = await getActivity(row.id);
      const members = await pageMember({ branchId: row.branchId, status: 'ACTIVE', size: 200 });
      const existing = new Set(
        (detail.signins ?? []).filter((item) => item.present).map((item) => item.memberId),
      );
      setSigninTarget(detail);
      setSigninChoices(
        members.records.map((member) => ({
          id: member.id,
          name: member.memberName,
          present: existing.has(member.id),
        })),
      );
      setSigninOpen(true);
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('activity.signinLoadFailed'));
    } finally {
      setSigninBusy(false);
    }
  };

  const saveSignin = async () => {
    if (!signinTarget) {
      return;
    }
    try {
      await signinActivity(
        signinTarget.id,
        signinChoices.map((item) => ({ memberId: item.id, present: item.present })),
      );
      message.success(t('activity.signinSaved'));
      setSigninOpen(false);
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('activity.signinSaveFailed'));
    }
  };

  const columns: ColumnsType<ActivityView> = [
    { title: t('activity.topic'), dataIndex: 'title' },
    {
      title: t('activity.type'),
      dataIndex: 'typeLabel',
      width: 100,
      render: (value: string) => <Tag>{value}</Tag>,
    },
    {
      title: t('activity.branch'),
      dataIndex: 'branchName',
      width: 160,
      render: (value) => value ?? '—',
    },
    { title: t('activity.plannedDate'), dataIndex: 'plannedDate', width: 110 },
    {
      title: t('activity.heldDate'),
      dataIndex: 'heldDate',
      width: 110,
      render: (value) => value ?? '—',
    },
    {
      title: t('activity.counts'),
      key: 'counts',
      width: 110,
      render: (_value, row) => `${row.expectedCount} / ${row.presentCount ?? 0}`,
    },
    {
      title: t('common.status'),
      dataIndex: 'statusLabel',
      width: 90,
      render: (_value, row) => (
        <Tag
          color={
            row.status === 'ARCHIVED' ? 'default' : row.status === 'COMPLETED' ? 'green' : 'blue'
          }
        >
          {row.statusLabel}
        </Tag>
      ),
    },
    {
      title: t('common.operation'),
      key: 'actions',
      width: 230,
      render: (_value, row) => (
        <Space size={4}>
          <Button
            type="link"
            size="small"
            disabled={row.status === 'ARCHIVED'}
            onClick={() => openEdit(row)}
          >
            {t('common.edit')}
          </Button>
          {row.status !== 'ARCHIVED' ? (
            <Button
              type="link"
              size="small"
              loading={signinBusy}
              onClick={() => void openSignin(row)}
            >
              {t('activity.signin')}
            </Button>
          ) : null}
          {row.status === 'PLANNED' ? (
            <Popconfirm title={t('activity.completeConfirm')} onConfirm={() => void complete(row)}>
              <Button type="link" size="small">
                {t('activity.complete')}
              </Button>
            </Popconfirm>
          ) : null}
          {row.status === 'COMPLETED' ? (
            <Popconfirm title={t('activity.archiveConfirm')} onConfirm={() => void archive(row)}>
              <Button type="link" size="small" danger>
                {t('activity.archive')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <Card
      title={t('activity.title')}
      size="small"
      extra={
        <Space>
          <Input.Search
            allowClear
            placeholder={t('activity.searchPlaceholder')}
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
            options={[
              { value: 'PLANNED', label: t('enum.planned') },
              { value: 'COMPLETED', label: t('enum.completed') },
              { value: 'ARCHIVED', label: t('enum.archived') },
            ]}
            onChange={(value) => {
              setCurrent(1);
              setStatus(value);
            }}
          />
          <Button type="primary" onClick={openCreate}>
            {t('activity.create')}
          </Button>
        </Space>
      }
    >
      <Table
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1000 }}
        pagination={{
          current,
          pageSize: PAGE_SIZE,
          total,
          showSizeChanger: false,
          onChange: setCurrent,
        }}
      />

      <Modal
        title={editing ? t('activity.editTitle') : t('activity.newTitle')}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => void submit()}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            name="branchId"
            label={t('activity.branch')}
            rules={[{ required: true, message: t('member.branchRequired') }]}
          >
            <Select showSearch optionFilterProp="label" options={flattenBranches(tree)} />
          </Form.Item>
          <Form.Item name="activityType" label={t('activity.type')}>
            <Select
              options={TYPE_OPTIONS.map((item) => ({ value: item.value, label: t(item.labelKey) }))}
            />
          </Form.Item>
          <Form.Item
            name="title"
            label={t('activity.topicLabel')}
            rules={[{ required: true, message: t('activity.topicRequired') }]}
          >
            <Input maxLength={200} />
          </Form.Item>
          <Form.Item
            name="plannedDate"
            label={t('activity.plannedDateLabel')}
            rules={[{ required: true, message: t('activity.dateRequired') }]}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="location" label={t('activity.location')}>
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item name="hostName" label={t('activity.host')}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="expectedCount" label={t('activity.expectedCount')}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="summary" label={t('activity.summary')}>
            <Input.TextArea rows={3} maxLength={2000} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`${t('activity.signinTitle')} · ${signinTarget?.title ?? ''}`}
        open={signinOpen}
        onCancel={() => setSigninOpen(false)}
        onOk={() => void saveSignin()}
        okText={t('activity.saveSignin')}
        width={520}
      >
        <Space direction="vertical" style={{ width: '100%' }}>
          <span style={{ color: '#888' }}>{t('activity.signinHint')}</span>
          <Checkbox.Group
            style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
            value={signinChoices.filter((item) => item.present).map((item) => item.id)}
            onChange={(checked) => {
              const present = new Set(checked as number[]);
              setSigninChoices((prev) =>
                prev.map((item) => ({ ...item, present: present.has(item.id) })),
              );
            }}
            options={signinChoices.map((item) => ({ label: item.name, value: item.id }))}
          />
        </Space>
      </Modal>
    </Card>
  );
}
