// ERP 工作中心页：列表、新增、编辑、删除（日产能 / 效率 / 工作日）
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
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
import type { TableProps } from 'antd';
import {
  createWorkCenter,
  deleteWorkCenter,
  pageWorkCenters,
  updateWorkCenter,
  type WorkCenterInput,
  type WorkCenterView,
} from '../api/mfg';
import { useI18n } from '../i18n';
import { hasPermission } from '../utils/permission';
import { quantity } from '../utils/scm';

/** 工作中心页 */
export default function WorkCenterPage() {
  const { t } = useI18n();
  const [data, setData] = useState<WorkCenterView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [editing, setEditing] = useState<WorkCenterView | null>(null);
  const [open, setOpen] = useState(false);
  const [version, setVersion] = useState(0);
  const [form] = Form.useForm<WorkCenterInput>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageWorkCenters({ size: 100, keyword, status });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ efficiencyRate: 100, workDays: '1,2,3,4,5', status: 'ENABLED' });
    setOpen(true);
  };

  const openEdit = (record: WorkCenterView) => {
    setEditing(record);
    form.setFieldsValue({ ...record });
    setOpen(true);
  };

  const handleSave = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    if (editing) {
      await updateWorkCenter(editing.id, values);
      message.success(t('mfg.wc.updated'));
    } else {
      await createWorkCenter(values);
      message.success(t('mfg.wc.created'));
    }
    setOpen(false);
    setVersion((value) => value + 1);
  };

  const handleDelete = async (id: number) => {
    await deleteWorkCenter(id);
    message.success(t('mfg.wc.deleted'));
    setVersion((value) => value + 1);
  };

  const columns: TableProps<WorkCenterView>['columns'] = [
    { title: t('mfg.wc.code'), dataIndex: 'code', key: 'code', width: 140 },
    { title: t('mfg.wc.name'), dataIndex: 'name', key: 'name' },
    { title: t('mfg.wc.department'), dataIndex: 'department', key: 'department', width: 140 },
    {
      title: t('mfg.wc.dailyCapacity'),
      dataIndex: 'dailyCapacityHours',
      key: 'dailyCapacityHours',
      width: 130,
      render: quantity,
    },
    {
      title: t('mfg.wc.efficiency'),
      dataIndex: 'efficiencyRate',
      key: 'efficiencyRate',
      width: 100,
      render: quantity,
    },
    { title: t('mfg.wc.workDays'), dataIndex: 'workDays', key: 'workDays', width: 140 },
    {
      title: t('mfg.common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value) => (
        <Tag color={value === 'ENABLED' ? 'green' : 'default'}>
          {value === 'ENABLED' ? t('dict.status.ENABLED') : t('dict.status.DISABLED')}
        </Tag>
      ),
    },
    { title: t('mfg.common.remark'), dataIndex: 'remark', key: 'remark' },
    {
      title: t('mfg.common.action'),
      key: 'action',
      width: 140,
      render: (_, record) => (
        <Space size="small">
          {hasPermission('sys:erp:mfg:workcenter:edit') ? (
            <Button type="link" size="small" onClick={() => openEdit(record)}>
              {t('mfg.common.edit')}
            </Button>
          ) : null}
          {hasPermission('sys:erp:mfg:workcenter:delete') ? (
            <Popconfirm title={t('mfg.wc.deleteConfirm')} onConfirm={() => handleDelete(record.id)}>
              <Button type="link" size="small" danger>
                {t('mfg.common.delete')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('mfg.wc.searchPlaceholder')}
          style={{ width: 240 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Button onClick={() => setStatus(undefined)} type={status ? 'default' : 'primary'}>
          {t('mfg.common.all')}
        </Button>
        <Button
          onClick={() => setStatus('ENABLED')}
          type={status === 'ENABLED' ? 'primary' : 'default'}
        >
          {t('dict.status.ENABLED')}
        </Button>
        <Button
          onClick={() => setStatus('DISABLED')}
          type={status === 'DISABLED' ? 'primary' : 'default'}
        >
          {t('dict.status.DISABLED')}
        </Button>
        {hasPermission('sys:erp:mfg:workcenter:add') ? (
          <Button type="primary" onClick={openCreate}>
            {t('mfg.wc.create')}
          </Button>
        ) : null}
      </Space>
      <Table<WorkCenterView> rowKey="id" loading={loading} columns={columns} dataSource={data} />
      <Modal
        open={open}
        title={editing ? t('mfg.wc.editTitle', { code: editing.code }) : t('mfg.wc.create')}
        width={680}
        onOk={handleSave}
        onCancel={() => setOpen(false)}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Space size="large" wrap>
            <Form.Item
              name="code"
              label={t('mfg.wc.code')}
              rules={[{ required: true, message: t('mfg.wc.codeRequired') }]}
            >
              <Input style={{ width: 200 }} maxLength={64} />
            </Form.Item>
            <Form.Item
              name="name"
              label={t('mfg.wc.name')}
              rules={[{ required: true, message: t('mfg.wc.nameRequired') }]}
            >
              <Input style={{ width: 240 }} maxLength={128} />
            </Form.Item>
          </Space>
          <Space size="large" wrap>
            <Form.Item name="department" label={t('mfg.wc.departmentLabel')}>
              <Input style={{ width: 220 }} maxLength={128} />
            </Form.Item>
            <Form.Item
              name="dailyCapacityHours"
              label={t('mfg.wc.dailyCapacity')}
              rules={[{ required: true, message: t('mfg.wc.dailyCapacityRequired') }]}
            >
              <InputNumber min={0.01} precision={2} style={{ width: 150 }} />
            </Form.Item>
            <Form.Item name="efficiencyRate" label={t('mfg.wc.efficiency')}>
              <InputNumber min={0} max={100} precision={2} style={{ width: 120 }} />
            </Form.Item>
          </Space>
          <Space size="large" wrap>
            <Form.Item name="workDays" label={t('mfg.wc.workDaysLabel')}>
              <Input style={{ width: 200 }} maxLength={20} placeholder="1,2,3,4,5" />
            </Form.Item>
            <Form.Item name="status" label={t('mfg.common.status')}>
              <Select
                style={{ width: 120 }}
                options={[
                  { value: 'ENABLED', label: t('dict.status.ENABLED') },
                  { value: 'DISABLED', label: t('dict.status.DISABLED') },
                ]}
              />
            </Form.Item>
          </Space>
          <Form.Item name="remark" label={t('mfg.common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
