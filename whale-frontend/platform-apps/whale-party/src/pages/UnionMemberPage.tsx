// 工会会员台账（M-P3）：入会 / 编辑 / 退会 / 会费基数与缴至月份。
//
// 退会走独立按钮而不是编辑框：退会是终态、会写退会日期，混进通用编辑会让
// 「谁在什么时候退的会」无所追溯；退会后档案保留，再入会须新建一份会籍。
// 会费只记基数与缴至月份，逐笔流水顺延 M-P4。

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
  Tag,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { type Dayjs } from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import {
  createUnionMember,
  pageUnionMembers,
  updateUnionMember,
  withdrawUnionMember,
  type UnionMemberSaveCommand,
  type UnionMemberView,
} from '../api/party';
import { hasPermission } from '../api/client';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

/** 每页条数 */
const PAGE_SIZE = 10;

/** 会员状态选项：只存词条键，渲染时现翻 */
const STATUS_OPTIONS: Array<{ value: string; labelKey: MessageKey }> = [
  { value: 'ACTIVE', labelKey: 'enum.active' },
  { value: 'WITHDRAWN', labelKey: 'enum.withdrawn' },
];

/** 表单值：日期字段在表单里是 Dayjs */
type UnionMemberFormValues = Omit<UnionMemberSaveCommand, 'joinDate' | 'duesPaidTo'> & {
  joinDate?: Dayjs;
  duesPaidTo?: Dayjs;
};

/**
 * 格式化日期。
 *
 * @param value 日期文本
 * @returns 展示用日期
 */
function formatDate(value?: string | null): string {
  return value ? dayjs(value).format('YYYY-MM-DD') : '—';
}

/** 工会会员页 */
export default function UnionMemberPage() {
  const { t } = useI18n();
  const [rows, setRows] = useState<UnionMemberView[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  const [editing, setEditing] = useState<UnionMemberView | null>(null);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm<UnionMemberFormValues>();

  const canManage = hasPermission('sys:union:member:manage');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageUnionMembers({
        keyword: keyword || undefined,
        status,
        current,
        size: PAGE_SIZE,
      });
      setRows(page.records);
      setTotal(Number(page.total));
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('unionMember.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [current, keyword, status, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ joinDate: dayjs(), duesBase: 0 });
    setOpen(true);
  };

  const openEdit = (row: UnionMemberView) => {
    setEditing(row);
    form.setFieldsValue({
      employeeNo: row.employeeNo,
      userId: row.userId ?? undefined,
      memberName: row.memberName,
      deptName: row.deptName ?? undefined,
      joinDate: dayjs(row.joinDate),
      duesBase: row.duesBase,
      duesPaidTo: row.duesPaidTo ? dayjs(row.duesPaidTo, 'YYYY-MM') : undefined,
      remark: row.remark ?? undefined,
    });
    setOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields();
    const payload: UnionMemberSaveCommand = {
      employeeNo: values.employeeNo,
      userId: values.userId ?? null,
      memberName: values.memberName,
      deptName: values.deptName ?? null,
      joinDate: values.joinDate ? values.joinDate.format('YYYY-MM-DD') : '',
      duesBase: values.duesBase ?? null,
      duesPaidTo: values.duesPaidTo ? values.duesPaidTo.format('YYYY-MM') : null,
      remark: values.remark ?? null,
    };
    try {
      if (editing) {
        await updateUnionMember(editing.id, payload);
        message.success(t('unionMember.updated'));
      } else {
        await createUnionMember(payload);
        message.success(t('unionMember.created'));
      }
      setOpen(false);
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  };

  const withdraw = async (row: UnionMemberView) => {
    try {
      await withdrawUnionMember(row.id);
      message.success(t('unionMember.withdrawn'));
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('unionMember.withdrawFailed'));
    }
  };

  const columns: ColumnsType<UnionMemberView> = [
    { title: t('unionMember.memberNo'), dataIndex: 'memberNo', width: 130 },
    { title: t('common.employeeNo'), dataIndex: 'employeeNo', width: 110 },
    { title: t('common.name'), dataIndex: 'memberName', width: 100 },
    { title: t('unionMember.dept'), dataIndex: 'deptName', render: (value) => value ?? '—' },
    {
      title: t('unionMember.joinDate'),
      dataIndex: 'joinDate',
      width: 110,
      render: (value: string) => formatDate(value),
    },
    {
      title: t('unionMember.duesBase'),
      dataIndex: 'duesBase',
      width: 110,
      render: (value: number) => `¥${Number(value ?? 0).toFixed(2)}`,
    },
    {
      title: t('unionMember.duesPaidTo'),
      dataIndex: 'duesPaidTo',
      width: 100,
      render: (value) => value ?? '—',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 90,
      render: (value: string) => (
        <Tag color={value === 'ACTIVE' ? 'green' : 'default'}>
          {value === 'ACTIVE'
            ? t('enum.active')
            : value === 'WITHDRAWN'
              ? t('enum.withdrawn')
              : value}
        </Tag>
      ),
    },
    {
      title: t('unionMember.withdrawDate'),
      dataIndex: 'withdrawDate',
      width: 110,
      render: (value?: string | null) => formatDate(value),
    },
    {
      title: t('common.operation'),
      key: 'actions',
      width: 150,
      render: (_value, row) =>
        canManage ? (
          <Space size={4}>
            <Button type="link" size="small" onClick={() => openEdit(row)}>
              {t('common.edit')}
            </Button>
            {row.status === 'ACTIVE' ? (
              <Popconfirm
                title={t('unionMember.withdrawConfirm')}
                onConfirm={() => void withdraw(row)}
              >
                <Button type="link" size="small" danger>
                  {t('unionMember.withdraw')}
                </Button>
              </Popconfirm>
            ) : null}
          </Space>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <Card
      title={t('unionMember.title')}
      size="small"
      extra={
        <Space>
          <Input.Search
            allowClear
            placeholder={t('unionMember.searchPlaceholder')}
            style={{ width: 210 }}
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
              {t('unionMember.create')}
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

      <Drawer
        title={editing ? t('unionMember.editTitle') : t('unionMember.create')}
        width={560}
        open={open}
        onClose={() => setOpen(false)}
        extra={
          <Space>
            <Button onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
            <Button type="primary" onClick={() => void submit()}>
              {t('common.save')}
            </Button>
          </Space>
        }
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            name="employeeNo"
            label={t('unionMember.employeeNo')}
            rules={[{ required: true, message: t('unionMember.employeeNoRequired') }]}
          >
            <Input maxLength={64} disabled={Boolean(editing)} />
          </Form.Item>
          <Form.Item
            name="memberName"
            label={t('common.name')}
            rules={[{ required: true, message: t('unionMember.nameRequired') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="userId" label={t('unionMember.userId')}>
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="deptName" label={t('unionMember.deptLabel')}>
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item
            name="joinDate"
            label={t('unionMember.joinDateLabel')}
            rules={[{ required: true, message: t('unionMember.joinDateRequired') }]}
          >
            <DatePicker
              style={{ width: '100%' }}
              disabledDate={(value) => value.isAfter(dayjs())}
            />
          </Form.Item>
          <Form.Item name="duesBase" label={t('unionMember.duesBaseLabel')}>
            <InputNumber min={0} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="duesPaidTo" label={t('unionMember.duesPaidToLabel')}>
            <DatePicker picker="month" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={3} maxLength={255} showCount />
          </Form.Item>
        </Form>
      </Drawer>
    </Card>
  );
}
