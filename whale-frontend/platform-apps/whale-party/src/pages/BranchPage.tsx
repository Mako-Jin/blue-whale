// 支部台账（M-P1）：列表 + 新建/编辑 + 启用停用。
//
// 支部编码由后端编号流水生成（BR+年份+4 位），页面只读展示，不提供输入框——
// 一旦允许手填，就会出现两套编码规则，后续排序与统计都要兼容两种格式。

import {
  Button,
  Card,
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
import type { Dayjs } from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import {
  branchTree,
  changeBranchStatus,
  createBranch,
  pageBranch,
  updateBranch,
  type BranchSaveCommand,
  type BranchTreeView,
  type BranchView,
} from '../api/party';
import { useI18n } from '../i18n';

/** 每页条数 */
const PAGE_SIZE = 10;

/** 表单值：成立日期在表单里是 Dayjs，提交前转成 yyyy-MM-dd 字符串 */
type BranchFormValues = Omit<BranchSaveCommand, 'establishedDate'> & { establishedDate?: Dayjs };

/** 支部台账页 */
export default function BranchPage() {
  const { t } = useI18n();
  const [rows, setRows] = useState<BranchView[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [tree, setTree] = useState<BranchTreeView[]>([]);
  const [editing, setEditing] = useState<BranchView | null>(null);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm<BranchFormValues>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageBranch({ keyword: keyword || undefined, current, size: PAGE_SIZE });
      setRows(page.records);
      setTotal(Number(page.total));
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('branch.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [current, keyword, t]);

  const loadTree = useCallback(async () => {
    try {
      setTree(await branchTree());
    } catch {
      // 树仅用于上级选择，失败不阻塞列表；下拉退化为空即只能建一级支部
      setTree([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void loadTree();
  }, [loadTree]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ parentId: 0, sortNo: 0 });
    setOpen(true);
  };

  const openEdit = (row: BranchView) => {
    setEditing(row);
    form.setFieldsValue({
      branchName: row.branchName,
      parentId: row.parentId,
      orgCode: row.orgCode ?? undefined,
      secretaryName: row.secretaryName ?? undefined,
      secretaryUserId: row.secretaryUserId ?? undefined,
      sortNo: row.sortNo ?? 0,
      remark: row.remark ?? undefined,
    });
    setOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields();
    const payload: BranchSaveCommand = {
      ...values,
      establishedDate: values.establishedDate
        ? values.establishedDate.format('YYYY-MM-DD')
        : undefined,
    };
    try {
      if (editing) {
        await updateBranch(editing.id, payload);
        message.success(t('branch.updated'));
      } else {
        await createBranch(payload);
        message.success(t('branch.created'));
      }
      setOpen(false);
      await Promise.all([load(), loadTree()]);
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  };

  const toggle = async (row: BranchView) => {
    try {
      await changeBranchStatus(row.id, row.status !== 'ACTIVE');
      message.success(row.status === 'ACTIVE' ? t('branch.disabled') : t('branch.enabled'));
      await Promise.all([load(), loadTree()]);
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('branch.statusChangeFailed'));
    }
  };

  const columns: ColumnsType<BranchView> = [
    { title: t('branch.code'), dataIndex: 'branchCode', width: 140 },
    { title: t('branch.name'), dataIndex: 'branchName' },
    {
      title: t('branch.parent'),
      dataIndex: 'parentName',
      width: 180,
      render: (value: string | null) => value ?? '—',
    },
    { title: t('branch.level'), dataIndex: 'branchLevel', width: 70 },
    {
      title: t('branch.orgCode'),
      dataIndex: 'orgCode',
      width: 120,
      render: (value) => value ?? '—',
    },
    {
      title: t('branch.secretary'),
      dataIndex: 'secretaryName',
      width: 110,
      render: (value) => value ?? '—',
    },
    {
      title: t('common.status'),
      dataIndex: 'statusLabel',
      width: 90,
      render: (_value, row) => (
        <Tag color={row.status === 'ACTIVE' ? 'green' : 'default'}>{row.statusLabel}</Tag>
      ),
    },
    {
      title: t('common.operation'),
      key: 'actions',
      width: 160,
      render: (_value, row) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => openEdit(row)}>
            {t('common.edit')}
          </Button>
          <Popconfirm
            title={row.status === 'ACTIVE' ? t('branch.disableConfirm') : t('branch.enableConfirm')}
            onConfirm={() => void toggle(row)}
          >
            <Button type="link" size="small" danger={row.status === 'ACTIVE'}>
              {row.status === 'ACTIVE' ? t('branch.disable') : t('branch.enable')}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Card
      title={t('branch.title')}
      size="small"
      extra={
        <Space>
          <Input.Search
            allowClear
            placeholder={t('branch.searchPlaceholder')}
            style={{ width: 200 }}
            onSearch={(value) => {
              setCurrent(1);
              setKeyword(value.trim());
            }}
          />
          <Button type="primary" onClick={openCreate}>
            {t('branch.create')}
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
        pagination={{
          current,
          pageSize: PAGE_SIZE,
          total,
          showSizeChanger: false,
          onChange: setCurrent,
        }}
      />

      <Modal
        title={editing ? t('branch.editTitle') : t('branch.create')}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => void submit()}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            name="branchName"
            label={t('branch.name')}
            rules={[{ required: true, message: t('branch.nameRequired') }]}
          >
            <Input maxLength={128} placeholder={t('branch.namePlaceholder')} />
          </Form.Item>
          <Form.Item name="parentId" label={t('branch.parent')}>
            <Select
              allowClear
              placeholder={t('branch.parentHint')}
              options={[
                { value: 0, label: t('branch.topLevel') },
                ...tree.map((node) => ({
                  value: node.id,
                  label: `${node.branchCode} ${node.branchName}`,
                })),
              ]}
            />
          </Form.Item>
          <Form.Item name="orgCode" label={t('branch.orgCodeLabel')}>
            <Input maxLength={64} placeholder={t('branch.orgCodePlaceholder')} />
          </Form.Item>
          <Form.Item name="secretaryName" label={t('branch.secretary')}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="establishedDate" label={t('branch.establishedDate')}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="sortNo" label={t('branch.sortNo')}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
