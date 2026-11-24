// 分组 / 泳道管理弹窗：新建分组、就地改名、删除（成员回落未分组）。
// 容器矩形由画布按成员节点包围盒派生，这里只维护分组语义元数据。

import { Button, Input, Modal, Popconfirm, Space, Table, Typography, type TableProps } from 'antd';
import { useState } from 'react';
import { useI18n } from '../../../i18n';
import type { CanvasGroup, CanvasModel } from '../model';

interface GroupModalProps {
  open: boolean;
  model: CanvasModel;
  onClose: () => void;
  /** 新建分组；名称为空时由上层提示并返回 false */
  onCreate: (name: string) => boolean;
  onRename: (key: string, name: string) => void;
  onDelete: (key: string) => void;
}

export default function GroupModal({
  open,
  model,
  onClose,
  onCreate,
  onRename,
  onDelete,
}: GroupModalProps) {
  const { t } = useI18n();
  const [groupName, setGroupName] = useState('');

  const handleCreate = () => {
    if (onCreate(groupName)) {
      setGroupName('');
    }
  };

  const columns: TableProps<CanvasGroup>['columns'] = [
    { title: 'key', dataIndex: 'key', width: 110 },
    {
      title: t('common.name'),
      dataIndex: 'name',
      render: (_, record) => (
        <Input
          size="small"
          value={record.name}
          onChange={(event) => onRename(record.key, event.target.value)}
        />
      ),
    },
    {
      title: t('common.nodeCount'),
      key: 'count',
      width: 90,
      render: (_, record) => model.nodes.filter((node) => node.groupKey === record.key).length,
    },
    {
      title: t('common.action'),
      key: 'action',
      width: 80,
      render: (_, record) => (
        <Popconfirm title={t('panels.deleteGroupTip')} onConfirm={() => onDelete(record.key)}>
          <Button type="link" size="small" danger>
            {t('common.delete')}
          </Button>
        </Popconfirm>
      ),
    },
  ];

  return (
    <Modal title={t('panels.groupTitle')} open={open} footer={null} width={520} onCancel={onClose}>
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        <Space.Compact style={{ width: '100%' }}>
          <Input
            placeholder={t('common.newGroupPlaceholder')}
            value={groupName}
            onChange={(event) => setGroupName(event.target.value)}
            onPressEnter={handleCreate}
          />
          <Button type="primary" onClick={handleCreate}>
            {t('common.create')}
          </Button>
        </Space.Compact>
        <Table
          size="small"
          rowKey="key"
          pagination={false}
          dataSource={model.groups}
          columns={columns}
          locale={{ emptyText: t('common.noGroups') }}
        />
        <Typography.Text type="secondary">
          {t('panels.groupHint')}
        </Typography.Text>
      </Space>
    </Modal>
  );
}
