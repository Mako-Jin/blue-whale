// 空间工作台：左侧页面树与新建入口，右侧页面编辑器

import { parseEntityId, type EntityId } from '@bluewhale/whale-common-tools';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  App,
  Button,
  Card,
  Empty,
  Form,
  Input,
  Layout,
  List,
  Modal,
  Space,
  Spin,
  Tag,
  TreeSelect,
  Typography,
} from 'antd';
import {
  ArrowLeftOutlined,
  ClockCircleOutlined,
  DeleteOutlined,
  FileAddOutlined,
  FolderAddOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { hasPermission } from '../api/client';
import { insightApi } from '../api/insight';
import { pageApi } from '../api/page';
import { spaceApi } from '../api/space';
import type { DocPageTree, DocPageType, DocRecent, DocSpace } from '../api/types';
import { formatTime } from '../utils/docContent';
import { roleLabel, visibilityLabel } from '../utils/docLabels';
import { useI18n } from '../i18n';
import DocEditor from '../components/DocEditor';
import MemberPanel from '../components/MemberPanel';
import PageTree from '../components/PageTree';
import RecycleBin from '../components/RecycleBin';

const { Text } = Typography;
const { Sider, Content } = Layout;

/** 新建页面表单项 */
interface CreateFormValues {
  title: string;
  parentId: EntityId;
}

/** 树选择节点 */
interface ParentOption {
  title: string;
  value: EntityId;
  children?: ParentOption[];
}

/** 递归查找首个页面节点（目录不作为默认打开的目标） */
function findFirstPage(nodes: DocPageTree[]): DocPageTree | undefined {
  for (const node of nodes) {
    if (node.pageType === 'PAGE') {
      return node;
    }
    const child = findFirstPage(node.children ?? []);
    if (child) {
      return child;
    }
  }
  return undefined;
}

/** 取首个节点（空间只有目录时用于默认选中） */
function findFirstNode(nodes: DocPageTree[]): DocPageTree | undefined {
  return nodes[0];
}

/** 转换父节点选项 */
function toParentOptions(nodes: DocPageTree[]): ParentOption[] {
  return nodes.map((node) => ({
    title: `${node.pageType === 'FOLDER' ? '📁' : '📄'} ${node.title}`,
    value: node.id,
    children: toParentOptions(node.children ?? []),
  }));
}

export default function Workspace() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const { spaceId: spaceIdParam } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const spaceId = parseEntityId(spaceIdParam);

  const [form] = Form.useForm<CreateFormValues>();
  const [space, setSpace] = useState<DocSpace | null>(null);
  const [pages, setPages] = useState<DocPageTree[]>([]);
  const [loading, setLoading] = useState(true);
  const [treeLoading, setTreeLoading] = useState(false);
  const [memberOpen, setMemberOpen] = useState(false);
  const [recycleOpen, setRecycleOpen] = useState(false);
  const [createType, setCreateType] = useState<DocPageType | null>(null);
  const [creating, setCreating] = useState(false);
  const [recentOpen, setRecentOpen] = useState(false);
  const [recentItems, setRecentItems] = useState<DocRecent[]>([]);
  const [recentLoading, setRecentLoading] = useState(false);

  const selectedId = parseEntityId(searchParams.get('pageId')) ?? undefined;
  const selectedRef = useRef<string | undefined>(selectedId);

  useEffect(() => {
    selectedRef.current = selectedId;
  }, [selectedId]);

  const canContribute = useMemo(
    () =>
      Boolean(
        space?.memberRole && space.memberRole !== 'READER' && hasPermission('sys:doc:page:add'),
      ),
    [space?.memberRole],
  );
  const canManageMember = useMemo(
    () => Boolean(space?.memberRole && hasPermission('sys:doc:member:list')),
    [space?.memberRole],
  );
  const canManageRecycle = useMemo(
    () =>
      Boolean(
        space?.memberRole &&
        (space.memberRole === 'OWNER' || space.memberRole === 'ADMIN') &&
        hasPermission('sys:doc:page:delete'),
      ),
    [space?.memberRole],
  );

  /** 切换当前页面（写入 URL，便于分享与刷新恢复） */
  const selectPage = useCallback(
    (pageId: string) => {
      selectedRef.current = pageId;
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set('pageId', String(pageId));
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  /** 清除当前选中页面（页面删除后回到空态） */
  const clearPage = useCallback(() => {
    selectedRef.current = undefined;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('pageId');
        return next;
      },
      { replace: true },
    );
  }, [setSearchParams]);

  /** 首次加载且 URL 未带 pageId 时自动打开首个节点 */
  const autoSelect = useCallback(
    (tree: DocPageTree[]) => {
      if (selectedRef.current || tree.length === 0) {
        return;
      }
      const target = findFirstPage(tree) ?? findFirstNode(tree);
      if (target) {
        selectPage(String(target.id));
      }
    },
    [selectPage],
  );

  const loadTree = useCallback(async () => {
    if (!spaceId) {
      return;
    }
    setTreeLoading(true);
    try {
      const tree = await pageApi.tree(spaceId);
      setPages(tree);
      autoSelect(tree);
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setTreeLoading(false);
    }
  }, [spaceId, autoSelect, message]);

  const load = useCallback(async () => {
    if (!spaceId) {
      return;
    }
    setLoading(true);
    try {
      setSpace(await spaceApi.detail(spaceId));
      await loadTree();
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, [spaceId, loadTree, message]);

  useEffect(() => {
    if (spaceId) {
      void load();
    }
  }, [spaceId, load]);

  /** 打开最近访问弹窗（跨空间，点击跳转到对应页面） */
  const openRecent = async () => {
    setRecentOpen(true);
    setRecentLoading(true);
    try {
      setRecentItems(await insightApi.recent(10));
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setRecentLoading(false);
    }
  };

  /** 打开新建弹窗：页面或目录 */
  const openCreate = (type: DocPageType) => {
    setCreateType(type);
    form.resetFields();
    form.setFieldsValue({ parentId: 0, title: '' });
  };

  const submitCreate = async () => {
    if (!createType || !spaceId) {
      return;
    }
    const values = await form.validateFields();
    setCreating(true);
    try {
      const created = await pageApi.create({
        spaceId,
        parentId: values.parentId ?? 0,
        title: values.title.trim(),
        pageType: createType,
      });
      message.success(
        createType === 'FOLDER' ? t('workspace.folderCreated') : t('workspace.pageCreated'),
      );
      setCreateType(null);
      await loadTree();
      selectPage(String(created.id));
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setCreating(false);
    }
  };

  if (!spaceId) {
    return <Empty description={t('workspace.invalidSpace')} style={{ padding: 48 }} />;
  }

  if (loading && !space) {
    return (
      <div style={{ padding: 64, textAlign: 'center' }}>
        <Spin />
      </div>
    );
  }

  if (!space) {
    return <Empty description={t('workspace.spaceUnavailable')} style={{ padding: 48 }} />;
  }

  const parentOptions: ParentOption[] = [
    { title: t('workspace.rootFolder'), value: 0, children: toParentOptions(pages) },
  ];

  return (
    <Layout className="doc-workspace" style={{ background: '#f5f6f8' }}>
      <Sider className="doc-workspace-sider" width={300} theme="light">
        <div className="doc-workspace-space">
          <Link to="/spaces" className="doc-workspace-back">
            <ArrowLeftOutlined /> {t('workspace.backToSpaces')}
          </Link>
          <Typography.Title level={5} style={{ margin: '8px 0 4px' }}>
            {space.icon || '📄'} {space.name}
          </Typography.Title>
          <Space size={4} wrap>
            <Tag color={space.visibility === 'PUBLIC' ? 'blue' : 'default'}>
              {visibilityLabel(space.visibility)}
            </Tag>
            {space.memberRole && <Tag color="green">{roleLabel(space.memberRole)}</Tag>}
          </Space>
          {space.description && (
            <Text
              type="secondary"
              className="doc-workspace-desc"
              ellipsis={{ tooltip: space.description }}
            >
              {space.description}
            </Text>
          )}
        </div>

        <div className="doc-workspace-actions">
          {canContribute && (
            <>
              <Button block icon={<FileAddOutlined />} onClick={() => openCreate('PAGE')}>
                {t('workspace.newPage')}
              </Button>
              <Button block icon={<FolderAddOutlined />} onClick={() => openCreate('FOLDER')}>
                {t('workspace.newFolder')}
              </Button>
            </>
          )}
          {canManageMember && (
            <Button block icon={<TeamOutlined />} onClick={() => setMemberOpen(true)}>
              {t('workspace.members')}
            </Button>
          )}
          {canManageRecycle && (
            <Button block icon={<DeleteOutlined />} onClick={() => setRecycleOpen(true)}>
              {t('workspace.recycle')}
            </Button>
          )}
          <Button block icon={<ClockCircleOutlined />} onClick={() => void openRecent()}>
            {t('workspace.recent')}
          </Button>
        </div>

        <div className="doc-workspace-tree">
          <Spin spinning={treeLoading}>
            <PageTree
              pages={pages}
              selectedId={selectedId}
              canEdit={canContribute}
              onSelect={selectPage}
              onRefresh={() => void loadTree()}
            />
          </Spin>
        </div>
      </Sider>

      <Content className="doc-workspace-content">
        <Card style={{ minHeight: '100%' }} styles={{ body: { padding: 24 } }}>
          {selectedId ? (
            <DocEditor
              key={selectedId}
              pageId={selectedId}
              onTreeChange={() => void loadTree()}
              onDeleted={clearPage}
            />
          ) : (
            <Empty description={t('workspace.selectPageHint')} style={{ padding: 64 }} />
          )}
        </Card>
      </Content>

      <MemberPanel space={space} open={memberOpen} onClose={() => setMemberOpen(false)} />

      <RecycleBin
        spaceId={space.id}
        open={recycleOpen}
        onClose={() => setRecycleOpen(false)}
        onChanged={loadTree}
      />

      <Modal
        title={t('workspace.recentTitle')}
        open={recentOpen}
        onCancel={() => setRecentOpen(false)}
        footer={null}
        width={560}
        destroyOnHidden
      >
        <Spin spinning={recentLoading}>
          <List
            dataSource={recentItems}
            locale={{ emptyText: <Empty description={t('workspace.recentEmpty')} /> }}
            renderItem={(item) => (
              <List.Item>
                <List.Item.Meta
                  title={
                    <Link
                      to={`/space/${item.spaceId}?pageId=${item.pageId}`}
                      onClick={() => setRecentOpen(false)}
                    >
                      {item.title}
                    </Link>
                  }
                  description={t('workspace.recentMeta', {
                    space: item.spaceName,
                    slug: item.slug,
                    time: formatTime(item.visitedAt),
                  })}
                />
              </List.Item>
            )}
          />
        </Spin>
      </Modal>

      <Modal
        title={createType === 'FOLDER' ? t('workspace.newFolder') : t('workspace.newPage')}
        open={Boolean(createType)}
        confirmLoading={creating}
        onOk={() => void submitCreate()}
        onCancel={() => setCreateType(null)}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            name="title"
            label={t('common.title')}
            rules={[
              { required: true, message: t('workspace.titleRequired') },
              { max: 200, message: t('common.maxChars', { count: 200 }) },
            ]}
          >
            <Input
              placeholder={
                createType === 'FOLDER'
                  ? t('workspace.folderPlaceholder')
                  : t('workspace.pagePlaceholder')
              }
              autoFocus
            />
          </Form.Item>
          <Form.Item name="parentId" label={t('workspace.parentNode')} initialValue={0}>
            <TreeSelect
              treeData={parentOptions}
              treeDefaultExpandAll
              placeholder={t('workspace.parentPlaceholder')}
              allowClear
            />
          </Form.Item>
        </Form>
      </Modal>
    </Layout>
  );
}
