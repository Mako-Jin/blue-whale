// 接口资源管理页：资源总览 / 治理操作（绑定权限、白名单、治理状态、对外可见）/ 接口文档两态设置
// 操作按钮按权限码渲染（sys:auth:resource:list / edit / whitelist / sync），无权限自动隐藏

import {
  App,
  Button,
  Card,
  Col,
  Descriptions,
  Form,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Statistic,
  Switch,
  Tag,
  Tooltip,
  type TableProps,
} from 'antd';
import { useEffect, useRef, useState } from 'react';
import { ProTable, SearchForm, usePermission, type ProTableRef } from '@bluewhale/whale-ui';
import {
  changeResourceAccessMode,
  changeResourceVisibility,
  getDocSetting,
  getResourceDiff,
  getResourceStats,
  pageResources,
  replaceResourcePermissions,
  updateDocSetting,
  whitelistResource,
  type ApiDocSettingVO,
  type ApiDocMode,
  type ResourceAccessMode,
  type ResourceDiffVO,
  type ResourceStatsVO,
  type ResourceVO,
} from '../../../api/resource';
import { useI18n } from '../../../i18n';
import OpenApiDocDrawer from './OpenApiDocDrawer';

interface ResourceQuery {
  serviceName?: string;
  resourceType?: string;
  accessMode?: string;
  visibility?: string;
  keyword?: string;
  docView?: boolean;
}

interface BindFormValues {
  permCodes: string[];
}

interface WhitelistFormValues {
  remark: string;
}

/** 治理状态标签颜色 */
const ACCESS_MODE_COLOR: Record<string, string> = {
  PERMISSION: 'blue',
  AUTHENTICATED: 'cyan',
  WHITELIST: 'green',
  INTERNAL: 'purple',
  ABAC: 'orange',
  UNGOVERNED: 'red',
};

const RESOURCE_TYPES = ['API', 'DATA_OBJECT', 'FIELD', 'MENU', 'BUTTON'];
const ACCESS_MODES: ResourceAccessMode[] = [
  'PERMISSION',
  'AUTHENTICATED',
  'WHITELIST',
  'INTERNAL',
  'ABAC',
  'UNGOVERNED',
];
const VISIBILITIES = ['INTERNAL', 'EXTERNAL'];
const DOC_MODES: ApiDocMode[] = ['AUTO', 'EXTERNAL_ONLY', 'ALL'];

