// 表定义管理页（F4）：按表名称/表编码/状态查询、受控分页，编辑（含列编辑器）/发布/删除/新建表单视图。
// 依赖 F1 冻结契约层 ../../api/form，本文件不改动契约层。
// 说明：后端列表 VO 含 createTime，但冻结契约 TableDefinition 未声明该字段（契约层不改），
//      这里以交叉类型补足列表展示所需字段。

import {
  Alert,
  App,
  Button,
  Card,
  Col,
  Divider,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  type TableProps,
} from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { tableDefinitionApi, type DataType, type TableDefinition } from '../../api/form';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';

/** 列表行：契约 TableDefinition 补足 createTime（后端 VO 携带） */
type TableDefinitionRow = TableDefinition & { createTime?: string };

/** 查询条件：表名称模糊（映射后端 name）/ 表编码等值（映射后端 code）/ 状态 */
interface SearchValues {
  tableName?: string;
  tableCode?: string;
  status?: number;
}

// 选项表只存「值 → 词条键」：译好的文案不能放模块级常量，否则切语言后下拉框不跟。
const STATUS_KEYS: ReadonlyArray<{ value: number; label: MessageKey }> = [
  { value: 1, label: 'status.normal' },
  { value: 0, label: 'status.forbidden' },
];

const DATA_TYPE_KEYS: ReadonlyArray<{ value: DataType; label: MessageKey }> = [
  { value: 'text', label: 'datatype.text' },
  { value: 'textarea', label: 'datatype.textarea' },
  { value: 'number', label: 'datatype.number' },
  { value: 'date', label: 'datatype.date' },
  { value: 'datetime', label: 'datatype.datetime' },
  { value: 'select', label: 'datatype.select' },
  { value: 'bool', label: 'datatype.bool' },
  { value: 'attachment', label: 'datatype.attachment' },
  { value: 'subtable', label: 'datatype.subtable' },
];

const NULLABLE_KEYS: ReadonlyArray<{ value: number; label: MessageKey }> = [
  { value: 1, label: 'nullable.yes' },
  { value: 0, label: 'nullable.no' },
];

const REQUIRED_KEYS: ReadonlyArray<{ value: number; label: MessageKey }> = [
  { value: 1, label: 'required.yes' },
  { value: 0, label: 'required.no' },
];

/** 表编码正则（小写字母开头，仅小写字母/数字/下划线，长度≤40） */
const TABLE_CODE_PATTERN = /^[a-z][a-z0-9_]{0,39}$/;

/** 判断是否为 antd 表单校验错误（此类错误由字段自身提示，无需额外 message） */
function isValidationError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'errorFields' in error;
}

