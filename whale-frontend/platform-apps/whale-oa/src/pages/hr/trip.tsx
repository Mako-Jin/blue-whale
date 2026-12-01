// OA 出差申请页：筛选查询、新增/编辑弹窗（含行程明细）、提交报告、撤销与删除
import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import {
  createTrip,
  deleteTrip,
  getTrip,
  pageTrips,
  submitTripReport,
  updateTrip,
  updateTripStatus,
  type OaTrip,
  type OaTripInput,
  type OaTripReportStatus,
  type OaTripStatus,
  type OaTripTransport,
} from '../../api/trip';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import { tt } from '../../i18n/t';

/** 状态文案与颜色 */
const STATUS_META: Record<OaTripStatus, { labelKey: MessageKey; color: string }> = {
  PENDING: { labelKey: 'dict.status.PENDING', color: 'processing' },
  APPROVED: { labelKey: 'dict.status.APPROVED', color: 'success' },
  REJECTED: { labelKey: 'dict.status.REJECTED', color: 'error' },
  CANCELLED: { labelKey: 'dict.status.CANCELLED', color: 'default' },
};

/** 交通方式文案 */
const TRANSPORT_META: Record<OaTripTransport, MessageKey> = {
  TRAIN: 'hr.trip.transport.TRAIN',
  PLANE: 'hr.trip.transport.PLANE',
  CAR: 'hr.trip.transport.CAR',
  OTHER: 'hr.trip.transport.OTHER',
};

/** 报告状态文案 */
const REPORT_META: Record<OaTripReportStatus, { labelKey: MessageKey; color: string }> = {
  PENDING: { labelKey: 'hr.trip.reportStatus.PENDING', color: 'warning' },
  SUBMITTED: { labelKey: 'hr.trip.reportStatus.SUBMITTED', color: 'success' },
};

/** 行程表单行 */
interface ItineraryFormValues {
  tripDate?: Dayjs;
  fromPlace?: string;
  toPlace?: string;
  transport?: OaTripTransport;
  remark?: string;
}

/** 表单字段 */
interface TripFormValues {
  code: string;
  applicant: string;
  applicantId?: number;
  destination: string;
  dateRange: [Dayjs, Dayjs];
  transportType: OaTripTransport;
  budgetAmount?: number;
  advanceAmount?: number;
  itineraries?: ItineraryFormValues[];
  remark?: string;
}