export default function ResourceList() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const { has } = usePermission();
  const tableRef = useRef<ProTableRef>(null);

  const [filters, setFilters] = useState<ResourceQuery>({});
  const [stats, setStats] = useState<ResourceStatsVO | null>(null);
  const [diff, setDiff] = useState<ResourceDiffVO | null>(null);
  const [docSetting, setDocSetting] = useState<ApiDocSettingVO | null>(null);
  const [docMode, setDocMode] = useState<string>('AUTO');

  const [bindRecord, setBindRecord] = useState<ResourceVO | null>(null);
  const [whitelistRecord, setWhitelistRecord] = useState<ResourceVO | null>(null);
  const [docTarget, setDocTarget] = useState<{
    serviceName?: string;
    httpMethod?: string;
    pathPattern?: string;
  } | null>(null);
  const [bindForm] = Form.useForm<BindFormValues>();
  const [whitelistForm] = Form.useForm<WhitelistFormValues>();

  const showError = (error: unknown, fallback: string) => {
    message.error(error instanceof Error ? error.message : fallback);
  };

  const loadOverview = async () => {
    try {
      const [statsData, diffData, docData] = await Promise.all([
        getResourceStats(),
        getResourceDiff(),
        getDocSetting(),
      ]);
      setStats(statsData);
      setDiff(diffData);
      setDocSetting(docData);
      setDocMode(docData.docMode);
    } catch (error) {
      showError(error, t('resource.msg.loadFailed'));
    }
  };

  useEffect(() => {
    void loadOverview();
    // 仅在挂载时加载概览；其余刷新由操作后主动触发
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshAll = () => {
    tableRef.current?.reload();
    void loadOverview();
  };

  const handleSaveDocMode = async () => {
    try {
      const saved = await updateDocSetting(docMode);
      setDocSetting(saved);
      message.success(t('resource.doc.saved'));
      tableRef.current?.reload();
    } catch (error) {
      showError(error, t('resource.doc.saveFailed'));
    }
  };

  const handleChangeAccessMode = async (row: ResourceVO, accessMode: string) => {
    try {
      await changeResourceAccessMode(row.id, accessMode);
      message.success(t('resource.msg.accessModeChanged'));
      refreshAll();
    } catch (error) {
      showError(error, t('resource.msg.actionFailed'));
    }
  };

  const handleToggleVisibility = async (row: ResourceVO) => {
    const target = row.visibility === 'EXTERNAL' ? 'INTERNAL' : 'EXTERNAL';
    try {
      await changeResourceVisibility(row.id, target);
      message.success(t('resource.msg.visibilityChanged'));
      tableRef.current?.reload();
    } catch (error) {
      showError(error, t('resource.msg.actionFailed'));
    }
  };

  const handleBindSubmit = async () => {
    if (!bindRecord) {
      return;
    }
    const values = await bindForm.validateFields();
    const codes = (values.permCodes ?? []).map((code) => code.trim()).filter(Boolean);
    if (codes.length === 0) {
      message.warning(t('resource.bind.needAtLeastOne'));
      return;
    }
    try {
      await replaceResourcePermissions(bindRecord.id, codes);
      message.success(t('resource.bind.saved'));
      setBindRecord(null);
      refreshAll();
    } catch (error) {
      showError(error, t('resource.bind.failed'));
    }
  };

  const handleWhitelistSubmit = async () => {
    if (!whitelistRecord) {
      return;
    }
    const values = await whitelistForm.validateFields();
    try {
      await whitelistResource(whitelistRecord.id, values.remark);
      message.success(t('resource.whitelist.saved'));
      setWhitelistRecord(null);
      refreshAll();
    } catch (error) {
      showError(error, t('resource.whitelist.failed'));
    }
  };

  const canEdit = has('sys:auth:resource:edit');
  const canWhitelist = has('sys:auth:resource:whitelist');
  const canSync = has('sys:auth:resource:sync');

  const columns: TableProps<ResourceVO>['columns'] = [
    {
      title: t('resource.col.name'),
      key: 'resourceName',
      width: 240,
      render: (_, row) => (
        <Space direction="vertical" size={0}>
          <span>{row.resourceName}</span>
          <Tooltip title={row.resourceKey}>
            <span style={{ color: '#999', fontSize: 12 }}>{row.resourceKey}</span>
          </Tooltip>
        </Space>
      ),
    },
    {
      title: t('resource.col.path'),
      key: 'path',
      width: 260,
      render: (_, row) => (
        <Space size={4}>
          <Tag color="geekblue">{row.httpMethod ?? '-'}</Tag>
          <span>{row.pathPattern ?? '-'}</span>
        </Space>
      ),
    },
    { title: t('resource.col.service'), dataIndex: 'serviceName', width: 160 },
    {
      title: t('resource.col.accessMode'),
      key: 'accessMode',
      width: 120,
      render: (_, row) => (
        <Tag color={ACCESS_MODE_COLOR[row.accessMode] ?? 'default'}>
          {t(`resource.accessMode.${row.accessMode}` as never) || row.accessMode}
        </Tag>
      ),
    },
    {
      title: t('resource.col.visibility'),
      key: 'visibility',
      width: 130,
      render: (_, row) => (
        <Tag color={row.visibility === 'EXTERNAL' ? 'gold' : 'default'}>
          {t(`resource.visibility.${row.visibility}` as never) || row.visibility}
        </Tag>
      ),
    },
    {
      title: t('resource.col.permCodes'),
      key: 'permCodes',
      width: 220,
      render: (_, row) =>
        row.permCodes?.length ? (
          <Space size={[4, 4]} wrap>
            {row.permCodes.map((code) => (
              <Tag key={code} style={{ marginInlineEnd: 0 }}>
                {code}
              </Tag>
            ))}
          </Space>
        ) : (
          '-'
        ),
    },
    {
      title: t('resource.col.lastSeen'),
      key: 'lastSeen',
      width: 180,
      render: (_, row) =>
        row.lastSeenAt ? (
          <Space direction="vertical" size={0}>
            <span>{row.lastSeenAt}</span>
            {row.lastSeenVersion ? (
              <span style={{ color: '#999', fontSize: 12 }}>{row.lastSeenVersion}</span>
            ) : null}
          </Space>
        ) : (
          '-'
        ),
    },
    {
      title: t('resource.col.action'),
      key: 'action',
      width: 320,
      render: (_, row) => (
        <Space size={4} wrap>
          {canEdit && (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setBindRecord(row);
                bindForm.setFieldsValue({ permCodes: row.permCodes ?? [] });
              }}
            >
              {t('resource.action.bind')}
            </Button>
          )}
          {canWhitelist && row.resourceType === 'API' && (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setWhitelistRecord(row);
                whitelistForm.resetFields();
              }}
            >
              {t('resource.action.whitelist')}
            </Button>
          )}
          {canEdit && row.accessMode !== 'INTERNAL' && (
            <Button
              type="link"
              size="small"
              onClick={() => void handleChangeAccessMode(row, 'INTERNAL')}
            >
              {t('resource.action.markInternal')}
            </Button>
          )}
          {canEdit && row.accessMode !== 'AUTHENTICATED' && row.accessMode !== 'PERMISSION' && (
            <Button
              type="link"
              size="small"
              onClick={() => void handleChangeAccessMode(row, 'AUTHENTICATED')}
            >
              {t('resource.action.setAuthenticated')}
            </Button>
          )}
          {canEdit && row.resourceType === 'API' && (
            <Button type="link" size="small" onClick={() => void handleToggleVisibility(row)}>
              {t('resource.action.toggleVisibility')}
            </Button>
          )}
          {row.resourceType === 'API' && (
            <Button
              type="link"
              size="small"
              onClick={() =>
                setDocTarget({
                  serviceName: row.serviceName,
                  httpMethod: row.httpMethod,
                  pathPattern: row.pathPattern,
                })
              }
            >
              {t('resource.action.viewDoc')}
            </Button>
          )}
        </Space>
      ),
    },
  ];

  const enumOptions = (values: string[], prefix: string) =>
    values.map((value) => ({ value, label: t(`${prefix}.${value}` as never) || value }));

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Row gutter={16}>
        <Col span={8}>
          <Card size="small">
            <Statistic title={t('resource.stats.total')} value={stats?.total ?? 0} />
          </Card>
        </Col>
        <Col span={8}>
          <Card size="small">
            <Statistic
              title={t('resource.stats.ungoverned')}
              value={diff?.ungoverned ?? 0}
              valueStyle={{ color: (diff?.ungoverned ?? 0) > 0 ? '#cf1322' : undefined }}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card size="small">
            <Statistic title={t('resource.stats.neverReported')} value={stats?.neverReported ?? 0} />
          </Card>
        </Col>
      </Row>

      <Card size="small" title={t('resource.doc.title')}>
        <Space wrap>
          <Select
            value={docMode}
            style={{ width: 280 }}
            options={DOC_MODES.map((mode) => ({ value: mode, label: t(`resource.doc.mode.${mode}`) }))}
            onChange={(value) => setDocMode(value)}
            disabled={!canSync}
          />
          {docSetting && (
            <Descriptions size="small" column={1} style={{ marginBottom: 0 }}>
              <Descriptions.Item
                label={t('resource.doc.effective', { mode: docSetting.effectiveMode })}
              >
                {docSetting.effectiveMode}
              </Descriptions.Item>
            </Descriptions>
          )}
          <Button type="primary" disabled={!canSync} onClick={() => void handleSaveDocMode()}>
            {t('resource.doc.save')}
          </Button>
        </Space>
      </Card>

      <ProTable<ResourceVO, ResourceQuery>
        ref={tableRef}
        rowKey="id"
        title={t('resource.list.title')}
        columns={columns}
        request={pageResources}
        params={filters}
        onError={(error) => showError(error, t('resource.msg.loadFailed'))}
        search={
          <SearchForm
            items={[
              {
                name: 'serviceName',
                label: t('resource.search.service'),
                element: (
                  <Input allowClear placeholder={t('resource.search.servicePlaceholder')} />
                ),
              },
              {
                name: 'resourceType',
                label: t('resource.search.type'),
                element: (
                  <Select
                    allowClear
                    options={enumOptions(RESOURCE_TYPES, 'resource.type')}
                    placeholder={t('resource.search.all')}
                    style={{ width: 130 }}
                  />
                ),
              },
              {
                name: 'accessMode',
                label: t('resource.search.accessMode'),
                element: (
                  <Select
                    allowClear
                    options={enumOptions(ACCESS_MODES, 'resource.accessMode')}
                    placeholder={t('resource.search.all')}
                    style={{ width: 140 }}
                  />
                ),
              },
              {
                name: 'visibility',
                label: t('resource.search.visibility'),
                element: (
                  <Select
                    allowClear
                    options={enumOptions(VISIBILITIES, 'resource.visibility')}
                    placeholder={t('resource.search.all')}
                    style={{ width: 140 }}
                  />
                ),
              },
              {
                name: 'keyword',
                label: t('resource.search.keyword'),
                element: (
                  <Input allowClear placeholder={t('resource.search.keywordPlaceholder')} />
                ),
              },
              {
                name: 'docView',
                label: t('resource.search.docView'),
                element: <Switch />,
              },
            ]}
            onSearch={(values) => {
              setFilters({
                serviceName: (values.serviceName as string) || undefined,
                resourceType: (values.resourceType as string) || undefined,
                accessMode: (values.accessMode as string) || undefined,
                visibility: (values.visibility as string) || undefined,
                keyword: (values.keyword as string) || undefined,
                docView: Boolean(values.docView),
              });
            }}
            onReset={() => setFilters({})}
          />
        }
        toolbar={
          <Space>
            <Button onClick={() => refreshAll()}>{t('resource.action.sync')}</Button>
            <Button type="primary" onClick={() => setDocTarget({})}>
              {t('resource.action.openApiDocs')}
            </Button>
          </Space>
        }
      />

      <Modal
        open={bindRecord != null}
        title={t('resource.bind.title', { name: bindRecord?.resourceName ?? '' })}
        onCancel={() => setBindRecord(null)}
        onOk={() => void handleBindSubmit()}
        destroyOnClose
      >
        <Form form={bindForm} layout="vertical">
          <Form.Item
            name="permCodes"
            label={t('resource.bind.codes')}
            extra={t('resource.bind.emptyHint')}
          >
            <Select
              mode="tags"
              open={false}
              tokenSeparators={[',', ' ']}
              placeholder={t('resource.bind.codesPlaceholder')}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={whitelistRecord != null}
        title={t('resource.whitelist.title', { name: whitelistRecord?.resourceName ?? '' })}
        onCancel={() => setWhitelistRecord(null)}
        onOk={() => void handleWhitelistSubmit()}
        destroyOnClose
      >
        <Form form={whitelistForm} layout="vertical">
          <Form.Item
            name="remark"
            label={t('resource.whitelist.remark')}
            rules={[{ required: true, message: t('resource.whitelist.remarkRequired') }]}
          >
            <Input.TextArea
              rows={3}
              placeholder={t('resource.whitelist.remarkPlaceholder')}
            />
          </Form.Item>
        </Form>
      </Modal>

      <OpenApiDocDrawer
        open={docTarget != null}
        serviceName={docTarget?.serviceName}
        httpMethod={docTarget?.httpMethod}
        pathPattern={docTarget?.pathPattern}
        onClose={() => setDocTarget(null)}
      />
    </Space>
  );
}
