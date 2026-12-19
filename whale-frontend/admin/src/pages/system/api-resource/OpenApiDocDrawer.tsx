// 接口文档聚合抽屉：按服务拉取 /v3/api-docs（auth 聚合 + 文档两态裁剪）并渲染接口详情
// 从资源行打开时自动定位到对应 METHOD + 路径；支持关键字过滤与切换服务

import {
  Alert,
  Button,
  Collapse,
  Drawer,
  Empty,
  Input,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
  type TableProps,
} from 'antd';
import { useEffect, useMemo, useState } from 'react';
import {
  getOpenApiDoc,
  listOpenApiServices,
  type OpenApiDocVO,
  type OpenApiServiceVO,
} from '../../../api/resource';
import { useI18n } from '../../../i18n';

interface OpenApiDocDrawerProps {
  open: boolean;
  /** 从资源行打开时传入所属服务 */
  serviceName?: string;
  /** 从资源行打开时传入 HTTP 方法（用于定位接口） */
  httpMethod?: string;
  /** 从资源行打开时传入路径模板（用于定位接口） */
  pathPattern?: string;
  onClose: () => void;
}

interface OpenApiParameter {
  name?: string;
  in?: string;
  required?: boolean;
  description?: string;
  schema?: Record<string, unknown>;
}

interface OpenApiMediaContent {
  schema?: Record<string, unknown>;
}

interface OpenApiRequestBody {
  required?: boolean;
  description?: string;
  content?: Record<string, OpenApiMediaContent>;
}

interface OpenApiResponse {
  description?: string;
  content?: Record<string, OpenApiMediaContent>;
}

interface OpenApiOperation {
  summary?: string;
  description?: string;
  operationId?: string;
  tags?: string[];
  parameters?: OpenApiParameter[];
  requestBody?: OpenApiRequestBody;
  responses?: Record<string, OpenApiResponse>;
}

interface OperationEntry {
  key: string;
  path: string;
  method: string;
  operation: OpenApiOperation;
}

interface ResponseRow {
  status: string;
  description: string;
  schema: string;
}

const HTTP_METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];

