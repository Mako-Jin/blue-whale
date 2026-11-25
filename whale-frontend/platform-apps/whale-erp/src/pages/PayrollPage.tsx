// ERP 薪资页：批次新建、计算、审批（计提凭证）、发放（发放凭证）、结账与我的工资条
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  DatePicker,
  Form,
  Input,
  Modal,
  Popconfirm,
  Space,
  Table,
  Tag,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import {
  approvePayroll,
  calculatePayroll,
  cancelPayroll,
  closePayroll,
  createPayroll,
  getPayroll,
  hrStatusColor,
  hrStatusLabel,
  myPayslips,
  pagePayrolls,
  payPayroll,
  type PayrollRunView,
  type PayslipView,
} from '../api/hr';
import { useI18n } from '../i18n';
import { hasPermission } from '../utils/permission';
import { money, quantity } from '../utils/scm';

/** 新建薪资批次表单 */
interface PayrollFormValues {
  month: Dayjs;
  remark?: string;
}

/** 新建薪资批次弹窗 */
function PayrollModal({
  open,
  onCancel,
  onSaved,
}: {
  open: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<PayrollFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ month: dayjs() });
  }, [open, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createPayroll({
      period: values.month.format('YYYY-MM'),
      remark: values.remark,
    });
    message.success(t('ehr.payroll.created'));
    onSaved();
  };

  return (
    <Modal open={open} title={t('ehr.payroll.create')} onOk={handleOk} onCancel={onCancel} destroyOnHidden>
      <Form form={form} layout="vertical">
        <Form.Item
          name="month"
          label={t('ehr.payroll.period')}
          rules={[{ required: true, message: t('ehr.payroll.periodRequired') }]}
        >
          <DatePicker picker="month" format="YYYY-MM" />
        </Form.Item>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 薪资页 */
export default function PayrollPage() {
  const { t } = useI18n();
  const [data, setData] = useState<PayrollRunView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<PayrollRunView | null>(null);
  const [myOpen, setMyOpen] = useState(false);
  const [myData, setMyData] = useState<PayrollRunView[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pagePayrolls({ size: 50, keyword, status });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const act = async (action: (id: number) => Promise<PayrollRunView>, id: number, text: string) => {
    await action(id);
    message.success(text);
    setVersion((value) => value + 1);
  };

  const handleDetail = async (id: number) => {
    setDetail(await getPayroll(id));
  };

  const openMy = async () => {
    const page = await myPayslips({ size: 20 });
    setMyData(page.records);
    setMyOpen(true);
  };

  const columns: TableProps<PayrollRunView>['columns'] = [
    { title: t('ehr.payroll.no'), dataIndex: 'runNo', key: 'runNo', width: 170 },
    { title: t('ehr.payroll.period'), dataIndex: 'period', key: 'period', width: 110 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) => (
        <Tag color={hrStatusColor(String(value))}>{hrStatusLabel(String(value), t)}</Tag>
      ),
    },
    { title: t('ehr.payroll.employeeCount'), dataIndex: 'employeeCount', key: 'employeeCount', width: 80 },
    {
      title: t('ehr.payroll.totalGross'),
      dataIndex: 'totalGross',
      key: 'totalGross',
      width: 130,
      render: money,
    },
    {
      title: t('ehr.payroll.totalSocial'),
      dataIndex: 'totalSocialInsurance',
      key: 'totalSocialInsurance',
      width: 120,
      render: money,
    },
    {
      title: t('ehr.payroll.totalFund'),
      dataIndex: 'totalHousingFund',
      key: 'totalHousingFund',
      width: 130,
      render: money,
    },
    { title: t('ehr.payroll.totalTax'), dataIndex: 'totalTax', key: 'totalTax', width: 120, render: money },
    { title: t('ehr.payroll.totalNet'), dataIndex: 'totalNet', key: 'totalNet', width: 130, render: money },
    {
      title: t('common.actions'),
      key: 'action',
      width: 280,
      render: (_, record) => (
        <Space size="small" wrap>
          <Button type="link" size="small" onClick={() => handleDetail(record.id)}>
            {t('common.view')}
          </Button>
          {record.status === 'DRAFT' && hasPermission('sys:erp:hr:payroll:calculate') ? (
            <Popconfirm
              title={t('ehr.payroll.calculateConfirm')}
              onConfirm={() => act(calculatePayroll, record.id, t('ehr.payroll.calculated'))}
            >
              <Button type="link" size="small">
                {t('ehr.payroll.calculate')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'CALCULATED' && hasPermission('sys:erp:hr:payroll:approve') ? (
            <Popconfirm
              title={t('ehr.payroll.approveConfirm')}
              onConfirm={() => act(approvePayroll, record.id, t('ehr.payroll.approved'))}
            >
              <Button type="link" size="small">
                {t('ehr.payroll.approve')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'APPROVED' && hasPermission('sys:erp:hr:payroll:pay') ? (
            <Popconfirm
              title={t('ehr.payroll.payConfirm')}
              onConfirm={() => act(payPayroll, record.id, t('ehr.payroll.paid'))}
            >
              <Button type="link" size="small">
                {t('ehr.payroll.pay')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'PAID' && hasPermission('sys:erp:hr:payroll:approve') ? (
            <Popconfirm
              title={t('ehr.payroll.closeConfirm')}
              onConfirm={() => act(closePayroll, record.id, t('ehr.payroll.closed'))}
            >
              <Button type="link" size="small">
                {t('ehr.payroll.close')}
              </Button>
            </Popconfirm>
          ) : null}
          {['DRAFT', 'CALCULATED'].includes(record.status) &&
          hasPermission('sys:erp:hr:payroll:create') ? (
            <Popconfirm
              title={t('ehr.payroll.cancelConfirm')}
              onConfirm={() => act(cancelPayroll, record.id, t('ehr.payroll.cancelled'))}
            >
              <Button type="link" size="small" danger>
                {t('ehr.payroll.cancel')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  const payslipColumns: TableProps<PayslipView>['columns'] = [
    { title: t('common.employeeNo'), dataIndex: 'employeeNo', key: 'employeeNo', width: 120 },
    { title: t('ehr.employee.name'), dataIndex: 'employeeName', key: 'employeeName', width: 100 },
    { title: t('ehr.org.orgColumn'), dataIndex: 'orgCode', key: 'orgCode', width: 110 },
    {
      title: t('ehr.employee.baseSalary'),
      dataIndex: 'baseSalary',
      key: 'baseSalary',
      width: 110,
      render: money,
    },
    {
      title: t('ehr.employee.allowance'),
      dataIndex: 'allowance',
      key: 'allowance',
      width: 100,
      render: money,
    },
    {
      title: t('ehr.payslip.overtimePay'),
      dataIndex: 'overtimePay',
      key: 'overtimePay',
      width: 100,
      render: money,
    },
    {
      title: t('ehr.payslip.leaveDeduction'),
      dataIndex: 'leaveDeduction',
      key: 'leaveDeduction',
      width: 100,
      render: money,
    },
    {
      title: t('ehr.payslip.absenceDeduction'),
      dataIndex: 'absenceDeduction',
      key: 'absenceDeduction',
      width: 100,
      render: money,
    },
    { title: t('ehr.payslip.gross'), dataIndex: 'grossPay', key: 'grossPay', width: 110, render: money },
    {
      title: t('ehr.payslip.social'),
      dataIndex: 'socialInsurance',
      key: 'socialInsurance',
      width: 100,
      render: money,
    },
    {
      title: t('ehr.payslip.fund'),
      dataIndex: 'housingFund',
      key: 'housingFund',
      width: 100,
      render: money,
    },
    { title: t('ehr.payslip.tax'), dataIndex: 'tax', key: 'tax', width: 100, render: money },
    { title: t('ehr.payslip.net'), dataIndex: 'netPay', key: 'netPay', width: 110, render: money },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('ehr.payroll.searchPlaceholder')}
          style={{ width: 220 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Button onClick={() => setStatus(undefined)} type={status ? 'default' : 'primary'}>
          {t('common.all')}
        </Button>
        {['DRAFT', 'CALCULATED', 'APPROVED', 'PAID', 'CLOSED', 'CANCELLED'].map((value) => (
          <Button
            key={value}
            onClick={() => setStatus(value)}
            type={status === value ? 'primary' : 'default'}
          >
            {hrStatusLabel(value, t)}
          </Button>
        ))}
        {hasPermission('sys:erp:hr:payroll:create') ? (
          <Button type="primary" onClick={() => setCreateOpen(true)}>
            {t('ehr.payroll.create')}
          </Button>
        ) : null}
        {hasPermission('sys:erp:hr:payslip:list') ? (
          <Button onClick={() => void openMy()}>{t('ehr.payroll.mySlips')}</Button>
        ) : null}
      </Space>
      <Table<PayrollRunView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
        scroll={{ x: 1500 }}
      />
      <PayrollModal
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onSaved={() => {
          setCreateOpen(false);
          setVersion((value) => value + 1);
        }}
      />
      <Modal
        open={detail !== null}
        title={detail ? t('ehr.payroll.detailTitle', { no: detail.runNo }) : t('ehr.payroll.detail')}
        footer={null}
        width={1200}
        onCancel={() => setDetail(null)}
        destroyOnHidden
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Space size="large" wrap>
              <span>{t('ehr.label.periodWithValue', { value: detail.period })}</span>
              <span>{t('ehr.label.statusWithValue', { value: hrStatusLabel(detail.status, t) })}</span>
              <span>{t('ehr.label.countWithValue', { value: quantity(detail.employeeCount) })}</span>
              <span>{t('ehr.label.grossWithValue', { value: money(detail.totalGross) })}</span>
              <span>{t('ehr.label.netWithValue', { value: money(detail.totalNet) })}</span>
            </Space>
            <Table<PayslipView>
              rowKey="id"
              size="small"
              columns={payslipColumns}
              dataSource={detail.payslips ?? []}
              pagination={false}
              scroll={{ x: 1400 }}
            />
          </Space>
        ) : null}
      </Modal>
      <Modal
        open={myOpen}
        title={t('ehr.payroll.mySlips')}
        footer={null}
        width={1100}
        onCancel={() => setMyOpen(false)}
        destroyOnHidden
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          {myData.map((run) => (
            <Space key={run.id} direction="vertical" size="small" style={{ width: '100%' }}>
              <span>
                {t('ehr.payroll.mySummary', {
                  period: run.period,
                  status: hrStatusLabel(run.status, t),
                  net: money(run.totalNet),
                })}
              </span>
              <Table<PayslipView>
                rowKey="id"
                size="small"
                columns={payslipColumns}
                dataSource={run.payslips ?? []}
                pagination={false}
                scroll={{ x: 1400 }}
              />
            </Space>
          ))}
        </Space>
      </Modal>
    </Space>
  );
}
