// 菜单管理（只读）：树形表格展示菜单层级、路径、类型与权限码；维护仍由管理端 whale-admin 承担
import { useCallback, useEffect, useState } from 'react';
import { App, Button, Space, Table, Tag } from 'antd';
import type { TableProps } from 'antd';
import { treeMenus, type MenuVO } from '../../api/system';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

export default function MenuList() {
  const { t } = useI18n();
  const { message } = App.useApp();
  // 类型与状态文案在组件内取：模块级常量会把文案冻在首次渲染的语言上
  const typeLabel: Record<string, string> = {
    DIR: t('system.menuType.dir'),
    MENU: t('system.menuType.menu'),
  };
  const statusLabel: Record<number, string> = {
    0: t('system.status.disabled'),
    1: t('system.status.enabled'),
  };
  const [data, setData] = useState<MenuVO[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await treeMenus());
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('system.menu.queryFailed'));
      setData([]);
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void load();
  }, [load]);

  const columns: TableProps<MenuVO>['columns'] = [
    { title: t('system.menu.col.name'), dataIndex: 'name', key: 'name' },
    { title: t('system.menu.col.path'), dataIndex: 'path', key: 'path' },
    { title: t('system.menu.col.component'), dataIndex: 'component', key: 'component' },
    {
      title: t('system.col.type'),
      dataIndex: 'menuType',
      key: 'menuType',
      width: 90,
      render: (value?: string) => <Tag>{typeLabel[value ?? ''] ?? value ?? '-'}</Tag>,
    },
    {
      title: t('system.menu.col.permissionCode'),
      dataIndex: 'permissionCode',
      key: 'permissionCode',
    },
    { title: t('system.col.sort'), dataIndex: 'sort', key: 'sort', width: 80 },
    {
      title: t('system.col.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value?: number) => (
        <Tag color={value === 1 ? 'success' : 'default'}>{statusLabel[value ?? -1] ?? '-'}</Tag>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Button onClick={() => void load()}>{t('system.refresh')}</Button>
      <Table<MenuVO>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
        childrenColumnName="children"
      />
    </Space>
  );
}