const METHOD_COLOR: Record<string, string> = {
  get: 'blue',
  post: 'green',
  put: 'orange',
  delete: 'red',
  patch: 'purple',
  options: 'default',
  head: 'default',
  trace: 'default',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizePath(path?: string): string {
  if (!path) {
    return '';
  }
  const normalized = path.replace(/v\{version\}/g, 'v1');
  return normalized.length > 1 && normalized.endsWith('/') ? normalized.slice(0, -1) : normalized;
}

function formatSchema(schema?: Record<string, unknown>): string {
  if (!schema) {
    return '-';
  }
  return JSON.stringify(schema, null, 2);
}

function describeSchema(schema?: Record<string, unknown>): string {
  if (!schema) {
    return '-';
  }
  const type = typeof schema.type === 'string' ? schema.type : '';
  const format = typeof schema.format === 'string' ? schema.format : '';
  const ref = typeof schema.$ref === 'string' ? schema.$ref : '';
  if (type) {
    return format ? `${type}(${format})` : type;
  }
  return ref || '-';
}

function flattenOperations(document?: Record<string, unknown>): OperationEntry[] {
  if (!document || !isRecord(document.paths)) {
    return [];
  }
  const entries: OperationEntry[] = [];
  for (const [path, pathItem] of Object.entries(document.paths)) {
    if (!isRecord(pathItem)) {
      continue;
    }
    for (const method of HTTP_METHODS) {
      const operation = pathItem[method];
      if (isRecord(operation)) {
        entries.push({
          key: `${method.toUpperCase()} ${path}`,
          path,
          method: method.toUpperCase(),
          operation: operation as OpenApiOperation,
        });
      }
    }
  }
  return entries;
}

export default function OpenApiDocDrawer({
  open,
  serviceName,
  httpMethod,
  pathPattern,
  onClose,
}: OpenApiDocDrawerProps) {
  const { t } = useI18n();

  const [services, setServices] = useState<OpenApiServiceVO[]>([]);
  const [selectedService, setSelectedService] = useState<string | undefined>(undefined);
  const [doc, setDoc] = useState<OpenApiDocVO | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [keyword, setKeyword] = useState('');
  const [focusActive, setFocusActive] = useState(false);
  const [activeKeys, setActiveKeys] = useState<string[]>([]);
  const [reloadTick, setReloadTick] = useState(0);

  const focusKey = useMemo(() => {
    if (!focusActive || !httpMethod || !pathPattern) {
      return null;
    }
    return `${httpMethod.toUpperCase()} ${normalizePath(pathPattern)}`;
  }, [focusActive, httpMethod, pathPattern]);

  // 打开抽屉：加载服务列表并确定初始选中服务与是否定位资源
  useEffect(() => {
    if (!open) {
      return undefined;
    }
    let cancelled = false;
    setError(null);
    setKeyword('');
    listOpenApiServices()
      .then((list) => {
        if (cancelled) {
          return;
        }
        setServices(list);
        setSelectedService((prev) => {
          if (serviceName) {
            return serviceName;
          }
          if (prev && list.some((item) => item.serviceName === prev)) {
            return prev;
          }
          return list[0]?.serviceName;
        });
        setFocusActive(Boolean(serviceName && httpMethod && pathPattern));
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : t('resource.docView.servicesFailed'));
        }
      });
    return () => {
      cancelled = true;
    };
    // 仅在打开或资源定位参数变化时重新初始化
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, serviceName, httpMethod, pathPattern]);

  // 加载选中服务的聚合文档
  useEffect(() => {
    if (!open || !selectedService) {
      setDoc(null);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    getOpenApiDoc(selectedService)
      .then((result) => {
        if (cancelled) {
          return;
        }
        setDoc(result);
      })
      .catch((err: unknown) => {
        if (cancelled) {
          return;
        }
        setDoc(null);
        setError(err instanceof Error ? err.message : t('resource.docView.loadFailed'));
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
    // t 为稳定引用；reloadTick 用于手动刷新
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, selectedService, reloadTick]);

  const operations = useMemo(() => flattenOperations(doc?.document), [doc]);

  const visibleOperations = useMemo(() => {
    const lowerKeyword = keyword.trim().toLowerCase();
    return operations.filter((item) => {
      if (focusKey && item.key !== focusKey) {
        return false;
      }
      if (!lowerKeyword) {
        return true;
      }
      const summary = item.operation.summary ?? '';
      const operationId = item.operation.operationId ?? '';
      const tags = (item.operation.tags ?? []).join(' ');
      return `${item.path} ${item.method} ${summary} ${operationId} ${tags}`
        .toLowerCase()
        .includes(lowerKeyword);
    });
  }, [operations, keyword, focusKey]);

  // 文档或定位变化时：定位命中则展开该接口，否则收起
  useEffect(() => {
    if (focusKey && visibleOperations.some((item) => item.key === focusKey)) {
      setActiveKeys([focusKey]);
    } else {
      setActiveKeys([]);
    }
  }, [focusKey, visibleOperations]);

  const handleServiceChange = (value: string) => {
    setSelectedService(value);
    setFocusActive(false);
    setKeyword('');
  };

  const paramColumns: TableProps<OpenApiParameter>['columns'] = [
    {
      title: t('resource.docView.paramName'),
      dataIndex: 'name',
      width: 150,
      render: (v) => v || '-',
    },
    { title: t('resource.docView.paramIn'), dataIndex: 'in', width: 90, render: (v) => v || '-' },
    {
      title: t('resource.docView.paramRequired'),
      dataIndex: 'required',
      width: 80,
      render: (v: boolean | undefined) =>
        v ? t('resource.docView.yes') : t('resource.docView.no'),
    },
    {
      title: t('resource.docView.paramType'),
      key: 'type',
      width: 130,
      render: (_, row) => describeSchema(row.schema),
    },
    {
      title: t('resource.docView.paramDesc'),
      dataIndex: 'description',
      render: (v: string | undefined) => v || '-',
    },
  ];

  const renderOperationBody = (operation: OpenApiOperation) => {
    const parameters = operation.parameters ?? [];
    const bodyContent = operation.requestBody?.content ?? {};
    const responseRows: ResponseRow[] = Object.entries(operation.responses ?? {}).map(
      ([status, response]) => {
        const content = response?.content ?? {};
        const schemas = Object.entries(content).map(
          ([contentType, media]) => `${contentType}\n${formatSchema(media?.schema)}`,
        );
        return {
          status,
          description: response?.description ?? '-',
          schema: schemas.length > 0 ? schemas.join('\n\n') : '-',
        };
      },
    );

    return (
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        {(operation.operationId || (operation.tags && operation.tags.length > 0)) && (
          <Space wrap size={[8, 4]}>
            {operation.operationId && (
              <Typography.Text type="secondary">
                {t('resource.docView.operationId')}: {operation.operationId}
              </Typography.Text>
            )}
            {(operation.tags ?? []).map((tag) => (
              <Tag key={tag}>{tag}</Tag>
            ))}
          </Space>
        )}
        {operation.description && (
          <Typography.Paragraph style={{ marginBottom: 0 }}>
            {operation.description}
          </Typography.Paragraph>
        )}

        <div>
          <Typography.Text strong>{t('resource.docView.parameters')}</Typography.Text>
          <Table<OpenApiParameter>
            size="small"
            rowKey={(row) => `${row.in ?? ''}:${row.name ?? ''}`}
            columns={paramColumns}
            dataSource={parameters}
            pagination={false}
            locale={{ emptyText: t('resource.docView.none') }}
            style={{ marginTop: 8 }}
          />
        </div>

        {Object.keys(bodyContent).length > 0 && (
          <div>
            <Typography.Text strong>{t('resource.docView.requestBody')}</Typography.Text>
            {operation.requestBody?.description && (
              <Typography.Paragraph type="secondary" style={{ marginBottom: 4 }}>
                {operation.requestBody.description}
              </Typography.Paragraph>
            )}
            {Object.entries(bodyContent).map(([contentType, media]) => (
              <div key={contentType} style={{ marginTop: 8 }}>
                <Tag color="geekblue">{contentType}</Tag>
                <pre
                  style={{
                    margin: '6px 0 0',
                    padding: 8,
                    background: 'rgba(0, 0, 0, 0.03)',
                    borderRadius: 4,
                    maxHeight: 240,
                    overflow: 'auto',
                    fontSize: 12,
                  }}
                >
                  {formatSchema(media?.schema)}
                </pre>
              </div>
            ))}
          </div>
        )}

        <div>
          <Typography.Text strong>{t('resource.docView.responses')}</Typography.Text>
          <Table<ResponseRow>
            size="small"
            rowKey="status"
            columns={[
              { title: t('resource.docView.status'), dataIndex: 'status', width: 90 },
              { title: t('resource.docView.responseDesc'), dataIndex: 'description', width: 220 },
              {
                title: t('resource.docView.schema'),
                dataIndex: 'schema',
                render: (value: string) => (
                  <pre
                    style={{
                      margin: 0,
                      padding: 8,
                      background: 'rgba(0, 0, 0, 0.03)',
                      borderRadius: 4,
                      maxHeight: 200,
                      overflow: 'auto',
                      fontSize: 12,
                    }}
                  >
                    {value}
                  </pre>
                ),
              },
            ]}
            dataSource={responseRows}
            pagination={false}
            locale={{ emptyText: t('resource.docView.none') }}
            style={{ marginTop: 8 }}
          />
        </div>
      </Space>
    );
  };

  return (
    <Drawer
      open={open}
      width={920}
      title={t('resource.docView.title')}
      onClose={onClose}
      destroyOnClose
    >
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        <Space wrap>
          <Select
            style={{ width: 260 }}
            value={selectedService}
            placeholder={t('resource.docView.selectService')}
            onChange={handleServiceChange}
            options={services.map((item) => ({
              value: item.serviceName,
              label: `${item.serviceName} (${item.apiCount})`,
            }))}
          />
          <Input
            allowClear
            style={{ width: 240 }}
            value={keyword}
            placeholder={t('resource.docView.searchPlaceholder')}
            onChange={(event) => setKeyword(event.target.value)}
          />
          <Button onClick={() => setReloadTick((tick) => tick + 1)} disabled={!selectedService}>
            {t('resource.docView.reload')}
          </Button>
        </Space>

        {doc && (
          <Space wrap>
            <Tag color="gold">{t('resource.docView.mode', { mode: doc.effectiveMode })}</Tag>
            <Typography.Text type="secondary">
              {t('resource.docView.count', { count: visibleOperations.length })}
            </Typography.Text>
          </Space>
        )}

        {focusActive && (
          <Alert
            type="info"
            showIcon
            message={t('resource.docView.focus')}
            action={
              <Button size="small" type="link" onClick={() => setFocusActive(false)}>
                {t('resource.docView.clearFocus')}
              </Button>
            }
          />
        )}

        {error && <Alert type="error" showIcon message={error} />}

        {loading ? (
          <div style={{ padding: 48, textAlign: 'center' }}>
            <Spin />
          </div>
        ) : visibleOperations.length === 0 ? (
          <Empty description={t('resource.docView.empty')} />
        ) : (
          <Collapse
            activeKey={activeKeys}
            onChange={(keys) => setActiveKeys(Array.isArray(keys) ? keys : [keys])}
            items={visibleOperations.map((item) => ({
              key: item.key,
              label: (
                <Space size={8} wrap>
                  <Tag color={METHOD_COLOR[item.method.toLowerCase()] ?? 'default'}>
                    {item.method}
                  </Tag>
                  <span style={{ fontFamily: 'monospace' }}>{item.path}</span>
                  {item.operation.summary && (
                    <Typography.Text type="secondary">{item.operation.summary}</Typography.Text>
                  )}
                </Space>
              ),
              children: renderOperationBody(item.operation),
            }))}
          />
        )}
      </Space>
    </Drawer>
  );
}
