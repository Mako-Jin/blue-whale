// OA 用车管理页：用车申请（派车/回车）、车辆主数据、司机主数据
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
  Tabs,
  Tag,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import {
  createBooking,
  createDriver,
  createVehicle,
  deleteBooking,
  deleteDriver,
  deleteVehicle,
  dispatchBooking,
  pageBookings,
  pageDrivers,
  pageVehicles,
  returnVehicle,
  updateBooking,
  updateBookingStatus,
  updateDriver,
  updateVehicle,
  type OaAdministrativeStatus,
  type OaDriver,
  type OaDriverInput,
  type OaVehicle,
  type OaVehicleBooking,
  type OaVehicleBookingInput,
  type OaVehicleInput,
} from '../../api/administrative';
import { getCurrentUser } from '../../api/client';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import type { MessageKey } from '../../i18n/messages';

/** 审批状态文案 */
const STATUS_META: Record<OaAdministrativeStatus, { labelKey: MessageKey; color: string }> = {
  PENDING: { labelKey: 'dict.status.PENDING', color: 'processing' },
  APPROVED: { labelKey: 'dict.status.APPROVED', color: 'success' },
  REJECTED: { labelKey: 'dict.status.REJECTED', color: 'error' },
  CANCELLED: { labelKey: 'dict.status.CANCELLED', color: 'default' },
};

/** 用车申请表单值 */
interface BookingFormValues {
  applicant: string;
  applicantId?: number;
  deptId?: number;
  timeRange: [Dayjs, Dayjs];
  origin?: string;
  destination?: string;
  reason?: string;
  remark?: string;
}

/** 车辆表单值 */
interface VehicleFormValues {
  plateNo: string;
  vehicleType?: string;
  seats?: number;
  status: string;
  currentMileage?: number;
  purchaseDate?: Dayjs;
  remark?: string;
}

/** 司机表单值 */
interface DriverFormValues {
  name: string;
  phone?: string;
  licenseNo: string;
  licenseType?: string;
  status: string;
  remark?: string;
}

/** 时间格式化为展示文本 */
function timeText(value?: string): string {
  return value ? value.replace('T', ' ').slice(0, 16) : '-';
}

