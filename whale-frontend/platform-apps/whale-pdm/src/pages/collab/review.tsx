// 研发评审：设计/样机/转产评审，草稿可改，关闭写入结论
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Descriptions,
  Drawer,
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
import type { TableProps } from 'antd';
import {
  closeReview,
  createReview,
  deleteReview,
  getReview,
  pageReviews,
  updateReview,
  type Review,
  type ReviewConclusion,
  type ReviewInput,
  type ReviewStatus,
  type ReviewType,
} from '../../api/collab';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import type { MessageKey } from '../../i18n/messages';

/** 评审类型 → 词条键（模块级只存键，渲染期现翻） */
const TYPE_LABEL_KEYS: Record<ReviewType, MessageKey> = {
  DESIGN: 'review.typeDesign',
  PROTOTYPE: 'review.typePrototype',
  TRANSFER: 'review.typeTransfer',
};

/** 评审状态 → 颜色 + 词条键 */
const STATUS_META: Record<ReviewStatus, { labelKey: MessageKey; color: string }> = {
  DRAFT: { labelKey: 'review.statusDraft', color: 'default' },
  CLOSED: { labelKey: 'review.statusClosed', color: 'green' },
};

/** 评审结论 → 颜色 + 词条键 */
const CONCLUSION_META: Record<ReviewConclusion, { labelKey: MessageKey; color: string }> = {
  PASSED: { labelKey: 'review.conclusionPassed', color: 'green' },
  CONDITIONAL: { labelKey: 'review.conclusionConditional', color: 'orange' },
  REJECTED: { labelKey: 'review.conclusionRejected', color: 'red' },
};

/** 评审对象类型 → 词条键（BOM 是通用缩写，不翻） */
const OBJECT_TYPE_LABEL_KEYS: Record<string, MessageKey | null> = {
  DOCUMENT: 'review.objDocument',
  BOM: null,
  ROUTE: 'review.objRoute',
  PART: 'review.objPart',
};

interface Filters {
  reviewType?: ReviewType;
  status?: ReviewStatus;
  keyword?: string;
}

