// 角色管理（只读）：分页 + 关键字查询；授权调整仍由管理端 whale-admin 承担
import { useCallback, useEffect, useState } from 'react';
import { App, Input, Space, Table, Tag } from 'antd';
import type { TableProps } from 'antd';
import { pageRoles, type RoleVO } from '../../api/system';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

interface RoleQuery {
  current: number;
  size: number;
  keyword: string;
}

export default function RoleList() {
  const { t } = useI18n();
  const { message } = App.useApp();
  // 状态文案在组件内取：模块级常量会把文案冻在首次渲染的语言上
  const statusLabel: Record<number, string> = {
    0: t('system.status.disabled'),
    1: t('system.status.enabled'),
  };
  const [data, setData] = useState<RoleVO[]>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState<RoleQuery>({ current: 1, size: 10, keyword: '' });
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageRoles({
        current: query.current,
        size: query.size,
        keyword: query.keyword || undefined,
      });
      setData(result.records);
      setTotal(Number(result.total));
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('system.role.queryFailed'));
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [query, message]);

  useEffect(() => {
    void load();
  }, [load]);

  const columns: TableProps<RoleVO>['columns'] = [
    { title: t('system.role.col.code'), dataIndex: 'roleCode', key: 'roleCode' },
    { title: t('system.role.col.name'), dataIndex: 'roleName', key: 'roleName' },
    { title: t('system.role.col.description'), dataIndex: 'description', key: 'description' },
    { title: t('system.col.sort'), dataIndex: 'sortNo', key: 'sortNo', width: 80 },
    {
      title: t('system.col.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value?: number) => (
        <Tag color={value === 1 ? 'success' : 'default'}>{statusLabel[value ?? -1] ?? '-'}</Tag>
      ),
    },
    { title: t('system.col.createTime'), dataIndex: 'createTime', key: 'createTime', width: 180 },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Input.Search
        allowClear
        placeholder={t('system.role.search')}
        style={{ maxWidth: 360 }}
        onSearch={(value) => setQuery((prev) => ({ ...prev, current: 1, keyword: value.trim() }))}
      />
      <Table<RoleVO>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={{
          current: query.current,
          pageSize: query.size,
          total,
          showSizeChanger: true,
          onChange: (page, pageSize) =>
            setQuery((prev) => ({ ...prev, current: page, size: pageSize })),
        }}
      />
    </Space>
  );
}
