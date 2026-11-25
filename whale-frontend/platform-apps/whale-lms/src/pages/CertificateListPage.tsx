// 证书管理页：发证 / 撤销 / 换发 / 状态筛选。
//
// 权限码与 migration-5.87-lms-m4a.sql 对齐（sys:lms:cert:*）。
// 发证依据由所选模板决定：模板为「考试通过」时必须填作答记录 ID，
// 服务端会核实该次作答属于持证人且成绩及格——前端只做必填提示，不重复判断能否发证。

import {
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  message,
} from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { hasPermission } from '../api/client';
import {
  issueCertificate,
  pageCertTemplates,
  pageCertificates,
  renewCertificate,
  revokeCertificate,
  type CertSource,
  type CertStatus,
  type CertTemplateItem,
  type CertificateItem,
} from '../api/cert';
import { useI18n } from '../i18n';
import { businessSourceLabel, tagOf, type TagMeta } from '../utils/tag';

/** 状态展示：颜色 + 词条键，渲染时现翻 */
const STATUS_TAG: Record<CertStatus, TagMeta> = {
  ACTIVE: { color: 'green', labelKey: 'enum.active' },
  EXPIRED: { color: 'orange', labelKey: 'enum.expired' },
  REVOKED: { color: 'red', labelKey: 'enum.revoked' },
  RENEWED: { color: 'default', labelKey: 'enum.renewed' },
};

/** 发证表单值 */
interface IssueValues {
  templateId: number;
  userId: number;
  username?: string;
  sourceId?: number;
  sourceTitle?: string;
  remark?: string;
}

/** 列表行 */
interface Row extends CertificateItem {
  key: string;
}