export default function ReviewCenter() {
  const { t } = useI18n();
  const typeOptions = (Object.keys(TYPE_LABEL_KEYS) as ReviewType[]).map((key) => ({
    value: key,
    label: t(TYPE_LABEL_KEYS[key]),
  }));
  const statusOptions = (Object.keys(STATUS_META) as ReviewStatus[]).map((key) => ({
    value: key,
    label: t(STATUS_META[key].labelKey),
  }));
  const conclusionOptions = (Object.keys(CONCLUSION_META) as ReviewConclusion[]).map((key) => ({
    value: key,
    label: t(CONCLUSION_META[key].labelKey),
  }));
  const objectTypeOptions = Object.keys(OBJECT_TYPE_LABEL_KEYS).map((value) => {
    const key = OBJECT_TYPE_LABEL_KEYS[value];
    return { value, label: key ? t(key) : value };
  });
  const [filters, setFilters] = useState<Filters>({});
  const [rows, setRows] = useState<Review[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(20);
  const [loading, setLoading] = useState(false);

  const [detail, setDetail] = useState<Review | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<Review | null>(null);
  const [closeTarget, setCloseTarget] = useState<Review | null>(null);
  const [form] = Form.useForm<ReviewInput>();
  const [closeForm] = Form.useForm<{ conclusion: ReviewConclusion; conclusionComment?: string }>();

  const canAdd = hasPermission('sys:pdm:collab:review:add');
  const canEdit = hasPermission('sys:pdm:collab:review:edit');
  const canClose = hasPermission('sys:pdm:collab:review:close');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageReviews({ ...filters, current, size });
      setRows(result.records);
      setTotal(Number(result.total));
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('review.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [filters, current, size]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ reviewType: 'DESIGN' });
    setEditOpen(true);
  };

  const openEdit = (row: Review) => {
    setEditing(row);
    form.setFieldsValue({
      reviewType: row.reviewType,
      title: row.title,
      projectId: row.projectId,
      projectName: row.projectName,
      objectType: row.objectType,
      objectId: row.objectId,
      objectNo: row.objectNo,
      objectVersionNo: row.objectVersionNo,
      participants: row.participants,
      attachmentDocumentId: row.attachmentDocumentId,
      attachmentVersionNo: row.attachmentVersionNo,
      approvalInstanceId: row.approvalInstanceId,
    });
    setEditOpen(true);
  };

  const onSubmit = async () => {
    const values = await form.validateFields();
    try {
      if (editing) {
        await updateReview(editing.id, values);
      } else {
        await createReview(values);
      }
      message.success(t('review.saved'));
      setEditOpen(false);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('review.saveFailed'));
    }
  };

  const onClose = async () => {
    if (!closeTarget) {
      return;
    }
    const values = await closeForm.validateFields();
    try {
      await closeReview(closeTarget.id, values.conclusion, values.conclusionComment);
      message.success(t('review.closedDone'));
      setCloseTarget(null);
      closeForm.resetFields();
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('review.closeFailed'));
    }
  };

  const onDelete = async (id: number) => {
    try {
      await deleteReview(id);
      message.success(t('review.deleted'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('review.deleteFailed'));
    }
  };

  const columns: TableProps<Review>['columns'] = [
    { title: t('review.no'), dataIndex: 'reviewNo', width: 170 },
    {
      title: t('review.subject'),
      dataIndex: 'title',
      render: (value: string, row) => (
        <Space direction="vertical" size={0}>
          <a onClick={() => void getReview(row.id).then(setDetail)}>{value}</a>
          <span style={{ color: '#999' }}>{t(TYPE_LABEL_KEYS[row.reviewType])}</span>
        </Space>
      ),
    },
    {
      title: t('review.object'),
      dataIndex: 'objectNo',
      width: 180,
      render: (v: string) => v || '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 100,
      render: (value: ReviewStatus) => (
        <Tag color={STATUS_META[value].color}>{t(STATUS_META[value].labelKey)}</Tag>
      ),
    },
    {
      title: t('review.conclusion'),
      dataIndex: 'conclusion',
      width: 130,
      render: (value: ReviewConclusion) =>
        value ? (
          <Tag color={CONCLUSION_META[value].color}>{t(CONCLUSION_META[value].labelKey)}</Tag>
        ) : (
          '-'
        ),
    },
    { title: t('review.participants'), dataIndex: 'participants', ellipsis: true },
    {
      title: t('common.actions'),
      width: 200,
      render: (_, row) => (
        <Space size={4}>
          {canEdit && row.status === 'DRAFT' ? (
            <Button type="link" size="small" onClick={() => openEdit(row)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {canClose && row.status === 'DRAFT' ? (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setCloseTarget(row);
                closeForm.resetFields();
              }}
            >
              {t('common.close')}
            </Button>
          ) : null}
          {canEdit && row.status === 'DRAFT' ? (
            <Popconfirm
              title={t('review.deleteConfirm')}
              onConfirm={() => void onDelete(row.id)}
            >
              <Button type="link" size="small" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <Card
      title={t('review.title')}
      extra={
        canAdd ? (
          <Button type="primary" onClick={openCreate}>
            {t('review.new')}
          </Button>
        ) : null
      }
    >
      <Space wrap style={{ marginBottom: 16 }}>
        <Select
          allowClear
          placeholder={t('review.type')}
          style={{ width: 140 }}
          options={typeOptions}
          onChange={(value) => setFilters((prev) => ({ ...prev, reviewType: value }))}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 120 }}
          options={statusOptions}
          onChange={(value) => setFilters((prev) => ({ ...prev, status: value }))}
        />
        <Input.Search
          placeholder={t('review.searchPlaceholder')}
          allowClear
          style={{ width: 240 }}
          onSearch={(value) => {
            setCurrent(1);
            setFilters((prev) => ({ ...prev, keyword: value || undefined }));
          }}
        />
      </Space>
      <Table<Review>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{
          current,
          pageSize: size,
          total,
          showSizeChanger: true,
          onChange: (page, pageSize) => {
            setCurrent(page);
            setSize(pageSize);
          },
        }}
      />

      <Drawer
        title={detail?.reviewNo}
        width={520}
        open={detail !== null}
        onClose={() => setDetail(null)}
      >
        {detail ? (
          <Descriptions column={1} size="small" bordered>
            <Descriptions.Item label={t('review.subject')}>{detail.title}</Descriptions.Item>
            <Descriptions.Item label={t('common.type')}>
              {t(TYPE_LABEL_KEYS[detail.reviewType])}
            </Descriptions.Item>
            <Descriptions.Item label={t('review.project')}>
              {detail.projectName || detail.projectId || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('review.object')}>
              {detail.objectNo || '-'} {detail.objectVersionNo || ''}
            </Descriptions.Item>
            <Descriptions.Item label={t('review.participants')}>
              {detail.participants || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('common.status')}>
              {t(STATUS_META[detail.status].labelKey)}
            </Descriptions.Item>
            <Descriptions.Item label={t('review.conclusion')}>
              {detail.conclusion ? t(CONCLUSION_META[detail.conclusion].labelKey) : '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('review.conclusionComment')}>
              {detail.conclusionComment || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('review.attachmentDoc')}>
              {detail.attachmentDocumentId
                ? `${detail.attachmentDocumentId} / ${detail.attachmentVersionNo || '-'}`
                : '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('review.closedAt')}>
              {detail.closedAt || '-'}
            </Descriptions.Item>
          </Descriptions>
        ) : null}
      </Drawer>

      <Modal
        title={editing ? t('review.editTitle') : t('review.new')}
        open={editOpen}
        onCancel={() => setEditOpen(false)}
        onOk={() => void onSubmit()}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item name="reviewType" label={t('review.type')} rules={[{ required: true }]}>
            <Select options={typeOptions} />
          </Form.Item>
          <Form.Item
            name="title"
            label={t('review.subjectLabel')}
            rules={[{ required: true, message: t('review.subjectRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="projectId" label={t('review.projectId')}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="projectName" label={t('review.projectName')}>
            <Input />
          </Form.Item>
          <Form.Item name="objectType" label={t('review.objectType')}>
            <Select allowClear options={objectTypeOptions} />
          </Form.Item>
          <Form.Item name="objectId" label={t('review.objectId')}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="objectNo" label={t('review.objectNo')}>
            <Input />
          </Form.Item>
          <Form.Item name="objectVersionNo" label={t('review.objectVersionNo')}>
            <Input placeholder={t('review.versionPlaceholder')} />
          </Form.Item>
          <Form.Item name="participants" label={t('review.participants')}>
            <Input placeholder={t('review.participantsPlaceholder')} />
          </Form.Item>
          <Form.Item name="attachmentDocumentId" label={t('review.attachmentDocId')}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="attachmentVersionNo" label={t('review.attachmentVersionNo')}>
            <Input placeholder={t('review.versionPlaceholder')} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t('review.closeTitle')}
        open={closeTarget !== null}
        onCancel={() => setCloseTarget(null)}
        onOk={() => void onClose()}
        destroyOnClose
      >
        <Form form={closeForm} layout="vertical">
          <Form.Item
            name="conclusion"
            label={t('review.conclusionLabel')}
            rules={[{ required: true, message: t('review.conclusionRequired') }]}
          >
            <Select options={conclusionOptions} />
          </Form.Item>
          <Form.Item name="conclusionComment" label={t('review.conclusionComment')}>
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