export default function TripPage() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [data, setData] = useState<OaTrip[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(10);
  const [loading, setLoading] = useState(false);
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<OaTripStatus | ''>('');
  const [applicant, setApplicant] = useState('');
  const [destination, setDestination] = useState('');
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs] | null>(null);

  const [editing, setEditing] = useState<OaTrip | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reporting, setReporting] = useState<OaTrip | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportSaving, setReportSaving] = useState(false);

  const [form] = Form.useForm<TripFormValues>();
  const [reportForm] = Form.useForm<{ content: string }>();

  const canAdd = hasPermission('sys:oa:trip:add');
  const canEdit = hasPermission('sys:oa:trip:edit');
  const canDelete = hasPermission('sys:oa:trip:delete');
  const canReport = hasPermission('sys:oa:trip:report');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageTrips({
        current,
        size,
        code: code.trim() || undefined,
        status,
        applicant: applicant.trim() || undefined,
        destination: destination.trim() || undefined,
        dateFrom: dateRange?.[0].format('YYYY-MM-DD'),
        dateTo: dateRange?.[1].format('YYYY-MM-DD'),
      });
      setData(page.records);
      setTotal(page.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('hr.trip.queryFailed'));
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [current, size, code, status, applicant, destination, dateRange, message]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      transportType: 'TRAIN',
      dateRange: [dayjs(), dayjs().add(1, 'day')],
      budgetAmount: 0,
      advanceAmount: 0,
      itineraries: [],
    });
    setModalOpen(true);
  };

  const openEdit = async (record: OaTrip) => {
    setEditing(record);
    form.resetFields();
    const detail = await getTrip(record.id).catch(() => record);
    form.setFieldsValue({
      code: detail.code,
      applicant: detail.applicant,
      applicantId: detail.applicantId,
      destination: detail.destination,
      dateRange: [dayjs(detail.startDate), dayjs(detail.endDate)],
      transportType: detail.transportType,
      budgetAmount: detail.budgetAmount,
      advanceAmount: detail.advanceAmount,
      itineraries: (detail.itineraries ?? []).map((item) => ({
        tripDate: dayjs(item.tripDate),
        fromPlace: item.fromPlace,
        toPlace: item.toPlace,
        transport: item.transport,
        remark: item.remark,
      })),
      remark: detail.remark,
    });
    setModalOpen(true);
  };

  const buildItineraries = (values: ItineraryFormValues[] | undefined, start: Dayjs, end: Dayjs) =>
    (values ?? [])
      .map((item, index) => ({
        dayNo: index + 1,
        tripDate: (item.tripDate ?? start).format('YYYY-MM-DD'),
        fromPlace: item.fromPlace?.trim() ?? '',
        toPlace: item.toPlace?.trim() ?? '',
        transport: item.transport ?? 'TRAIN',
        remark: item.remark?.trim() || undefined,
      }))
      .filter((item) => {
        const inRange =
          !dayjs(item.tripDate).isBefore(start, 'day') && !dayjs(item.tripDate).isAfter(end, 'day');
        return item.fromPlace !== '' && item.toPlace !== '' && inRange;
      });

  const handleSave = async () => {
    const values = await form.validateFields();
    const [start, end] = values.dateRange;
    const payload: OaTripInput = {
      code: values.code.trim(),
      applicant: values.applicant.trim(),
      applicantId: values.applicantId,
      destination: values.destination.trim(),
      startDate: start.format('YYYY-MM-DD'),
      endDate: end.format('YYYY-MM-DD'),
      transportType: values.transportType,
      budgetAmount: values.budgetAmount ?? 0,
      advanceAmount: values.advanceAmount ?? 0,
      itineraries: buildItineraries(values.itineraries, start, end),
      remark: values.remark?.trim() || undefined,
    };
    setSaving(true);
    try {
      if (editing) {
        await updateTrip(editing.id, payload);
        message.success(t('hr.trip.updated'));
      } else {
        await createTrip(payload);
        message.success(t('hr.trip.submitted'));
      }
      setModalOpen(false);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('hr.trip.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async (record: OaTrip) => {
    try {
      await updateTripStatus(record.id, 'CANCELLED');
      message.success(t('hr.trip.cancelled'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('hr.trip.cancelFailed'));
    }
  };

  const handleDelete = async (record: OaTrip) => {
    try {
      await deleteTrip(record.id);
      message.success(t('hr.trip.deleted'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('hr.trip.deleteFailed'));
    }
  };

  const openReport = (record: OaTrip) => {
    setReporting(record);
    reportForm.resetFields();
    setReportOpen(true);
  };

  const handleReport = async () => {
    if (!reporting) {
      return;
    }
    const values = await reportForm.validateFields();
    setReportSaving(true);
    try {
      await submitTripReport(reporting.id, values.content.trim());
      message.success(t('hr.trip.reportSubmitted'));
      setReportOpen(false);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('hr.trip.reportFailed'));
    } finally {
      setReportSaving(false);
    }
  };

  const columns: TableProps<OaTrip>['columns'] = [
    { title: t('common.applyCode'), dataIndex: 'code', key: 'code', width: 170 },
    { title: t('common.applicant'), dataIndex: 'applicant', key: 'applicant', width: 110 },
    {
      title: t('hr.trip.col.destination'),
      dataIndex: 'destination',
      key: 'destination',
      width: 130,
      ellipsis: true,
    },
    {
      title: t('hr.trip.col.dates'),
      key: 'period',
      width: 200,
      render: (_value, record) => `${record.startDate} ~ ${record.endDate}`,
    },
    { title: t('hr.trip.col.days'), dataIndex: 'days', key: 'days', width: 70 },
    {
      title: t('hr.trip.col.transport'),
      dataIndex: 'transportType',
      key: 'transportType',
      width: 80,
      render: (value: OaTripTransport) =>
        TRANSPORT_META[value] ? t(TRANSPORT_META[value]) : value,
    },
    {
      title: t('hr.trip.col.amount'),
      key: 'amount',
      width: 140,
      render: (_value, record) => `${record.budgetAmount ?? 0} / ${record.advanceAmount ?? 0}`,
    },
    {
      title: t('hr.trip.col.report'),
      dataIndex: 'reportStatus',
      key: 'reportStatus',
      width: 90,
      render: (value: OaTripReportStatus) => {
        const meta = REPORT_META[value] ?? { labelKey: value as MessageKey, color: 'default' };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value: OaTripStatus) => {
        const meta = STATUS_META[value] ?? { labelKey: value as MessageKey, color: 'default' };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 200,
      render: (_value, record) => {
        const actions = [];
        if (record.status === 'PENDING' && canEdit) {
          actions.push(
            <Button key="edit" type="link" size="small" onClick={() => void openEdit(record)}>
              {t('common.edit')}
            </Button>,
            <Button key="cancel" type="link" size="small" onClick={() => void handleCancel(record)}>
              {t('hr.trip.cancel')}
            </Button>,
          );
        }
        if (record.status === 'PENDING' && canDelete) {
          actions.push(
            <Popconfirm
              key="delete"
              title={t('hr.trip.confirmDelete')}
              onConfirm={() => void handleDelete(record)}
            >
              <Button type="link" size="small" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>,
          );
        }
        if (record.status === 'APPROVED' && record.reportStatus === 'PENDING' && canReport) {
          actions.push(
            <Button key="report" type="link" size="small" onClick={() => openReport(record)}>
              {t('hr.trip.submitReport')}
            </Button>,
          );
        }
        return actions.length > 0 ? <Space size={4}>{actions}</Space> : '-';
      },
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input
          allowClear
          placeholder={t('common.applyCode')}
          style={{ width: 170 }}
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
            setCurrent(1);
          }}
        />
        <Input
          allowClear
          placeholder={t('hr.trip.applicantAccount')}
          style={{ width: 150 }}
          value={applicant}
          onChange={(event) => {
            setApplicant(event.target.value);
            setCurrent(1);
          }}
        />
        <Input
          allowClear
          placeholder={t('hr.trip.col.destination')}
          style={{ width: 150 }}
          value={destination}
          onChange={(event) => {
            setDestination(event.target.value);
            setCurrent(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 130 }}
          value={status || undefined}
          options={Object.entries(STATUS_META).map(([value, meta]) => ({
            label: t(meta.labelKey),
            value,
          }))}
          onChange={(value) => {
            setStatus((value as OaTripStatus) ?? '');
            setCurrent(1);
          }}
        />
        <DatePicker.RangePicker
          value={dateRange}
          onChange={(value) => {
            setDateRange(value as [Dayjs, Dayjs] | null);
            setCurrent(1);
          }}
        />
        {canAdd ? (
          <Button type="primary" onClick={openCreate}>
            {t('hr.trip.create')}
          </Button>
        ) : null}
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
      </Space>
      <Table<OaTrip>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        scroll={{ x: 1300 }}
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
      <Modal
        open={modalOpen}
        title={editing ? t('hr.trip.modal.edit') : t('hr.trip.modal.create')}
        width={760}
        onOk={() => void handleSave()}
        confirmLoading={saving}
        onCancel={() => setModalOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="code"
              label={t('common.applyCode')}
              rules={[{ required: true, message: t('hr.trip.pleaseInputCode') }]}
              style={{ flex: 1 }}
            >
              <Input maxLength={64} placeholder={t('hr.trip.codePlaceholder')} />
            </Form.Item>
            <Form.Item
              name="applicant"
              label={t('hr.trip.applicantAccount')}
              rules={[{ required: true, message: t('hr.trip.pleaseInputApplicant') }]}
              style={{ flex: 1 }}
            >
              <Input maxLength={64} />
            </Form.Item>
            <Form.Item
              name="applicantId"
              label={t('hr.trip.field.applicantId')}
              style={{ flex: 1 }}
            >
              <InputNumber
                style={{ width: '100%' }}
                min={1}
                precision={0}
                placeholder={t('hr.optional')}
              />
            </Form.Item>
          </Space>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="destination"
              label={t('hr.trip.destination')}
              rules={[{ required: true, message: t('hr.trip.pleaseInputDestination') }]}
              style={{ flex: 1 }}
            >
              <Input maxLength={128} />
            </Form.Item>
            <Form.Item
              name="dateRange"
              label={t('hr.trip.col.dates')}
              rules={[{ required: true, message: t('hr.trip.pleaseSelectDates') }]}
              style={{ flex: 1 }}
            >
              <DatePicker.RangePicker style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="transportType" label={t('hr.trip.transportType')} style={{ flex: 1 }}>
              <Select
                options={Object.entries(TRANSPORT_META).map(([value, label]) => ({ label, value }))}
              />
            </Form.Item>
          </Space>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item name="budgetAmount" label={t('hr.trip.budgetAmount')} style={{ flex: 1 }}>
              <InputNumber style={{ width: '100%' }} min={0} precision={2} />
            </Form.Item>
            <Form.Item name="advanceAmount" label={t('hr.trip.advanceAmount')} style={{ flex: 1 }}>
              <InputNumber style={{ width: '100%' }} min={0} precision={2} />
            </Form.Item>
          </Space>
          <Form.List name="itineraries">
            {(fields, { add, remove }) => (
              <Space direction="vertical" size="small" style={{ width: '100%' }}>
                <Space>
                  <span>{t('hr.trip.itinerary')}</span>
                  <Button size="small" onClick={() => add({ transport: 'TRAIN' })}>
                    {t('hr.trip.addItinerary')}
                  </Button>
                </Space>
                {fields.map((field) => (
                  <Space key={field.key} size="small" align="baseline" wrap>
                    <Form.Item
                      name={[field.name, 'tripDate']}
                      rules={[{ required: true, message: t('hr.trip.selectItineraryDate') }]}
                    >
                      <DatePicker placeholder={t('hr.trip.itineraryDate')} />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, 'fromPlace']}
                      rules={[{ required: true, message: t('hr.trip.fromPlace') }]}
                    >
                      <Input
                        style={{ width: 130 }}
                        placeholder={t('hr.trip.fromPlace')}
                        maxLength={128}
                      />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, 'toPlace']}
                      rules={[{ required: true, message: t('hr.trip.toPlace') }]}
                    >
                      <Input
                        style={{ width: 130 }}
                        placeholder={t('hr.trip.toPlace')}
                        maxLength={128}
                      />
                    </Form.Item>
                    <Form.Item name={[field.name, 'transport']}>
                      <Select
                        style={{ width: 100 }}
                        options={Object.entries(TRANSPORT_META).map(([value, label]) => ({
                          label,
                          value,
                        }))}
                      />
                    </Form.Item>
                    <Form.Item name={[field.name, 'remark']}>
                      <Input
                        style={{ width: 150 }}
                        placeholder={t('common.remark')}
                        maxLength={255}
                      />
                    </Form.Item>
                    <Button type="link" size="small" danger onClick={() => remove(field.name)}>
                      {t('hr.trip.removeRow')}
                    </Button>
                  </Space>
                ))}
              </Space>
            )}
          </Form.List>
          <Form.Item name="remark" label={t('common.remark')} style={{ marginTop: 12 }}>
            <Input.TextArea rows={2} maxLength={255} showCount placeholder={t('hr.optional')} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={reportOpen}
        title={t('hr.trip.reportModalTitle')}
        onOk={() => void handleReport()}
        confirmLoading={reportSaving}
        onCancel={() => setReportOpen(false)}
        destroyOnClose
      >
        <Form form={reportForm} layout="vertical">
          <Form.Item
            name="content"
            label={t('hr.trip.reportContent')}
            rules={[{ required: true, message: t('hr.trip.pleaseInputReport') }]}
          >
            <Input.TextArea
              rows={6}
              maxLength={2048}
              showCount
              placeholder={t('hr.trip.reportPlaceholder')}
            />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