export default function CertificateListPage() {
  const { t } = useI18n();
  const [form] = Form.useForm<IssueValues>();
  const [revokeForm] = Form.useForm<{ reason: string }>();
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState<string | undefined>();
  const [status, setStatus] = useState<string | undefined>();
  const [templates, setTemplates] = useState<CertTemplateItem[]>([]);
  const [issueOpen, setIssueOpen] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [revoking, setRevoking] = useState<CertificateItem | null>(null);

  const canIssue = hasPermission('sys:lms:cert:issue');
  const canAdjust = hasPermission('sys:lms:cert:revoke');
  const templateId = Form.useWatch('templateId', form);
  const selected = templates.find((item) => item.id === templateId);
  const basis: CertSource = selected?.issueBasis ?? 'MANUAL';

  const load = useCallback(
    async (page = 1, nextKeyword = keyword, nextStatus = status) => {
      setLoading(true);
      try {
        const data = await pageCertificates({
          keyword: nextKeyword,
          status: nextStatus,
          current: page,
          size: 10,
        });
        setRows((data.records ?? []).map((item) => ({ ...item, key: String(item.id) })));
        setTotal(data.total ?? 0);
        setCurrent(page);
      } finally {
        setLoading(false);
      }
    },
    [keyword, status],
  );

  useEffect(() => {
    void load(1, undefined, undefined);
    // 首次加载
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openIssue = async () => {
    if (templates.length === 0) {
      const data = await pageCertTemplates({ status: 'ENABLED', current: 1, size: 100 });
      setTemplates(data.records ?? []);
    }
    form.resetFields();
    setIssueOpen(true);
  };

  const onIssue = async (values: IssueValues) => {
    setIssuing(true);
    try {
      await issueCertificate({
        templateId: values.templateId,
        userId: values.userId,
        username: values.username,
        sourceType: basis,
        sourceId: basis === 'MANUAL' ? undefined : values.sourceId,
        sourceTitle: values.sourceTitle,
        remark: values.remark,
      });
      message.success(t('cert.issued'));
      setIssueOpen(false);
      await load(1, keyword, status);
    } finally {
      setIssuing(false);
    }
  };

  const onRevoke = async (values: { reason: string }) => {
    if (!revoking) {
      return;
    }
    await revokeCertificate(revoking.id, values.reason);
    message.success(t('cert.revoked'));
    setRevoking(null);
    revokeForm.resetFields();
    await load(current, keyword, status);
  };

  const onRenew = async (row: Row) => {
    const newId = await renewCertificate(row.id);
    message.success(t('cert.renewedMsg', { id: newId }));
    await load(current, keyword, status);
  };

  return (
    <div style={{ background: '#fff', padding: 16, borderRadius: 8 }}>
      <Space style={{ marginBottom: 12 }} wrap>
        <Input.Search
          placeholder={t('cert.searchPlaceholder')}
          allowClear
          style={{ width: 260 }}
          onSearch={(value) => {
            setKeyword(value || undefined);
            void load(1, value || undefined, status);
          }}
        />
        <Select
          placeholder={t('common.status')}
          allowClear
          style={{ width: 130 }}
          options={Object.entries(STATUS_TAG).map(([value, item]) => ({
            value,
            label: t(item.labelKey),
          }))}
          onChange={(value) => {
            setStatus(value || undefined);
            void load(1, keyword, value || undefined);
          }}
        />
        {canIssue && (
          <Button type="primary" onClick={() => void openIssue()}>
            {t('cert.issueTitle')}
          </Button>
        )}
      </Space>

      <Table<Row>
        rowKey="key"
        loading={loading}
        dataSource={rows}
        pagination={{
          current,
          total,
          pageSize: 10,
          onChange: (page) => void load(page, keyword, status),
        }}
        columns={[
          { title: t('cert.certNoCol'), dataIndex: 'certNo', width: 190 },
          { title: t('cert.certName'), dataIndex: 'templateName' },
          {
            title: t('cert.holder'),
            dataIndex: 'username',
            width: 120,
            render: (value, row) => value ?? `#${row.userId}`,
          },
          {
            title: t('cert.source'),
            dataIndex: 'sourceType',
            width: 110,
            render: (value: CertSource) => businessSourceLabel(value, t),
          },
          {
            title: t('cert.issuedAt'),
            dataIndex: 'issuedAt',
            width: 170,
            render: (value: string) => (value ? value.replace('T', ' ').slice(0, 19) : '-'),
          },
          {
            title: t('cert.validTo'),
            dataIndex: 'validTo',
            width: 130,
            render: (value: string, row) =>
              row.longTerm ? t('cert.longTermShort') : (value?.slice(0, 10) ?? '-'),
          },
          {
            title: t('common.status'),
            dataIndex: 'status',
            width: 100,
            render: (value: CertStatus) => {
              const tag = tagOf(STATUS_TAG, value, t);
              return <Tag color={tag.color}>{tag.label}</Tag>;
            },
          },
          {
            title: t('common.actions'),
            width: 160,
            render: (_, row) => (
              <Space size="small">
                {canAdjust && (row.status === 'ACTIVE' || row.status === 'EXPIRED') && (
                  <Button size="small" type="link" onClick={() => setRevoking(row)}>
                    {t('cert.revoke')}
                  </Button>
                )}
                {canAdjust && (row.status === 'ACTIVE' || row.status === 'EXPIRED') && (
                  <Popconfirm
                    title={t('cert.renewConfirm')}
                    onConfirm={() => void onRenew(row)}
                  >
                    <Button size="small" type="link">
                      {t('cert.renew')}
                    </Button>
                  </Popconfirm>
                )}
              </Space>
            ),
          },
        ]}
      />

      <Modal
        title={t('cert.issueTitle')}
        open={issueOpen}
        forceRender
        confirmLoading={issuing}
        onCancel={() => setIssueOpen(false)}
        onOk={() => form.submit()}
        width={620}
      >
        <Form form={form} layout="vertical" onFinish={onIssue}>
          <Form.Item
            name="templateId"
            label={t('cert.template')}
            rules={[{ required: true, message: t('cert.templateRequired') }]}
          >
            <Select
              placeholder={t('cert.templatePlaceholder')}
              options={templates.map((item) => ({
                value: item.id,
                label: t('cert.templateOption', {
                  name: item.name,
                  basis: businessSourceLabel(item.issueBasis, t),
                }),
              }))}
            />
          </Form.Item>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="userId"
              label={t('cert.holderId')}
              style={{ flex: 1 }}
              rules={[{ required: true, message: t('cert.holderIdRequired') }]}
            >
              <InputNumber min={1} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="username" label={t('cert.holderName')} style={{ flex: 1 }}>
              <Input placeholder={t('cert.holderNamePlaceholder')} />
            </Form.Item>
          </Space>
          {basis !== 'MANUAL' && (
            <Form.Item
              name="sourceId"
              label={t('cert.sourceIdLabel')}
              rules={[{ required: true, message: t('cert.sourceIdRequired') }]}
              extra={
                basis === 'EXAM'
                  ? t('cert.sourceHintExam')
                  : basis === 'COURSE'
                    ? t('cert.sourceHintCourse')
                    : t('cert.sourceHintTraining')
              }
            >
              <InputNumber min={1} style={{ width: '100%' }} />
            </Form.Item>
          )}
          <Form.Item name="sourceTitle" label={t('cert.sourceTitle')}>
            <Input placeholder={t('cert.sourceTitlePlaceholder')} maxLength={200} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={500} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t('cert.revokeTitle', { no: revoking?.certNo ?? '' })}
        open={revoking !== null}
        forceRender
        onCancel={() => setRevoking(null)}
        onOk={() => revokeForm.submit()}
      >
        <Form form={revokeForm} layout="vertical" onFinish={onRevoke}>
          <Form.Item
            name="reason"
            label={t('cert.revokeReasonLabel')}
            rules={[{ required: true, message: t('cert.revokeReasonRequired') }]}
          >
            <Input.TextArea
              rows={3}
              maxLength={500}
              placeholder={t('cert.revokeReasonPlaceholder')}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