export default function VehicleAdminPage() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const user = getCurrentUser();

  const [bookings, setBookings] = useState<OaVehicleBooking[]>([]);
  const [bookingTotal, setBookingTotal] = useState(0);
  const [bookingPage, setBookingPage] = useState(1);
  const [bookingKeyword, setBookingKeyword] = useState('');
  const [bookingStatus, setBookingStatus] = useState<OaAdministrativeStatus | ''>('');

  const [vehicles, setVehicles] = useState<OaVehicle[]>([]);
  const [drivers, setDrivers] = useState<OaDriver[]>([]);
  const [loading, setLoading] = useState(false);

  const [bookingModal, setBookingModal] = useState(false);
  const [editingBooking, setEditingBooking] = useState<OaVehicleBooking | null>(null);
  const [vehicleModal, setVehicleModal] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<OaVehicle | null>(null);
  const [driverModal, setDriverModal] = useState(false);
  const [editingDriver, setEditingDriver] = useState<OaDriver | null>(null);
  const [dispatchModal, setDispatchModal] = useState(false);
  const [dispatchTarget, setDispatchTarget] = useState<OaVehicleBooking | null>(null);
  const [returnModal, setReturnModal] = useState(false);
  const [returnTarget, setReturnTarget] = useState<OaVehicleBooking | null>(null);
  const [saving, setSaving] = useState(false);

  const [bookingForm] = Form.useForm<BookingFormValues>();
  const [vehicleForm] = Form.useForm<VehicleFormValues>();
  const [driverForm] = Form.useForm<DriverFormValues>();
  const [dispatchForm] = Form.useForm<{ vehicleId: number; driverId: number }>();
  const [returnForm] = Form.useForm<{
    startMileage: number;
    endMileage: number;
    fuelCost?: number;
    remark?: string;
  }>();

  const canAdd = hasPermission('sys:oa:vehicle:add');
  const canEdit = hasPermission('sys:oa:vehicle:edit');
  const canDelete = hasPermission('sys:oa:vehicle:delete');
  const canBookingAdd = hasPermission('sys:oa:vehicle:booking:add');
  const canBookingEdit = hasPermission('sys:oa:vehicle:booking:edit');
  const canDispatch = hasPermission('sys:oa:vehicle:dispatch');
  const canReturn = hasPermission('sys:oa:vehicle:return');

  const loadBookings = useCallback(async () => {
    try {
      const page = await pageBookings({
        current: bookingPage,
        size: 10,
        keyword: bookingKeyword.trim() || undefined,
        status: bookingStatus,
      });
      setBookings(page.records);
      setBookingTotal(page.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('admin.vehicle.queryFailed'));
      setBookings([]);
      setBookingTotal(0);
    }
  }, [bookingPage, bookingKeyword, bookingStatus, message]);

  const loadMasters = useCallback(async () => {
    try {
      const [vehiclePage, driverPage] = await Promise.all([
        pageVehicles({ current: 1, size: 100 }),
        pageDrivers({ current: 1, size: 100 }),
      ]);
      setVehicles(vehiclePage.records);
      setDrivers(driverPage.records);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('admin.vehicle.masterQueryFailed'));
    }
  }, [message]);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadBookings(), loadMasters()]);
    } finally {
      setLoading(false);
    }
  }, [loadBookings, loadMasters]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const openBooking = (record: OaVehicleBooking | null) => {
    setEditingBooking(record);
    bookingForm.resetFields();
    bookingForm.setFieldsValue({
      applicant: record?.applicant ?? user?.nickname ?? user?.username ?? '',
      applicantId:
        record?.applicantId ?? (typeof user?.userId === 'number' ? user.userId : undefined),
      deptId: record?.deptId,
      timeRange: record
        ? [dayjs(record.startTime), dayjs(record.endTime)]
        : [dayjs().hour(9).minute(0), dayjs().hour(18).minute(0)],
      origin: record?.origin,
      destination: record?.destination,
      reason: record?.reason,
      remark: record?.remark,
    });
    setBookingModal(true);
  };

  const saveBooking = async () => {
    const values = await bookingForm.validateFields();
    const payload: OaVehicleBookingInput = {
      applicant: values.applicant.trim(),
      applicantId: values.applicantId,
      deptId: values.deptId,
      startTime: values.timeRange[0].format('YYYY-MM-DDTHH:mm:ss'),
      endTime: values.timeRange[1].format('YYYY-MM-DDTHH:mm:ss'),
      origin: values.origin?.trim() || undefined,
      destination: values.destination?.trim() || undefined,
      reason: values.reason?.trim() || undefined,
      remark: values.remark?.trim() || undefined,
    };
    setSaving(true);
    try {
      if (editingBooking) {
        await updateBooking(editingBooking.id, payload);
        message.success(t('admin.vehicle.bookingUpdated'));
      } else {
        await createBooking(payload);
        message.success(t('admin.vehicle.bookingCreated'));
      }
      setBookingModal(false);
      await refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('admin.vehicle.bookingSaveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const cancelBooking = async (record: OaVehicleBooking) => {
    try {
      await updateBookingStatus(record.id, 'CANCELLED');
      message.success(t('admin.vehicle.bookingCancelled'));
      await refresh();
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : tt('admin.vehicle.bookingCancelFailed'),
      );
    }
  };

  const removeBooking = async (record: OaVehicleBooking) => {
    try {
      await deleteBooking(record.id);
      message.success(t('admin.vehicle.bookingDeleted'));
      await refresh();
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : tt('admin.vehicle.bookingDeleteFailed'),
      );
    }
  };

  const openDispatch = (record: OaVehicleBooking) => {
    setDispatchTarget(record);
    dispatchForm.resetFields();
    setDispatchModal(true);
  };

  const handleDispatch = async () => {
    if (!dispatchTarget) {
      return;
    }
    const values = await dispatchForm.validateFields();
    setSaving(true);
    try {
      await dispatchBooking(dispatchTarget.id, values);
      message.success(t('admin.vehicle.dispatched'));
      setDispatchModal(false);
      await refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('admin.vehicle.dispatchFailed'));
    } finally {
      setSaving(false);
    }
  };

  const openReturn = (record: OaVehicleBooking) => {
    setReturnTarget(record);
    returnForm.resetFields();
    const vehicle = vehicles.find((item) => item.id === record.vehicleId);
    returnForm.setFieldsValue({
      startMileage: Number(vehicle?.currentMileage ?? 0),
      endMileage: Number(vehicle?.currentMileage ?? 0),
      fuelCost: 0,
    });
    setReturnModal(true);
  };

  const handleReturn = async () => {
    if (!returnTarget) {
      return;
    }
    const values = await returnForm.validateFields();
    setSaving(true);
    try {
      await returnVehicle(returnTarget.id, values);
      message.success(t('admin.vehicle.returnRegistered'));
      setReturnModal(false);
      await refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('admin.vehicle.returnFailed'));
    } finally {
      setSaving(false);
    }
  };

  const openVehicle = (record: OaVehicle | null) => {
    setEditingVehicle(record);
    vehicleForm.resetFields();
    vehicleForm.setFieldsValue({
      plateNo: record?.plateNo,
      vehicleType: record?.vehicleType,
      seats: record?.seats,
      status: record?.status ?? 'ENABLED',
      currentMileage: record?.currentMileage === undefined ? 0 : Number(record.currentMileage),
      purchaseDate: record?.purchaseDate ? dayjs(record.purchaseDate) : undefined,
      remark: record?.remark,
    });
    setVehicleModal(true);
  };

  const saveVehicle = async () => {
    const values = await vehicleForm.validateFields();
    const payload: OaVehicleInput = {
      plateNo: values.plateNo.trim(),
      vehicleType: values.vehicleType?.trim() || undefined,
      seats: values.seats,
      status: values.status,
      currentMileage: values.currentMileage,
      purchaseDate: values.purchaseDate?.format('YYYY-MM-DD'),
      remark: values.remark?.trim() || undefined,
    };
    setSaving(true);
    try {
      if (editingVehicle) {
        await updateVehicle(editingVehicle.id, payload);
        message.success(t('admin.vehicle.updated'));
      } else {
        await createVehicle(payload);
        message.success(t('admin.vehicle.created'));
      }
      setVehicleModal(false);
      await refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('admin.vehicle.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const openDriver = (record: OaDriver | null) => {
    setEditingDriver(record);
    driverForm.resetFields();
    driverForm.setFieldsValue({
      name: record?.name,
      phone: record?.phone,
      licenseNo: record?.licenseNo,
      licenseType: record?.licenseType,
      status: record?.status ?? 'ENABLED',
      remark: record?.remark,
    });
    setDriverModal(true);
  };

  const saveDriver = async () => {
    const values = await driverForm.validateFields();
    const payload: OaDriverInput = {
      name: values.name.trim(),
      phone: values.phone?.trim() || undefined,
      licenseNo: values.licenseNo.trim(),
      licenseType: values.licenseType?.trim() || undefined,
      status: values.status,
      remark: values.remark?.trim() || undefined,
    };
    setSaving(true);
    try {
      if (editingDriver) {
        await updateDriver(editingDriver.id, payload);
        message.success(t('admin.driver.updated'));
      } else {
        await createDriver(payload);
        message.success(t('admin.driver.created'));
      }
      setDriverModal(false);
      await refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('admin.driver.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const bookingColumns: TableProps<OaVehicleBooking>['columns'] = [
    { title: t('admin.vehicle.code'), dataIndex: 'code', key: 'code', width: 170 },
    { title: t('common.applicant'), dataIndex: 'applicant', key: 'applicant', width: 110 },
    {
      title: t('admin.vehicle.time'),
      key: 'time',
      width: 300,
      render: (_value, record) => `${timeText(record.startTime)} ~ ${timeText(record.endTime)}`,
    },
    {
      title: t('admin.vehicle.route'),
      key: 'route',
      ellipsis: true,
      render: (_value, record) => `${record.origin ?? '-'} → ${record.destination ?? '-'}`,
    },
    { title: t('admin.reason'), dataIndex: 'reason', key: 'reason', ellipsis: true },
    {
      title: t('admin.vehicle.vehicle'),
      dataIndex: 'vehicleId',
      key: 'vehicleId',
      width: 120,
      render: (value?: number) =>
        value ? (vehicles.find((item) => item.id === value)?.plateNo ?? value) : '-',
    },
    {
      title: t('admin.vehicle.driver'),
      dataIndex: 'driverId',
      key: 'driverId',
      width: 110,
      render: (value?: number) =>
        value ? (drivers.find((item) => item.id === value)?.name ?? value) : '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: OaAdministrativeStatus) => {
        const meta = STATUS_META[value] ?? { labelKey: value as MessageKey, color: 'default' };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 250,
      render: (_value, record) => (
        <Space size={4}>
          {record.status === 'PENDING' && canBookingEdit ? (
            <Button type="link" size="small" onClick={() => openBooking(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {record.status === 'PENDING' && canBookingEdit ? (
            <Popconfirm
              title={t('admin.vehicle.confirmCancelBooking')}
              onConfirm={() => void cancelBooking(record)}
            >
              <Button type="link" size="small">
                {t('admin.vehicle.cancelBooking')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'PENDING' && canBookingEdit ? (
            <Popconfirm
              title={t('admin.vehicle.confirmDeleteBooking')}
              onConfirm={() => void removeBooking(record)}
            >
              <Button type="link" size="small" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'APPROVED' && !record.vehicleId && canDispatch ? (
            <Button type="link" size="small" onClick={() => openDispatch(record)}>
              {t('admin.vehicle.dispatchTitle')}
            </Button>
          ) : null}
          {record.status === 'APPROVED' && record.vehicleId && canReturn ? (
            <Button type="link" size="small" onClick={() => openReturn(record)}>
              {t('admin.vehicle.returnTitle')}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  const vehicleColumns: TableProps<OaVehicle>['columns'] = [
    { title: t('admin.vehicle.plateNo'), dataIndex: 'plateNo', key: 'plateNo', width: 130 },
    { title: t('admin.vehicle.type'), dataIndex: 'vehicleType', key: 'vehicleType', width: 120 },
    { title: t('admin.vehicle.seats'), dataIndex: 'seats', key: 'seats', width: 90 },
    {
      title: t('admin.vehicle.currentMileage'),
      dataIndex: 'currentMileage',
      key: 'currentMileage',
      width: 120,
      align: 'right',
      render: (value?: number) => Number(value ?? 0).toFixed(1),
    },
    {
      title: t('admin.vehicle.purchaseDate'),
      dataIndex: 'purchaseDate',
      key: 'purchaseDate',
      width: 120,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value?: string) => (
        <Tag color={value === 'ENABLED' ? 'success' : 'default'}>
          {value === 'ENABLED' ? t('common.enabled') : t('common.disabled')}
        </Tag>
      ),
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark', ellipsis: true },
    {
      title: t('common.actions'),
      key: 'action',
      width: 140,
      render: (_value, record) => (
        <Space size={4}>
          {canEdit ? (
            <Button type="link" size="small" onClick={() => openVehicle(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {canDelete ? (
            <Popconfirm
              title={t('admin.vehicle.confirmDeleteVehicle')}
              onConfirm={async () => {
                try {
                  await deleteVehicle(record.id);
                  message.success(t('admin.vehicle.deleted'));
                  await refresh();
                } catch (error) {
                  message.error(
                    error instanceof Error ? error.message : tt('admin.vehicle.deleteFailed'),
                  );
                }
              }}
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

  const driverColumns: TableProps<OaDriver>['columns'] = [
    { title: t('admin.driver.name'), dataIndex: 'name', key: 'name', width: 110 },
    { title: t('common.phone'), dataIndex: 'phone', key: 'phone', width: 140 },
    { title: t('admin.driver.licenseNo'), dataIndex: 'licenseNo', key: 'licenseNo', width: 170 },
    {
      title: t('admin.driver.licenseType'),
      dataIndex: 'licenseType',
      key: 'licenseType',
      width: 110,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value?: string) => (
        <Tag color={value === 'ENABLED' ? 'success' : 'default'}>
          {value === 'ENABLED' ? t('common.enabled') : t('common.disabled')}
        </Tag>
      ),
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark', ellipsis: true },
    {
      title: t('common.actions'),
      key: 'action',
      width: 140,
      render: (_value, record) => (
        <Space size={4}>
          {canEdit ? (
            <Button type="link" size="small" onClick={() => openDriver(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {canDelete ? (
            <Popconfirm
              title={t('admin.driver.confirmDelete')}
              onConfirm={async () => {
                try {
                  await deleteDriver(record.id);
                  message.success(t('admin.driver.deleted'));
                  await refresh();
                } catch (error) {
                  message.error(
                    error instanceof Error ? error.message : tt('admin.driver.deleteFailed'),
                  );
                }
              }}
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
    <>
      <Tabs
        items={[
          {
            key: 'bookings',
            label: t('admin.vehicle.tabBookings'),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <Space wrap>
                  <Input
                    allowClear
                    placeholder={t('admin.keywordPlaceholder')}
                    style={{ width: 200 }}
                    value={bookingKeyword}
                    onChange={(event) => {
                      setBookingKeyword(event.target.value);
                      setBookingPage(1);
                    }}
                  />
                  <Select
                    allowClear
                    placeholder={t('common.status')}
                    style={{ width: 130 }}
                    value={bookingStatus || undefined}
                    options={Object.entries(STATUS_META).map(([value, meta]) => ({
                      label: t(meta.labelKey),
                      value,
                    }))}
                    onChange={(value) => {
                      setBookingStatus((value as OaAdministrativeStatus) ?? '');
                      setBookingPage(1);
                    }}
                  />
                  {canBookingAdd ? (
                    <Button type="primary" onClick={() => openBooking(null)}>
                      {t('admin.vehicle.createBookingTitle')}
                    </Button>
                  ) : null}
                  <Button onClick={() => void refresh()}>{t('common.refresh')}</Button>
                </Space>
                <Table<OaVehicleBooking>
                  rowKey="id"
                  loading={loading}
                  columns={bookingColumns}
                  dataSource={bookings}
                  scroll={{ x: 1500 }}
                  pagination={{
                    current: bookingPage,
                    pageSize: 10,
                    total: bookingTotal,
                    onChange: (page) => setBookingPage(page),
                  }}
                />
              </Space>
            ),
          },
          {
            key: 'vehicles',
            label: t('admin.vehicle.vehicle'),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <Space>
                  {canAdd ? (
                    <Button type="primary" onClick={() => openVehicle(null)}>
                      {t('admin.vehicle.createTitle')}
                    </Button>
                  ) : null}
                  <Button loading={loading} onClick={() => void refresh()}>
                    {t('common.refresh')}
                  </Button>
                </Space>
                <Table<OaVehicle>
                  rowKey="id"
                  loading={loading}
                  columns={vehicleColumns}
                  dataSource={vehicles}
                  scroll={{ x: 1100 }}
                  pagination={false}
                />
              </Space>
            ),
          },
          {
            key: 'drivers',
            label: t('admin.vehicle.driver'),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <Space>
                  {canAdd ? (
                    <Button type="primary" onClick={() => openDriver(null)}>
                      {t('admin.driver.createTitle')}
                    </Button>
                  ) : null}
                  <Button loading={loading} onClick={() => void refresh()}>
                    {t('common.refresh')}
                  </Button>
                </Space>
                <Table<OaDriver>
                  rowKey="id"
                  loading={loading}
                  columns={driverColumns}
                  dataSource={drivers}
                  scroll={{ x: 1100 }}
                  pagination={false}
                />
              </Space>
            ),
          },
        ]}
      />
      <Modal
        open={bookingModal}
        title={
          editingBooking
            ? t('admin.vehicle.editBookingTitle')
            : t('admin.vehicle.createBookingTitle')
        }
        width={640}
        onOk={() => void saveBooking()}
        confirmLoading={saving}
        onCancel={() => setBookingModal(false)}
        destroyOnClose
      >
        <Form form={bookingForm} layout="vertical">
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="applicant"
              label={t('common.applicant')}
              rules={[{ required: true, message: t('admin.applicantRequired') }]}
              style={{ flex: 1 }}
            >
              <Input maxLength={64} />
            </Form.Item>
            <Form.Item name="applicantId" label={t('admin.applicantId')} style={{ flex: 1 }}>
              <InputNumber style={{ width: '100%' }} min={1} precision={0} />
            </Form.Item>
            <Form.Item name="deptId" label={t('admin.deptId')} style={{ flex: 1 }}>
              <InputNumber style={{ width: '100%' }} min={1} precision={0} />
            </Form.Item>
          </Space>
          <Form.Item
            name="timeRange"
            label={t('admin.vehicle.time')}
            rules={[{ required: true, message: t('admin.vehicle.timeRequired') }]}
          >
            <DatePicker.RangePicker showTime style={{ width: '100%' }} format="YYYY-MM-DD HH:mm" />
          </Form.Item>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item name="origin" label={t('admin.vehicle.origin')} style={{ flex: 1 }}>
              <Input maxLength={128} />
            </Form.Item>
            <Form.Item
              name="destination"
              label={t('admin.vehicle.destination')}
              style={{ flex: 1 }}
            >
              <Input maxLength={128} />
            </Form.Item>
          </Space>
          <Form.Item name="reason" label={t('admin.vehicle.reason')}>
            <Input.TextArea rows={2} maxLength={255} showCount />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} showCount />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={dispatchModal}
        title={t('admin.vehicle.dispatchTitle')}
        onOk={() => void handleDispatch()}
        confirmLoading={saving}
        onCancel={() => setDispatchModal(false)}
        destroyOnClose
      >
        <Form form={dispatchForm} layout="vertical">
          <Form.Item
            name="vehicleId"
            label={t('admin.vehicle.vehicle')}
            rules={[{ required: true, message: t('admin.vehicle.vehicleRequired') }]}
          >
            <Select
              options={vehicles
                .filter((item) => item.status === 'ENABLED')
                .map((item) => ({
                  label: t('admin.vehicle.seatsOption', {
                    plate: item.plateNo,
                    seats: item.seats ?? '-',
                  }),
                  value: item.id,
                }))}
            />
          </Form.Item>
          <Form.Item
            name="driverId"
            label={t('admin.vehicle.driver')}
            rules={[{ required: true, message: t('admin.vehicle.driverRequired') }]}
          >
            <Select
              options={drivers
                .filter((item) => item.status === 'ENABLED')
                .map((item) => ({
                  label: `${item.name}（${item.licenseType ?? '-'}）`,
                  value: item.id,
                }))}
            />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={returnModal}
        title={t('admin.vehicle.returnTitle')}
        onOk={() => void handleReturn()}
        confirmLoading={saving}
        onCancel={() => setReturnModal(false)}
        destroyOnClose
      >
        <Form form={returnForm} layout="vertical">
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="startMileage"
              label={t('admin.vehicle.startMileage')}
              rules={[{ required: true, message: t('admin.vehicle.startMileageRequired') }]}
              style={{ flex: 1 }}
            >
              <InputNumber style={{ width: '100%' }} min={0} precision={1} />
            </Form.Item>
            <Form.Item
              name="endMileage"
              label={t('admin.vehicle.endMileage')}
              rules={[{ required: true, message: t('admin.vehicle.endMileageRequired') }]}
              style={{ flex: 1 }}
            >
              <InputNumber style={{ width: '100%' }} min={0} precision={1} />
            </Form.Item>
            <Form.Item name="fuelCost" label={t('admin.vehicle.fuelCost')} style={{ flex: 1 }}>
              <InputNumber style={{ width: '100%' }} min={0} precision={2} />
            </Form.Item>
          </Space>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} showCount />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={vehicleModal}
        title={editingVehicle ? t('admin.vehicle.editTitle') : t('admin.vehicle.createTitle')}
        onOk={() => void saveVehicle()}
        confirmLoading={saving}
        onCancel={() => setVehicleModal(false)}
        destroyOnClose
      >
        <Form form={vehicleForm} layout="vertical">
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="plateNo"
              label={t('admin.vehicle.plateNo')}
              rules={[{ required: true, message: t('admin.vehicle.plateRequired') }]}
              style={{ flex: 1 }}
            >
              <Input maxLength={32} />
            </Form.Item>
            <Form.Item name="vehicleType" label={t('admin.vehicle.type')} style={{ flex: 1 }}>
              <Input maxLength={32} placeholder={t('admin.vehicle.typePlaceholder')} />
            </Form.Item>
            <Form.Item name="seats" label={t('admin.vehicle.seats')} style={{ flex: 1 }}>
              <InputNumber style={{ width: '100%' }} min={1} precision={0} />
            </Form.Item>
          </Space>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="currentMileage"
              label={t('admin.vehicle.currentMileage')}
              style={{ flex: 1 }}
            >
              <InputNumber style={{ width: '100%' }} min={0} precision={1} />
            </Form.Item>
            <Form.Item
              name="purchaseDate"
              label={t('admin.vehicle.purchaseDate')}
              style={{ flex: 1 }}
            >
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="status" label={t('common.status')} style={{ flex: 1 }}>
              <Select
                options={[
                  { label: t('common.enabled'), value: 'ENABLED' },
                  { label: t('common.disabled'), value: 'DISABLED' },
                ]}
              />
            </Form.Item>
          </Space>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} showCount />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={driverModal}
        title={editingDriver ? t('admin.driver.editTitle') : t('admin.driver.createTitle')}
        onOk={() => void saveDriver()}
        confirmLoading={saving}
        onCancel={() => setDriverModal(false)}
        destroyOnClose
      >
        <Form form={driverForm} layout="vertical">
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="name"
              label={t('admin.driver.name')}
              rules={[{ required: true, message: t('admin.driver.nameRequired') }]}
              style={{ flex: 1 }}
            >
              <Input maxLength={64} />
            </Form.Item>
            <Form.Item name="phone" label={t('common.phone')} style={{ flex: 1 }}>
              <Input maxLength={32} />
            </Form.Item>
            <Form.Item name="status" label={t('common.status')} style={{ flex: 1 }}>
              <Select
                options={[
                  { label: t('common.enabled'), value: 'ENABLED' },
                  { label: t('common.disabled'), value: 'DISABLED' },
                ]}
              />
            </Form.Item>
          </Space>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="licenseNo"
              label={t('admin.driver.licenseNo')}
              rules={[{ required: true, message: t('admin.driver.licenseNoRequired') }]}
              style={{ flex: 2 }}
            >
              <Input maxLength={64} />
            </Form.Item>
            <Form.Item name="licenseType" label={t('admin.driver.licenseType')} style={{ flex: 1 }}>
              <Input maxLength={16} placeholder={t('admin.driver.licenseTypePlaceholder')} />
            </Form.Item>
          </Space>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
