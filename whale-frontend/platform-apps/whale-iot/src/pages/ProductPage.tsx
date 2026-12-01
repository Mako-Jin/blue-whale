// 产品与物模型：产品 CRUD（草稿→发布→停用）+ 物模型整包编辑（JSON）
//
// 物模型是接入契约：设备上报按 property.data_type 分流数值/文本，规则条件按
// property.identifier 匹配。已发布产品禁止改物模型（后端拦截），需先停用。

import { useCallback, useRef, useState } from 'react';
import {
  App,
  Button,
  Drawer,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { TableProps } from 'antd';
import { ProTable, SearchForm, type ProTableRef } from '@bluewhale/whale-ui';
import { productApi, type ProductVO, type ThingModelVO } from '../api/iot';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import type { MessageKey } from '../i18n/messages';

// 模块级常量只存词条键：首屏语言冻结问题，渲染时用 t() 现翻。
const STATUS_META: Record<string, { color: string; key: MessageKey }> = {
  draft: { color: 'default', key: 'product.statusDraft' },
  published: { color: 'success', key: 'product.statusPublished' },
  disabled: { color: 'warning', key: 'product.statusDisabled' },
};

export default function ProductPage() {
  const { t } = useI18n();
  const { message } = App.useApp();
  const tableRef = useRef<ProTableRef>(null);
  const [filters, setFilters] = useState<{ keyword?: string; status?: string }>({});
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ProductVO | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<{ code: string; name: string; description?: string }>();

  const [modelProduct, setModelProduct] = useState<ProductVO | null>(null);
  const [modelJson, setModelJson] = useState('[]');
  const [modelLoading, setModelLoading] = useState(false);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setFormOpen(true);
  };

  const openEdit = (record: ProductVO) => {
    setEditing(record);
    form.setFieldsValue({ code: record.code, name: record.name, description: record.description });
    setFormOpen(true);
  };

  const submitForm = async () => {
    const values = await form.validateFields();
    setSaving(true);
    try {
      if (editing) {
        await productApi.update(editing.id, { name: values.name, description: values.description });
        message.success(tt('product.updated'));
      } else {
        await productApi.create(values);
        message.success(tt('product.created'));
      }
      setFormOpen(false);
      tableRef.current?.reload();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('common.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (record: ProductVO, action: 'publish' | 'disable') => {
    try {
      await (action === 'publish' ? productApi.publish(record.id) : productApi.disable(record.id));
      message.success(action === 'publish' ? tt('product.published') : tt('product.disabled'));
      tableRef.current?.reload();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('common.operationFailed'));
    }
  };

  const remove = async (record: ProductVO) => {
    try {
      await productApi.remove(record.id);
      message.success(tt('product.deleted'));
      tableRef.current?.reload();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('common.deleteFailed'));
    }
  };

  const openModel = useCallback(
    async (record: ProductVO) => {
      setModelProduct(record);
      setModelLoading(true);
      try {
        const items = await productApi.thingModel(record.id);
        setModelJson(JSON.stringify(items ?? [], null, 2));
      } catch (error) {
        message.error(error instanceof Error ? error.message : tt('product.thingModelLoadFailed'));
        setModelJson('[]');
      } finally {
        setModelLoading(false);
      }
    },
    [message],
  );

  const saveModel = async () => {
    if (!modelProduct) {
      return;
    }
    let items: ThingModelVO[];
    try {
      const parsed = JSON.parse(modelJson) as unknown;
      if (!Array.isArray(parsed)) {
        throw new Error(tt('product.thingModelMustBeArray'));
      }
      items = parsed as ThingModelVO[];
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('product.jsonInvalid'));
      return;
    }
    setModelLoading(true);
    try {
      await productApi.saveThingModel(modelProduct.id, items);
      message.success(tt('product.thingModelSaved'));
      setModelProduct(null);
      tableRef.current?.reload();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('common.saveFailed'));
    } finally {
      setModelLoading(false);
    }
  };

  const columns: TableProps<ProductVO>['columns'] = [
    { title: t('product.colProductName'), dataIndex: 'name', width: 180 },
    {
      title: t('common.code'),
      dataIndex: 'code',
      width: 160,
      render: (v: string) => <code>{v}</code>,
    },
    { title: t('common.protocol'), dataIndex: 'protocol', width: 90 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 100,
      render: (status: string) => {
        const meta = STATUS_META[status] ?? { color: 'default', key: status as MessageKey };
        return <Tag color={meta.color}>{t(meta.key)}</Tag>;
      },
    },
    { title: t('product.colDeviceCount'), dataIndex: 'deviceCount', width: 90 },
    { title: t('common.description'), dataIndex: 'description', ellipsis: true },
    { title: t('common.createTime'), dataIndex: 'createTime', width: 180 },
    {
      title: t('common.action'),
      key: 'action',
      width: 260,
      render: (_, record) => (
        <Space size={4} wrap>
          <Button size="small" type="link" onClick={() => openEdit(record)}>
            {t('common.edit')}
          </Button>
          <Button size="small" type="link" onClick={() => openModel(record)}>
            {t('product.btnThingModel')}
          </Button>
          {record.status === 'draft' && (
            <Button size="small" type="link" onClick={() => changeStatus(record, 'publish')}>
              {t('product.btnPublish')}
            </Button>
          )}
          {record.status === 'published' && (
            <Button size="small" type="link" onClick={() => changeStatus(record, 'disable')}>
              {t('common.disable')}
            </Button>
          )}
          <Popconfirm title={t('common.confirmDeleteProduct')} onConfirm={() => remove(record)}>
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
      <h2 className="iot-page-title">{t('shell.navProduct')}</h2>
      <p className="iot-page-desc">{t('product.desc')}</p>
      <ProTable<ProductVO, { keyword?: string; status?: string }>
        ref={tableRef}
        rowKey="id"
        columns={columns}
        params={filters}
        request={async (query) => {
          const result = await productApi.page({
            keyword: query.keyword,
            status: query.status,
            current: query.current,
            size: query.size,
          });
          return result;
        }}
        search={
          <SearchForm
            items={[
              {
                name: 'keyword',
                label: t('common.keyword'),
                element: (
                  <Input placeholder={`${t('common.name')}/${t('common.code')}`} allowClear />
                ),
              },
              {
                name: 'status',
                label: t('common.status'),
                element: (
                  <Select
                    style={{ width: 120 }}
                    placeholder={t('common.all')}
                    allowClear
                    options={[
                      { value: 'draft', label: t('product.statusDraft') },
                      { value: 'published', label: t('product.statusPublished') },
                      { value: 'disabled', label: t('product.statusDisabled') },
                    ]}
                  />
                ),
              },
            ]}
            onSearch={(values) =>
              setFilters({ keyword: values.keyword as string, status: values.status as string })
            }
            onReset={() => setFilters({})}
          />
        }
        toolbar={
          <Button type="primary" onClick={openCreate}>
            {t('product.btnNew')}
          </Button>
        }
        onError={(error) =>
          message.error(error instanceof Error ? error.message : tt('common.queryFailed'))
        }
      />

      <Modal
        title={editing ? t('product.btnEdit') : t('product.btnNew')}
        open={formOpen}
        onCancel={() => setFormOpen(false)}
        onOk={submitForm}
        confirmLoading={saving}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item
            name="code"
            label={t('product.fieldCode')}
            rules={[
              { required: !editing, message: t('product.codeRequired') },
              {
                pattern: /^[a-z][a-z0-9-]{1,63}$/,
                message: t('product.codePattern'),
              },
            ]}
            extra={editing ? t('product.codeExtraEdit') : t('product.codeExtraNew')}
          >
            <Input disabled={Boolean(editing)} placeholder="temp-sensor-v1" />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('product.colProductName')}
            rules={[{ required: true, message: t('product.nameRequired') }]}
          >
            <Input placeholder={t('product.namePlaceholder')} maxLength={128} />
          </Form.Item>
          <Form.Item name="description" label={t('common.description')}>
            <Input.TextArea rows={3} maxLength={512} placeholder={t('product.descPlaceholder')} />
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        title={t('product.modelTitle', { name: modelProduct?.name ?? '' })}
        open={Boolean(modelProduct)}
        onClose={() => setModelProduct(null)}
        width={720}
        extra={
          <Space>
            <Button onClick={() => setModelProduct(null)}>{t('common.cancel')}</Button>
            <Button type="primary" loading={modelLoading} onClick={saveModel}>
              {t('common.save')}
            </Button>
          </Space>
        }
      >
        <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
          {t('product.modelHint1')}{' '}
          {`{ kind: property|event|service, identifier, name, dataType, spec, required }`}。{' '}
          {t('product.modelHint2')}
        </Typography.Paragraph>
        {modelJson !== '[]' && (
          <Table<ThingModelVO>
            size="small"
            rowKey={(row) => `${row.kind}:${row.identifier}`}
            style={{ marginBottom: 12 }}
            pagination={false}
            dataSource={safeParse(modelJson)}
            columns={[
              { title: t('product.colCategory'), dataIndex: 'kind', width: 90 },
              { title: t('common.identifier'), dataIndex: 'identifier', width: 160 },
              { title: t('product.colName'), dataIndex: 'name' },
              { title: t('product.colDataType'), dataIndex: 'dataType', width: 90 },
            ]}
          />
        )}
        <Input.TextArea
          value={modelJson}
          onChange={(event) => setModelJson(event.target.value)}
          autoSize={{ minRows: 16, maxRows: 28 }}
          className="iot-mono"
          spellCheck={false}
        />
      </Drawer>
    </>
  );
}

/** 预览用：JSON 解析失败返回空数组（不打断编辑） */
function safeParse(json: string): ThingModelVO[] {
  try {
    const parsed = JSON.parse(json) as unknown;
    return Array.isArray(parsed) ? (parsed as ThingModelVO[]) : [];
  } catch {
    return [];
  }
}
