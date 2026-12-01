// 流程发起页（Wave 5.32 F3）
// 选定义 → 求入口审批节点 → 填绑定表单 → 提交表单数据取数据 ID → 以该 ID 为 businessKey 发起实例。
// 入口节点无表单 / 表单降级时：仅填业务标题即可发起。

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Alert,
  App,
  Button,
  Card,
  Empty,
  Input,
  Result,
  Select,
  Skeleton,
  Space,
  Typography,
} from 'antd';
import { FormRenderer } from '@bluewhale/whale-ui';
import { formApi, formDataApi, type FormDefinition } from '../../api/form';
import { getToken } from '../../api/token';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import {
  workflowApi,
  type Id,
  type ProcessDefinition,
  type ProcessInstance,
} from '../../api/workflow';
import { findEntryApprovalNode, parseDefinitionModel, type ParsedNode } from './model';
import {
  findMissingRequired,
  isSameValues,
  serializeValues,
  stringifyFormData,
} from './formValues';

const { Text } = Typography;

/** 定义下拉一次拉取上限（对齐 spec §3.4） */
const DEFINITION_PAGE_SIZE = 200;

export default function ProcessStart() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [definitions, setDefinitions] = useState<ProcessDefinition[]>([]);
  const [loadingDefs, setLoadingDefs] = useState(false);
  // 路由 query 即后端雪花 ID 的字符串形式，禁止 Number() 转换（>2^53 会丢精度）
  const [definitionId, setDefinitionId] = useState<string | undefined>(
    searchParams.get('definitionId') ?? undefined,
  );
  const [definition, setDefinition] = useState<ProcessDefinition | null>(null);
  const [entryNode, setEntryNode] = useState<ParsedNode | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [title, setTitle] = useState('');

  const [formDefinition, setFormDefinition] = useState<FormDefinition | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, unknown>>({});

  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<ProcessInstance | null>(null);

  // 加载定义下拉
  useEffect(() => {
    let active = true;
    setLoadingDefs(true);
    workflowApi
      .definitionPage({ current: 1, size: DEFINITION_PAGE_SIZE })
      .then((page) => {
        if (active) {
          setDefinitions(page.records ?? []);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          message.error(
            error instanceof Error ? error.message : tt('runtime.definitionListLoadFailed'),
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoadingDefs(false);
        }
      });
    return () => {
      active = false;
    };
  }, [message]);

  // 选中定义 → 详情 → 解析定义 JSON → 求入口审批节点
  useEffect(() => {
    let active = true;
    setDefinition(null);
    setEntryNode(null);
    if (!definitionId) {
      setDetailLoading(false);
      return () => {
        active = false;
      };
    }
    setDetailLoading(true);
    workflowApi
      .definitionDetail(definitionId)
      .then((data) => {
        if (!active) {
          return;
        }
        setDefinition(data);
        const model = parseDefinitionModel(data.definitionJson);
        setEntryNode(model ? findEntryApprovalNode(model) : null);
      })
      .catch((error: unknown) => {
        if (active) {
          message.error(
            error instanceof Error ? error.message : tt('runtime.definitionLoadFailed'),
          );
        }
      })
      .finally(() => {
        if (active) {
          setDetailLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [definitionId, message]);

  const entryFormId = entryNode?.formId ?? null;

  // 入口节点有 formId → 加载表单定义（失败降级为可不填表单直接发起）
  useEffect(() => {
    let active = true;
    setValues({});
    setFormError(null);
    if (!entryFormId) {
      setFormDefinition(null);
      setFormLoading(false);
      return () => {
        active = false;
      };
    }
    setFormDefinition(null);
    setFormLoading(true);
    formApi
      .detail(entryFormId)
      .then((data) => {
        if (active) {
          setFormDefinition(data);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setFormError(error instanceof Error ? error.message : tt('runtime.formLoadFailed'));
        }
      })
      .finally(() => {
        if (active) {
          setFormLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [entryFormId]);

  const handleValuesChange = useCallback((next: Record<string, unknown>) => {
    setValues((previous) => (isSameValues(previous, next) ? previous : next));
  }, []);

  const definitionOptions = useMemo(() => {
    const options = definitions
      .filter((item): item is ProcessDefinition & { id: Id } => Boolean(item.id))
      .map((item) => ({
        label: t('start.definitionLabel', { name: item.name, code: item.code }),
        value: item.id,
      }));
    if (definitionId && definition && !options.some((option) => option.value === definitionId)) {
      options.unshift({
        label: t('start.definitionLabel', { name: definition.name, code: definition.code }),
        value: definitionId,
      });
    }
    return options;
  }, [definitions, definitionId, definition, t]);

  /** 提交：先提交表单数据取数据 ID，再以该 ID 作为 businessKey 发起实例 */
  const handleSubmit = async () => {
    if (!definitionId) {
      message.error(t('runtime.selectDefinitionFirst'));
      return;
    }
    if (!title.trim()) {
      message.error(t('runtime.fillBusinessTitle'));
      return;
    }

    const fields = formDefinition?.fields ?? [];
    // 表单已成功加载才做必填校验；加载失败（降级）或未绑定表单时跳过
    if (formDefinition) {
      const missing = findMissingRequired(fields, values);
      if (missing) {
        message.error(t('runtime.fieldRequired', { field: missing.fieldLabel }));
        return;
      }
    }

    setSubmitting(true);
    try {
      let businessKey: string | undefined;
      if (formDefinition && entryFormId) {
        const payload = serializeValues(fields, values);
        const created = await formDataApi.create({
          definitionId: entryFormId,
          dataJson: stringifyFormData(payload),
        });
        businessKey = created.id;
      }
      const instance = await workflowApi.instanceStart({
        definitionId,
        title: title.trim(),
        businessKey,
      });
      setResult(instance);
      message.success(t('runtime.startSuccess'));
    } catch (error: unknown) {
      message.error(error instanceof Error ? error.message : tt('runtime.startFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setResult(null);
    setTitle('');
    setValues({});
  };

  // 表单区域（按入口节点与表单加载态分派）
  const renderFormSection = () => {
    if (!definitionId) {
      return <Alert type="info" showIcon message={t('runtime.selectDefinitionFirst')} />;
    }
    if (detailLoading) {
      return <Skeleton active />;
    }
    if (!entryNode) {
      return (
        <Alert
          type="info"
          showIcon
          message={t('start.noEntryNode')}
          description={t('start.noEntryHint')}
        />
      );
    }
    if (!entryNode.formId) {
      return (
        <Alert
          type="info"
          showIcon
          message={t('start.entryNoForm', { name: entryNode.name ?? entryNode.key })}
          description={t('start.titleOnlyHint')}
        />
      );
    }
    if (formLoading) {
      return <Skeleton active />;
    }
    if (formError) {
      return (
        <Alert
          type="warning"
          showIcon
          message={t('start.formFailedDegraded')}
          description={formError}
        />
      );
    }
    if (!formDefinition) {
      return <Empty description={t('runtime.formMissing')} />;
    }
    return (
      <Space direction="vertical" size="small" style={{ width: '100%' }}>
        <Text strong>{t('start.formLabel', { name: formDefinition.name })}</Text>
        <FormRenderer
          fields={formDefinition.fields ?? []}
          value={values}
          onChange={handleValuesChange}
          authToken={getToken() ?? undefined}
          apiBaseUrl={import.meta.env.VITE_API_BASE_URL ?? ''}
        />
      </Space>
    );
  };

  if (result) {
    return (
      <Card>
        <Result
          status="success"
          title={t('runtime.startSuccess')}
          subTitle={t('start.successSubTitle', { title: result.title })}
          extra={[
            <Button type="primary" key="view" onClick={() => navigate('/instances')}>
              {t('start.viewInstance')}
            </Button>,
            <Button key="again" onClick={handleReset}>
              {t('start.again')}
            </Button>,
          ]}
        />
      </Card>
    );
  }

  return (
    <Card title={t('start.title')}>
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <div>
          <Text strong>{t('start.selectDefinition')}</Text>
          <Select
            style={{ display: 'block', width: 400, marginTop: 8 }}
            placeholder={t('start.selectDefinitionPlaceholder')}
            loading={loadingDefs}
            value={definitionId}
            options={definitionOptions}
            showSearch
            optionFilterProp="label"
            allowClear
            onChange={(value: string | undefined) => setDefinitionId(value)}
          />
        </div>

        <div>
          <Text strong>{t('common.businessTitle')}</Text>
          <Input
            style={{ display: 'block', width: 480, marginTop: 8 }}
            placeholder={t('start.businessTitlePlaceholder')}
            value={title}
            maxLength={128}
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>

        {renderFormSection()}

        <Button
          type="primary"
          loading={submitting}
          disabled={!definitionId || detailLoading || formLoading}
          onClick={() => void handleSubmit()}
        >
          {t('start.launch')}
        </Button>
      </Space>
    </Card>
  );
}
