// 页面树：展示空间内的页面/目录层级，支持拖拽移动

import type { EntityId } from '@bluewhale/whale-common-tools';
import { App, Tag, Tree, Typography } from 'antd';
import type { TreeDataNode, TreeProps } from 'antd';
import { FileTextOutlined, FolderOutlined, LockOutlined } from '@ant-design/icons';
import { pageApi } from '../api/page';
import type { DocPageTree } from '../api/types';
import { useI18n } from '../i18n';
import { STATUS_COLOR, statusLabel } from '../utils/docLabels';
import { tt } from '../i18n/t';

const { Text } = Typography;

/** 转换为 antd 树节点 */
function toTreeData(pages: DocPageTree[]): TreeDataNode[] {
  return pages.map((page) => ({
    key: String(page.id),
    title: (
      <span className="doc-tree-title">
        <span className="doc-tree-title-text">{page.title}</span>
        {page.restricted && (
          <Tag color="red" style={{ marginInlineStart: 6 }} icon={<LockOutlined />}>
            {tt('tree.restricted')}
          </Tag>
        )}
        {page.status !== 'PUBLISHED' && (
          <Tag color={STATUS_COLOR[page.status]} style={{ marginInlineStart: 6 }}>
            {statusLabel(page.status)}
          </Tag>
        )}
      </span>
    ),
    icon: page.pageType === 'FOLDER' ? <FolderOutlined /> : <FileTextOutlined />,
    children: toTreeData(page.children ?? []),
  }));
}

/** 按 ID 查找节点 */
function findNode(pages: DocPageTree[], id: EntityId): DocPageTree | undefined {
  for (const page of pages) {
    if (page.id === id) {
      return page;
    }
    const child = findNode(page.children ?? [], id);
    if (child) {
      return child;
    }
  }
  return undefined;
}

/** 页面树属性 */
interface PageTreeProps {
  pages: DocPageTree[];
  selectedId?: EntityId;
  canEdit: boolean;
  onSelect: (pageId: string) => void;
  onRefresh: () => void;
}

export default function PageTree({
  pages,
  selectedId,
  canEdit,
  onSelect,
  onRefresh,
}: PageTreeProps) {
  const { message } = App.useApp();
  const { t } = useI18n();

  const handleDrop: TreeProps['onDrop'] = async (info) => {
    if (!canEdit) {
      return;
    }
    const dragId = String(info.dragNode.key);
    const targetId = String(info.node.key);
    const target = findNode(pages, targetId);
    const parentId = info.dropPosition === 0 ? targetId : (target?.parentId ?? 0);
    if (dragId === String(parentId)) {
      return;
    }
    try {
      await pageApi.move(dragId, parentId);
      message.success(t('tree.moved'));
      onRefresh();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  if (pages.length === 0) {
    return <Text type="secondary">{t('tree.empty')}</Text>;
  }

  return (
    <Tree
      blockNode
      showIcon
      draggable={canEdit}
      treeData={toTreeData(pages)}
      selectedKeys={selectedId ? [String(selectedId)] : []}
      onSelect={(keys) => {
        const key = keys[0];
        if (key) {
          onSelect(String(key));
        }
      }}
      onDrop={handleDrop}
    />
  );
}
