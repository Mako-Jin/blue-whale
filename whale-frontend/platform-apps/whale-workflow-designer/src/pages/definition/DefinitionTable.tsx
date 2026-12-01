// 流程定义列表区：查询表单 + 受控分页表格，行内提供设计 / 发起 / 校验 / BPMN 导出 / 编辑 / 删除。

import { Button, Card, Form, Input, Popconfirm, Space, Table, Tag, type TableProps } from 'antd';
import { useNavigate } from 'react-router-dom';
import type { ProcessDefinition } from '../../api/workflow';
import { useI18n } from '../../i18n';
import type { SearchValues } from './constants';
import type { DefinitionListController } from './useDefinitionList';

interface DefinitionTableProps {
  controller: DefinitionListController;
}

export default function DefinitionTable({ controller }: DefinitionTableProps) {
  const navigate = useNavigate();
  const { t } = useI18n();
  const {
    rows,
    total,
    query,
    loading,
    searchForm,
    handleSearch,
    handleReset,
    handleTableChange,
    openCreate,
    openBpmn,
    openValidate,
    handleExport,
    openEdit,
    handleDelete,
    exportingId,
  } = controller;

  const columns: TableProps<ProcessDefinition>['columns'] = [
    { title: t('common.code'), dataIndex: 'code', width: 180 },
    { title: t('common.name'), dataIndex: 'name', width: 180 },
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
          <Tag color="green">{t('enum.definitionStatus.enabled')}</Tag>
        ) : (
          <Tag>{t('enum.definitionStatus.disabled')}</Tag>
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
      width: 340,
      render: (_, row) => (
        <Space size={4} wrap>
          <Button type="link" size="small" onClick={() => navigate(`/design/${row.id}`)}>
            {t('definition.design')}
          </Button>
          <Button
            type="link"
            size="small"
            onClick={() => navigate(`/start?definitionId=${row.id}`)}
          >
            {t('definition.start')}
          </Button>
          <Button type="link" size="small" onClick={() => void openValidate(row)}>
            {t('definition.validate')}
          </Button>
          <Button
            type="link"
            size="small"
            loading={exportingId === row.id}
            onClick={() => void handleExport(row)}
          >
            {t('definition.exportBpmn')}
          </Button>
          <Button type="link" size="small" onClick={() => openEdit(row)}>
            {t('common.edit')}
          </Button>
          <Popconfirm
            title={t('definition.confirmDelete')}
            okText={t('common.delete')}
            cancelText={t('common.cancel')}
            onConfirm={() => void handleDelete(row)}
          >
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
          <Form.Item name="code" label={t('common.code')}>
            <Input allowClear placeholder={t('common.exactMatch')} style={{ width: 180 }} />
          </Form.Item>
          <Form.Item name="name" label={t('common.name')}>
            <Input allowClear placeholder={t('common.fuzzyMatch')} style={{ width: 180 }} />
          </Form.Item>
          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                {t('common.search')}
              </Button>
              <Button onClick={handleReset}>{t('common.reset')}</Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>

      <Card
        size="small"
        title={t('definition.listTitle')}
        extra={
          <Space>
            <Button onClick={openBpmn}>{t('definition.importBpmn')}</Button>
            <Button type="primary" onClick={openCreate}>
              {t('definition.createTitle')}
            </Button>
          </Space>
        }
      >
        <Table<ProcessDefinition>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={rows}
          onChange={handleTableChange}
          pagination={{
            current: query.current,
            pageSize: query.size,
            total,
            showSizeChanger: true,
            showTotal: (count) => t('common.total', { count }),
          }}
        />
      </Card>
    </Space>
  );
}