export default function TableDefinitionList() {
  const { t } = useI18n();
  const { message } = App.useApp();
  const statusOptions = STATUS_KEYS.map((item) => ({ value: item.value, label: t(item.label) }));
  const dataTypeOptions = DATA_TYPE_KEYS.map((item) => ({
    value: item.value,
    label: t(item.label),
  }));
  const nullableOptions = NULLABLE_KEYS.map((item) => ({
    value: item.value,
    label: t(item.label),
  }));
  const requiredOptions = REQUIRED_KEYS.map((item) => ({
    value: item.value,
    label: t(item.label),
  }));
  const navigate = useNavigate();

  // 列表数据与受控分页
  const [rows, setRows] = useState<TableDefinitionRow[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(10);
  const [loading, setLoading] = useState(false);
  // 生效中的查询条件（点击「查询」后写入，避免输入即请求）
  const [query, setQuery] = useState<SearchValues>({});

  const [searchForm] = Form.useForm<SearchValues>();

  // 新建/编辑弹窗：编辑前先拉详情回填整列，提交时整体替换 columns
  const [modalOpen, setModalOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<TableDefinitionRow | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<TableDefinition>();

  /** 拉取分页列表（受控分页 + 查询条件；表名称→name、表编码→code、状态→status） */
  const fetchList = useCallback(async () => {
    setLoading(true);
    try {
      const result = await tableDefinitionApi.page({
        current,
        size,
        name: query.tableName,
        code: query.tableCode,
        status: query.status,
      });
      setRows(result.records as TableDefinitionRow[]);
      setTotal(Number(result.total));
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [current, size, query, message]);

  useEffect(() => {
    void fetchList();
  }, [fetchList]);

  /** 查询：写入条件并回到第一页 */
  const handleSearch = (values: SearchValues) => {
    setQuery({ tableName: values.tableName, tableCode: values.tableCode, status: values.status });
    setCurrent(1);
  };

  /** 重置查询条件 */
  const handleReset = () => {
    searchForm.resetFields();
    setQuery({});
    setCurrent(1);
  };

  /** 分页变化：每页条数改变时回到第一页 */
  const handleTableChange: TableProps<TableDefinitionRow>['onChange'] = (pagination) => {
    const nextSize = pagination.pageSize ?? size;
    if (nextSize !== size) {
      setSize(nextSize);
      setCurrent(1);
      return;
    }
    setCurrent(pagination.current ?? 1);
  };

  /** 关闭弹窗并清理编辑态 */
  const closeModal = () => {
    setModalOpen(false);
    setEditRecord(null);
  };

  /** 新建：直接挂载空表单（initialValues 提供默认值） */
  const openCreate = () => {
    setEditRecord(null);
    setModalOpen(true);
  };

  /** 编辑：先拉详情回填，columns 保留每列 id 与 sortNo（后端整体替换） */
  const openEdit = (row: TableDefinitionRow) => {
    if (row.id === undefined) {
      return;
    }
    setEditRecord(row);
    setModalOpen(true);
  };

  // 弹窗打开时回填：编辑拉详情，新建用 initialValues 默认值
  useEffect(() => {
    if (!modalOpen) {
      return;
    }
    if (!editRecord || editRecord.id === undefined) {
      form.resetFields();
      return;
    }
    const id = editRecord.id;
    let cancelled = false;
    setModalLoading(true);
    tableDefinitionApi
      .detail(id)
      .then((detail) => {
        if (cancelled) {
          return;
        }
        form.setFieldsValue({
          tableCode: detail.tableCode,
          tableName: detail.tableName,
          version: detail.version ?? 1,
          status: detail.status ?? 1,
          remark: detail.remark,
          columns: (detail.columns ?? []).map((col) => ({ ...col })),
        });
      })
      .catch((e) => {
        if (cancelled) {
          return;
        }
        message.error((e as Error).message);
        closeModal();
      })
      .finally(() => {
        if (!cancelled) {
          setModalLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [modalOpen, editRecord, form, message]);

  /** 发布：失败时把后端 message 原样展示（如「该表版本已发布…」） */
  const handlePublish = async (row: TableDefinitionRow) => {
    if (row.id === undefined) {
      return;
    }
    try {
      await tableDefinitionApi.publish(row.id);
      message.success(t('table.publishSuccess'));
      void fetchList();
    } catch (e) {
      message.error((e as Error).message);
    }
  };

  /** 删除 */
  const handleDelete = async (row: TableDefinitionRow) => {
    if (row.id === undefined) {
      return;
    }
    try {
      await tableDefinitionApi.remove(row.id);
      message.success(t('table.deleteSuccess'));
      void fetchList();
    } catch (e) {
      message.error((e as Error).message);
    }
  };

  /** 提交：新建 POST / 编辑 PUT（携带全部列，后端整体替换） */
  const handleSubmit = async () => {
    setSaving(true);
    try {
      const values = await form.validateFields();
      const payload: TableDefinition = {
        tableCode: values.tableCode,
        tableName: values.tableName,
        version: values.version,
        status: values.status,
        remark: values.remark,
        columns: values.columns ?? [],
      };
      if (editRecord && editRecord.id !== undefined) {
        await tableDefinitionApi.update(editRecord.id, payload);
        message.success(t('table.saveSuccess'));
      } else {
        await tableDefinitionApi.create(payload);
        message.success(t('table.createSuccess'));
      }
      closeModal();
      void fetchList();
    } catch (e) {
      if (!isValidationError(e)) {
        message.error((e as Error).message);
      }
    } finally {
      setSaving(false);
    }
  };

  const columns: TableProps<TableDefinitionRow>['columns'] = [
    { title: t('table.colCode'), dataIndex: 'tableCode', width: 160 },
    { title: t('table.colName'), dataIndex: 'tableName', width: 180 },
    {
      title: t('common.version'),
      dataIndex: 'version',
      width: 80,
      render: (value: number | undefined) => value ?? '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 90,
      render: (value: number | undefined) =>
        value === 1 ? (
          <Tag color="green">{t('status.normal')}</Tag>
        ) : value === 0 ? (
          <Tag color="red">{t('status.forbidden')}</Tag>
        ) : (
          '-'
        ),
    },
    {
      title: t('common.createTime'),
      dataIndex: 'createTime',
      width: 180,
      render: (value: string | undefined) => value ?? '-',
    },
    {
      title: t('common.action'),
      key: 'action',
      width: 280,
      fixed: 'right',
      render: (_, row) => (
        <Space size={4} wrap>
          <Button type="link" size="small" onClick={() => openEdit(row)}>
            {t('common.edit')}
          </Button>
          <Button type="link" size="small" onClick={() => void handlePublish(row)}>
            {t('form.publish')}
          </Button>
          <Button
            type="link"
            size="small"
            onClick={() => navigate(`/design?tableDefinitionId=${row.id}`)}
          >
            {t('table.newForm')}
          </Button>
          <Popconfirm title={t('table.deleteConfirm')} onConfirm={() => void handleDelete(row)}>
            <Button type="link" size="small" danger>
              {t('common.delete')}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card size="small">
        <Form<SearchValues> form={searchForm} layout="inline" onFinish={handleSearch}>
          <Form.Item name="tableName" label={t('table.colName')}>
            <Input allowClear placeholder={t('common.fuzzyMatch')} style={{ width: 180 }} />
          </Form.Item>
          <Form.Item name="tableCode" label={t('table.colCode')}>
            <Input allowClear placeholder={t('common.exactMatch')} style={{ width: 180 }} />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')}>
            <Select
              allowClear
              placeholder={t('common.all')}
              options={statusOptions}
              style={{ width: 120 }}
            />
          </Form.Item>
          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                {t('common.query')}
              </Button>
              <Button onClick={handleReset}>{t('common.reset')}</Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>

      <Card
        size="small"
        title={t('table.listTitle')}
        extra={
          <Button type="primary" onClick={openCreate}>
            {t('table.new')}
          </Button>
        }
      >
        <Table<TableDefinitionRow>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={rows}
          scroll={{ x: 1000 }}
          onChange={handleTableChange}
          pagination={{
            current,
            pageSize: size,
            total,
            showSizeChanger: true,
            showTotal: (count) => t('common.total', { count }),
          }}
        />
      </Card>

      <Modal
        open={modalOpen}
        title={editRecord ? t('table.editTitle') : t('table.createTitle')}
        width={1000}
        destroyOnClose
        maskClosable={false}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
        confirmLoading={saving}
        onOk={() => void handleSubmit()}
        onCancel={closeModal}
      >
        <Spin spinning={modalLoading}>
          <Form<TableDefinition>
            form={form}
            layout="vertical"
            initialValues={{ version: 1, status: 1, columns: [] }}
          >
            <Row gutter={16}>
              <Col span={8}>
                <Form.Item
                  name="tableCode"
                  label={t('table.colCode')}
                  rules={[
                    { required: true, message: t('table.codeRequired') },
                    {
                      pattern: TABLE_CODE_PATTERN,
                      message: t('table.codePattern'),
                    },
                  ]}
                >
                  <Input placeholder={t('table.codePlaceholder')} />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item
                  name="tableName"
                  label={t('table.colName')}
                  rules={[{ required: true, message: t('table.nameRequired') }]}
                >
                  <Input placeholder={t('table.namePlaceholder')} />
                </Form.Item>
              </Col>
              <Col span={4}>
                <Form.Item name="version" label={t('common.version')}>
                  <InputNumber min={1} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col span={4}>
                <Form.Item name="status" label={t('common.status')}>
                  <Select options={statusOptions} />
                </Form.Item>
              </Col>
            </Row>
            <Form.Item name="remark" label={t('common.remark')}>
              <Input.TextArea rows={2} />
            </Form.Item>

            <Divider orientation="left">{t('table.definitions')}</Divider>
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 12 }}
              message={t('table.alertTitle')}
              description={t('table.alertDescription')}
            />
            <Form.List name="columns">
              {(fields, { add, remove }) => (
                <>
                  {fields.map(({ key, name, ...restField }) => (
                    <div
                      key={key}
                      style={{
                        border: '1px solid #f0f0f0',
                        borderRadius: 6,
                        padding: '12px 12px 0',
                        marginBottom: 12,
                      }}
                    >
                      {/* 保留列 id，提交时后端整体替换 columns 并据此更新既有列 */}
                      <Form.Item {...restField} name={[name, 'id']} hidden>
                        <Input />
                      </Form.Item>
                      <Row gutter={12}>
                        <Col span={6}>
                          <Form.Item
                            {...restField}
                            name={[name, 'columnCode']}
                            label={t('table.columnCode')}
                            rules={[{ required: true, message: t('table.columnCodeRequired') }]}
                          >
                            <Input placeholder={t('table.columnCodePlaceholder')} />
                          </Form.Item>
                        </Col>
                        <Col span={6}>
                          <Form.Item
                            {...restField}
                            name={[name, 'columnName']}
                            label={t('table.columnName')}
                            rules={[{ required: true, message: t('table.columnNameRequired') }]}
                          >
                            <Input placeholder={t('table.columnNamePlaceholder')} />
                          </Form.Item>
                        </Col>
                        <Col span={4}>
                          <Form.Item
                            {...restField}
                            name={[name, 'dataType']}
                            label={t('table.storageType')}
                          >
                            <Select options={dataTypeOptions} />
                          </Form.Item>
                        </Col>
                        <Col span={8}>
                          <Form.Item noStyle shouldUpdate>
                            {() => {
                              const dataType = form.getFieldValue(['columns', name, 'dataType']) as
                                DataType | undefined;
                              if (dataType === 'number') {
                                return (
                                  <Row gutter={12}>
                                    <Col span={12}>
                                      <Form.Item
                                        {...restField}
                                        name={[name, 'precision']}
                                        label={t('table.precision')}
                                      >
                                        <InputNumber min={1} style={{ width: '100%' }} />
                                      </Form.Item>
                                    </Col>
                                    <Col span={12}>
                                      <Form.Item
                                        {...restField}
                                        name={[name, 'scale']}
                                        label={t('table.scale')}
                                      >
                                        <InputNumber min={0} style={{ width: '100%' }} />
                                      </Form.Item>
                                    </Col>
                                  </Row>
                                );
                              }
                              if (dataType === 'text') {
                                return (
                                  <Form.Item
                                    {...restField}
                                    name={[name, 'length']}
                                    label={t('table.length')}
                                  >
                                    <InputNumber min={1} style={{ width: '100%' }} />
                                  </Form.Item>
                                );
                              }
                              return null;
                            }}
                          </Form.Item>
                        </Col>
                      </Row>
                      <Row gutter={12}>
                        <Col span={3}>
                          <Form.Item
                            {...restField}
                            name={[name, 'nullable']}
                            label={t('table.nullable')}
                          >
                            <Select options={nullableOptions} />
                          </Form.Item>
                        </Col>
                        <Col span={3}>
                          <Form.Item
                            {...restField}
                            name={[name, 'required']}
                            label={t('table.required')}
                          >
                            <Select options={requiredOptions} />
                          </Form.Item>
                        </Col>
                        <Col span={3}>
                          <Form.Item
                            {...restField}
                            name={[name, 'sortNo']}
                            label={t('common.sortNo')}
                          >
                            <InputNumber min={0} style={{ width: '100%' }} />
                          </Form.Item>
                        </Col>
                        <Col span={3}>
                          <Form.Item
                            {...restField}
                            name={[name, 'status']}
                            label={t('common.status')}
                          >
                            <Select options={statusOptions} />
                          </Form.Item>
                        </Col>
                        <Col span={4}>
                          <Form.Item
                            {...restField}
                            name={[name, 'defaultValue']}
                            label={t('table.defaultValue')}
                          >
                            <Input />
                          </Form.Item>
                        </Col>
                        <Col span={5}>
                          <Form.Item
                            {...restField}
                            name={[name, 'remark']}
                            label={t('common.remark')}
                          >
                            <Input />
                          </Form.Item>
                        </Col>
                        <Col span={3}>
                          <Form.Item label=" " colon={false}>
                            <Button danger onClick={() => remove(name)}>
                              {t('common.delete')}
                            </Button>
                          </Form.Item>
                        </Col>
                      </Row>
                    </div>
                  ))}
                  <Button
                    type="dashed"
                    block
                    onClick={() =>
                      add({
                        dataType: 'text',
                        nullable: 1,
                        required: 0,
                        sortNo: fields.length,
                        status: 1,
                      })
                    }
                  >
                    {t('table.addColumn')}
                  </Button>
                </>
              )}
            </Form.List>
          </Form>
        </Spin>
      </Modal>
    </Space>
  );
}
