// ERP 人力资源页：组织单元、员工档案、入转调离异动
import { useCallback, useEffect, useState } from 'react';
import {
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
  message,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import {
  CHANGE_TYPE_LABEL,
  CONTRACT_TYPE_LABEL,
  changeTypeLabel,
  contractStatusColor,
  contractStatusLabel,
  contractTypeLabel,
  createContract,
  createEmployee,
  createEmploymentChange,
  createHrOrg,
  effectiveEmploymentChange,
  hrStatusColor,
  hrStatusLabel,
  listExpiringContracts,
  listHrOrgs,
  pageContracts,
  pageEmployees,
  pageEmploymentChanges,
  renewContract,
  terminateContract,
  updateEmployee,
  updateHrOrg,
  type ContractView,
  type EmployeeView,
  type EmploymentChangeView,
  type OrgUnitView,
} from '../api/hr';
import { useI18n } from '../i18n';
import { hasPermission } from '../utils/permission';
import { money } from '../utils/scm';

/** 组织表单值 */
interface OrgFormValues {
  code: string;
  name: string;
  parentCode?: string;
  manager?: string;
  remark?: string;
}

/** 员工建档表单值 */
interface EmployeeFormValues {
  employeeNo: string;
  name: string;
  gender?: string;
  phone?: string;
  email?: string;
  orgCode: string;
  position?: string;
  hireDate: Dayjs;
  baseSalary?: number;
  allowance?: number;
  socialBase?: number;
  userId?: number;
  remark?: string;
}

/** 员工编辑表单值 */
interface EmployeeEditFormValues {
  name: string;
  gender?: string;
  phone?: string;
  email?: string;
  position?: string;
  baseSalary?: number;
  allowance?: number;
  socialBase?: number;
  userId?: number;
  remark?: string;
}

/** 异动表单值 */
interface ChangeFormValues {
  employeeNo: string;
  changeType: string;
  effectiveDate: Dayjs;
  toOrgCode?: string;
  toPosition?: string;
  toSalary?: number;
  remark?: string;
}

/** 合同表单值 */
interface ContractFormValues {
  contractNo: string;
  employeeNo: string;
  contractType: string;
  startDate: Dayjs;
  endDate?: Dayjs;
  signDate: Dayjs;
  remark?: string;
}

/** 续签表单值 */
interface RenewFormValues {
  endDate: Dayjs;
}

/** 终止表单值 */
interface TerminateFormValues {
  terminatedDate: Dayjs;
  terminationReason: string;
}

/** 组织表单弹窗 */
function OrgModal({
  open,
  initial,
  orgs,
  onCancel,
  onSaved,
}: {
  open: boolean;
  initial: OrgUnitView | null;
  orgs: OrgUnitView[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<OrgFormValues>();

  useEffect(() => {
    if (!open) return;
    if (initial) {
      form.setFieldsValue({
        code: initial.code,
        name: initial.name,
        parentCode: initial.parentCode,
        manager: initial.manager,
        remark: initial.remark,
      });
    } else {
      form.resetFields();
    }
  }, [open, initial, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    if (initial) {
      await updateHrOrg(initial.code, values);
      message.success(t('ehr.org.updated'));
    } else {
      await createHrOrg(values);
      message.success(t('ehr.org.created'));
    }
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={initial ? t('ehr.org.edit') : t('ehr.org.create')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="code"
          label={t('ehr.org.code')}
          rules={[{ required: true, message: t('ehr.org.codeRequired') }]}
        >
          <Input disabled={initial !== null} maxLength={32} />
        </Form.Item>
        <Form.Item
          name="name"
          label={t('ehr.org.name')}
          rules={[{ required: true, message: t('ehr.org.nameRequired') }]}
        >
          <Input maxLength={64} />
        </Form.Item>
        <Form.Item name="parentCode" label={t('ehr.org.parent')}>
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            options={orgs
              .filter((org) => org.code !== initial?.code)
              .map((org) => ({ value: org.code, label: `${org.code} ${org.name}` }))}
          />
        </Form.Item>
        <Form.Item name="manager" label={t('common.owner')}>
          <Input maxLength={32} />
        </Form.Item>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 员工建档弹窗 */
function EmployeeModal({
  open,
  orgs,
  onCancel,
  onSaved,
}: {
  open: boolean;
  orgs: OrgUnitView[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<EmployeeFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ hireDate: dayjs(), baseSalary: 0, allowance: 0, socialBase: 0 });
  }, [open, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createEmployee({
      employeeNo: values.employeeNo,
      name: values.name,
      gender: values.gender,
      phone: values.phone,
      email: values.email,
      orgCode: values.orgCode,
      position: values.position,
      hireDate: values.hireDate.format('YYYY-MM-DD'),
      baseSalary: Number(values.baseSalary ?? 0),
      allowance: Number(values.allowance ?? 0),
      socialBase: Number(values.socialBase ?? 0),
      userId: values.userId,
      remark: values.remark,
    });
    message.success(t('ehr.employee.created'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('ehr.employee.createTitle')}
      width={720}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="employeeNo"
            label={t('common.employeeNo')}
            rules={[{ required: true, message: t('ehr.employee.noRequired') }]}
          >
            <Input maxLength={32} style={{ width: 200 }} />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('ehr.employee.name')}
            rules={[{ required: true, message: t('ehr.employee.nameRequired') }]}
          >
            <Input maxLength={32} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item name="gender" label={t('ehr.employee.gender')}>
            <Select
              allowClear
              style={{ width: 100 }}
              options={[
                { value: 'MALE', label: t('ehr.gender.MALE') },
                { value: 'FEMALE', label: t('ehr.gender.FEMALE') },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="orgCode"
            label={t('ehr.employee.org')}
            rules={[{ required: true, message: t('ehr.employee.orgRequired') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              style={{ width: 220 }}
              options={orgs
                .filter((org) => org.status === 'ENABLED')
                .map((org) => ({ value: org.code, label: `${org.code} ${org.name}` }))}
            />
          </Form.Item>
          <Form.Item name="position" label={t('common.position')}>
            <Input maxLength={32} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item
            name="hireDate"
            label={t('ehr.employee.hireDate')}
            rules={[{ required: true, message: t('ehr.employee.hireDateRequired') }]}
          >
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item name="baseSalary" label={t('ehr.employee.monthlyBase')}>
            <InputNumber min={0} precision={2} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="allowance" label={t('ehr.employee.fixedAllowance')}>
            <InputNumber min={0} precision={2} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="socialBase" label={t('ehr.employee.socialBase')}>
            <InputNumber min={0} precision={2} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="userId" label={t('ehr.employee.platformUserId')}>
            <InputNumber min={1} precision={0} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="phone" label={t('common.phone')}>
            <Input maxLength={32} style={{ width: 180 }} />
          </Form.Item>
          <Form.Item name="email" label={t('common.email')}>
            <Input maxLength={64} style={{ width: 220 }} />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 员工编辑弹窗 */
function EmployeeEditModal({
  open,
  initial,
  onCancel,
  onSaved,
}: {
  open: boolean;
  initial: EmployeeView | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<EmployeeEditFormValues>();

  useEffect(() => {
    if (!open || !initial) return;
    form.setFieldsValue({
      name: initial.name,
      gender: initial.gender,
      phone: initial.phone,
      email: initial.email,
      position: initial.position,
      baseSalary: initial.baseSalary,
      allowance: initial.allowance,
      socialBase: initial.socialBase,
      userId: initial.userId,
      remark: initial.remark,
    });
  }, [open, initial, form]);

  const handleOk = async () => {
    if (!initial) return;
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await updateEmployee(initial.employeeNo, {
      ...values,
      baseSalary: Number(values.baseSalary ?? 0),
      allowance: Number(values.allowance ?? 0),
      socialBase: Number(values.socialBase ?? 0),
    });
    message.success(t('ehr.employee.updated'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={initial ? t('ehr.employee.editTitle', { name: initial.name }) : t('ehr.employee.edit')}
      width={640}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="name"
            label={t('ehr.employee.name')}
            rules={[{ required: true, message: t('ehr.employee.nameRequired') }]}
          >
            <Input maxLength={32} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item name="gender" label={t('ehr.employee.gender')}>
            <Select
              allowClear
              style={{ width: 100 }}
              options={[
                { value: 'MALE', label: t('ehr.gender.MALE') },
                { value: 'FEMALE', label: t('ehr.gender.FEMALE') },
              ]}
            />
          </Form.Item>
          <Form.Item name="position" label={t('common.position')}>
            <Input maxLength={32} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item name="baseSalary" label={t('ehr.employee.monthlyBase')}>
            <InputNumber min={0} precision={2} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="allowance" label={t('ehr.employee.fixedAllowance')}>
            <InputNumber min={0} precision={2} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="socialBase" label={t('ehr.employee.socialBase')}>
            <InputNumber min={0} precision={2} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="userId" label={t('ehr.employee.platformUserId')}>
            <InputNumber min={1} precision={0} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="phone" label={t('common.phone')}>
            <Input maxLength={32} style={{ width: 180 }} />
          </Form.Item>
          <Form.Item name="email" label={t('common.email')}>
            <Input maxLength={64} style={{ width: 220 }} />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 异动弹窗 */
function ChangeModal({
  open,
  orgs,
  employees,
  onCancel,
  onSaved,
}: {
  open: boolean;
  orgs: OrgUnitView[];
  employees: EmployeeView[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<ChangeFormValues>();
  const changeType = Form.useWatch('changeType', form);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ changeType: 'TRANSFER', effectiveDate: dayjs() });
  }, [open, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createEmploymentChange({
      employeeNo: values.employeeNo,
      changeType: values.changeType,
      effectiveDate: values.effectiveDate.format('YYYY-MM-DD'),
      toOrgCode: values.toOrgCode,
      toPosition: values.toPosition,
      toSalary: values.toSalary === undefined ? undefined : Number(values.toSalary),
      remark: values.remark,
    });
    message.success(t('ehr.change.createdDraft'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('ehr.change.createTitle')}
      width={640}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="employeeNo"
            label={t('common.employee')}
            rules={[{ required: true, message: t('ehr.pleaseSelectEmployee') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              style={{ width: 240 }}
              options={employees.map((employee) => ({
                value: employee.employeeNo,
                label: `${employee.employeeNo} ${employee.name}`,
              }))}
            />
          </Form.Item>
          <Form.Item name="changeType" label={t('ehr.change.type')} rules={[{ required: true }]}>
            <Select
              style={{ width: 140 }}
              options={Object.entries(CHANGE_TYPE_LABEL).map(([value, labelKey]) => ({
                value,
                label: t(labelKey),
              }))}
            />
          </Form.Item>
          <Form.Item
            name="effectiveDate"
            label={t('ehr.change.effectiveDate')}
            rules={[{ required: true, message: t('ehr.change.effectiveDateRequired') }]}
          >
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
        </Space>
        {changeType !== 'RESIGN' ? (
          <Space size="middle" wrap>
            <Form.Item name="toOrgCode" label={t('ehr.change.toOrg')}>
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: 240 }}
                options={orgs
                  .filter((org) => org.status === 'ENABLED')
                  .map((org) => ({ value: org.code, label: `${org.code} ${org.name}` }))}
              />
            </Form.Item>
            <Form.Item name="toPosition" label={t('ehr.change.toPosition')}>
              <Input maxLength={32} style={{ width: 180 }} />
            </Form.Item>
            <Form.Item name="toSalary" label={t('ehr.change.toSalary')}>
              <InputNumber min={0} precision={2} style={{ width: 140 }} />
            </Form.Item>
          </Space>
        ) : null}
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 劳动合同弹窗 */
function ContractModal({
  open,
  employees,
  onCancel,
  onSaved,
}: {
  open: boolean;
  employees: EmployeeView[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<ContractFormValues>();
  const contractType = Form.useWatch('contractType', form);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ contractType: 'FIXED', startDate: dayjs(), signDate: dayjs() });
  }, [open, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createContract({
      contractNo: values.contractNo,
      employeeNo: values.employeeNo,
      contractType: values.contractType,
      startDate: values.startDate.format('YYYY-MM-DD'),
      endDate: values.endDate ? values.endDate.format('YYYY-MM-DD') : undefined,
      signDate: values.signDate.format('YYYY-MM-DD'),
      remark: values.remark,
    });
    message.success(t('ehr.contract.created'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('ehr.contract.createTitle')}
      width={640}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="contractNo"
            label={t('ehr.contract.no')}
            rules={[{ required: true, message: t('ehr.contract.noRequired') }]}
          >
            <Input maxLength={64} style={{ width: 220 }} />
          </Form.Item>
          <Form.Item
            name="employeeNo"
            label={t('common.employee')}
            rules={[{ required: true, message: t('ehr.pleaseSelectEmployee') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              style={{ width: 220 }}
              options={employees.map((employee) => ({
                value: employee.employeeNo,
                label: `${employee.employeeNo} ${employee.name}`,
              }))}
            />
          </Form.Item>
          <Form.Item name="contractType" label={t('ehr.contract.type')} rules={[{ required: true }]}>
            <Select
              style={{ width: 160 }}
              options={Object.entries(CONTRACT_TYPE_LABEL).map(([value, labelKey]) => ({
                value,
                label: t(labelKey),
              }))}
            />
          </Form.Item>
        </Space>
        <Space size="middle" wrap>
          <Form.Item
            name="startDate"
            label={t('ehr.contract.startDate')}
            rules={[{ required: true, message: t('ehr.contract.startDateRequired') }]}
          >
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
          {contractType === 'OPEN_ENDED' ? null : (
            <Form.Item
              name="endDate"
              label={t('ehr.contract.endDate')}
              rules={[{ required: true, message: t('ehr.contract.endDateRequired') }]}
            >
              <DatePicker format="YYYY-MM-DD" />
            </Form.Item>
          )}
          <Form.Item
            name="signDate"
            label={t('ehr.contract.signDate')}
            rules={[{ required: true, message: t('ehr.contract.signDateRequired') }]}
          >
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 合同续签弹窗 */
function RenewModal({
  open,
  contract,
  onCancel,
  onSaved,
}: {
  open: boolean;
  contract: ContractView | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<RenewFormValues>();

  useEffect(() => {
    if (!open || !contract) return;
    form.setFieldsValue({
      endDate: contract.endDate ? dayjs(contract.endDate) : dayjs().add(1, 'year'),
    });
  }, [open, contract, form]);

  const handleOk = async () => {
    if (!contract) return;
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await renewContract(contract.id, values.endDate.format('YYYY-MM-DD'));
    message.success(t('ehr.contract.renewed'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('ehr.contract.renewTitle')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="endDate"
          label={t('ehr.contract.newEndDate')}
          rules={[{ required: true, message: t('ehr.contract.newEndDateRequired') }]}
        >
          <DatePicker format="YYYY-MM-DD" />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 合同终止弹窗 */
function TerminateModal({
  open,
  contract,
  onCancel,
  onSaved,
}: {
  open: boolean;
  contract: ContractView | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<TerminateFormValues>();

  useEffect(() => {
    if (!open || !contract) return;
    form.resetFields();
    form.setFieldsValue({ terminatedDate: dayjs() });
  }, [open, contract, form]);

  const handleOk = async () => {
    if (!contract) return;
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await terminateContract(
      contract.id,
      values.terminatedDate.format('YYYY-MM-DD'),
      values.terminationReason,
    );
    message.success(t('ehr.contract.terminated'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('ehr.contract.terminateTitle')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="terminatedDate"
          label={t('ehr.contract.terminatedDate')}
          rules={[{ required: true, message: t('ehr.contract.terminatedDateRequired') }]}
        >
          <DatePicker format="YYYY-MM-DD" />
        </Form.Item>
        <Form.Item
          name="terminationReason"
          label={t('ehr.contract.terminationReason')}
          rules={[{ required: true, message: t('ehr.contract.terminationReasonRequired') }]}
        >
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 人力资源页 */
export default function EmployeePage() {
  const { t } = useI18n();
  const [orgs, setOrgs] = useState<OrgUnitView[]>([]);
  const [employees, setEmployees] = useState<EmployeeView[]>([]);
  const [changes, setChanges] = useState<EmploymentChangeView[]>([]);
  const [contracts, setContracts] = useState<ContractView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [version, setVersion] = useState(0);
  const [orgModalOpen, setOrgModalOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState<OrgUnitView | null>(null);
  const [employeeModalOpen, setEmployeeModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<EmployeeView | null>(null);
  const [changeModalOpen, setChangeModalOpen] = useState(false);
  const [contractModalOpen, setContractModalOpen] = useState(false);
  const [renewingContract, setRenewingContract] = useState<ContractView | null>(null);
  const [terminatingContract, setTerminatingContract] = useState<ContractView | null>(null);
  const [expiringOpen, setExpiringOpen] = useState(false);
  const [expiringContracts, setExpiringContracts] = useState<ContractView[]>([]);
  const [expiringLoading, setExpiringLoading] = useState(false);

  const loadOrgs = useCallback(async () => {
    setOrgs(await listHrOrgs({ size: 200 }));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [employeePage, changePage, contractPage] = await Promise.all([
        pageEmployees({ size: 50, keyword }),
        pageEmploymentChanges({ size: 50, keyword }),
        pageContracts({ size: 50, keyword }),
      ]);
      setEmployees(employeePage.records);
      setChanges(changePage.records);
      setContracts(contractPage.records);
    } finally {
      setLoading(false);
    }
  }, [keyword]);

  useEffect(() => {
    void loadOrgs();
    void load();
  }, [loadOrgs, load, version]);

  const handleEffective = async (id: number) => {
    await effectiveEmploymentChange(id);
    message.success(t('ehr.change.effectiveSuccess'));
    setVersion((value) => value + 1);
  };

  const handleExpiring = async () => {
    setExpiringLoading(true);
    try {
      setExpiringContracts(await listExpiringContracts(30));
      setExpiringOpen(true);
    } finally {
      setExpiringLoading(false);
    }
  };

  const orgColumns: TableProps<OrgUnitView>['columns'] = [
    { title: t('ehr.org.code'), dataIndex: 'code', key: 'code', width: 140 },
    { title: t('ehr.org.name'), dataIndex: 'name', key: 'name' },
    { title: t('ehr.org.parent'), dataIndex: 'parentCode', key: 'parentCode', width: 140 },
    { title: t('common.owner'), dataIndex: 'manager', key: 'manager', width: 120 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value) => (
        <Tag color={hrStatusColor(String(value))}>{hrStatusLabel(String(value), t)}</Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, record) =>
        hasPermission('sys:erp:hr:org:update') ? (
          <Button
            type="link"
            size="small"
            onClick={() => {
              setEditingOrg(record);
              setOrgModalOpen(true);
            }}
          >
            {t('common.edit')}
          </Button>
        ) : null,
    },
  ];

  const employeeColumns: TableProps<EmployeeView>['columns'] = [
    { title: t('common.employeeNo'), dataIndex: 'employeeNo', key: 'employeeNo', width: 130 },
    { title: t('ehr.employee.name'), dataIndex: 'name', key: 'name', width: 110 },
    { title: t('ehr.org.orgColumn'), dataIndex: 'orgCode', key: 'orgCode', width: 130 },
    { title: t('common.position'), dataIndex: 'position', key: 'position', width: 120 },
    { title: t('ehr.employee.hireDate'), dataIndex: 'hireDate', key: 'hireDate', width: 120 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value) => (
        <Tag color={hrStatusColor(String(value))}>{hrStatusLabel(String(value), t)}</Tag>
      ),
    },
    {
      title: t('ehr.employee.baseSalary'),
      dataIndex: 'baseSalary',
      key: 'baseSalary',
      width: 120,
      render: money,
    },
    {
      title: t('ehr.employee.allowance'),
      dataIndex: 'allowance',
      key: 'allowance',
      width: 110,
      render: money,
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, record) =>
        hasPermission('sys:erp:hr:employee:update') ? (
          <Button
            type="link"
            size="small"
            onClick={() => {
              setEditingEmployee(record);
              setEmployeeModalOpen(true);
            }}
          >
            {t('common.edit')}
          </Button>
        ) : null,
    },
  ];

  const changeColumns: TableProps<EmploymentChangeView>['columns'] = [
    { title: t('ehr.change.no'), dataIndex: 'changeNo', key: 'changeNo', width: 170 },
    { title: t('common.employeeNo'), dataIndex: 'employeeNo', key: 'employeeNo', width: 130 },
    {
      title: t('common.type'),
      dataIndex: 'changeType',
      key: 'changeType',
      width: 100,
      render: (value) => changeTypeLabel(String(value), t),
    },
    {
      title: t('ehr.change.effectiveDate'),
      dataIndex: 'effectiveDate',
      key: 'effectiveDate',
      width: 120,
    },
    { title: t('ehr.change.fromOrg'), dataIndex: 'fromOrgCode', key: 'fromOrgCode', width: 120 },
    { title: t('ehr.change.toOrg'), dataIndex: 'toOrgCode', key: 'toOrgCode', width: 120 },
    {
      title: t('ehr.change.fromSalary'),
      dataIndex: 'fromSalary',
      key: 'fromSalary',
      width: 110,
      render: money,
    },
    {
      title: t('ehr.change.toSalary'),
      dataIndex: 'toSalary',
      key: 'toSalary',
      width: 110,
      render: money,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value) => (
        <Tag color={hrStatusColor(String(value))}>{hrStatusLabel(String(value), t)}</Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 110,
      render: (_, record) =>
        record.status === 'DRAFT' && hasPermission('sys:erp:hr:employee:change') ? (
          <Popconfirm
            title={t('ehr.change.confirmEffective')}
            onConfirm={() => handleEffective(record.id)}
          >
            <Button type="link" size="small">
              {t('ehr.change.effective')}
            </Button>
          </Popconfirm>
        ) : null,
    },
  ];

  const contractColumns: TableProps<ContractView>['columns'] = [
    { title: t('ehr.contract.no'), dataIndex: 'contractNo', key: 'contractNo', width: 160 },
    { title: t('common.employeeNo'), dataIndex: 'employeeNo', key: 'employeeNo', width: 120 },
    { title: t('ehr.contract.employeeName'), dataIndex: 'employeeName', key: 'employeeName', width: 110 },
    {
      title: t('ehr.contract.type'),
      dataIndex: 'contractType',
      key: 'contractType',
      width: 120,
      render: (value) => contractTypeLabel(String(value), t),
    },
    { title: t('ehr.contract.startDate'), dataIndex: 'startDate', key: 'startDate', width: 120 },
    {
      title: t('ehr.contract.endDate'),
      dataIndex: 'endDate',
      key: 'endDate',
      width: 120,
      render: (value) => value ?? '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) => (
        <Tag color={contractStatusColor(String(value))}>
          {contractStatusLabel(String(value), t)}
        </Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 160,
      render: (_, record) =>
        record.status === 'ACTIVE' && hasPermission('sys:erp:hr:contract:edit') ? (
          <Space size="small">
            <Button type="link" size="small" onClick={() => setRenewingContract(record)}>
              {t('ehr.contract.renew')}
            </Button>
            <Button type="link" size="small" onClick={() => setTerminatingContract(record)}>
              {t('ehr.contract.terminate')}
            </Button>
          </Space>
        ) : null,
    },
  ];

  const expiringColumns: TableProps<ContractView>['columns'] = [
    { title: t('ehr.contract.no'), dataIndex: 'contractNo', key: 'contractNo' },
    { title: t('common.employeeNo'), dataIndex: 'employeeNo', key: 'employeeNo' },
    { title: t('ehr.contract.employeeName'), dataIndex: 'employeeName', key: 'employeeName' },
    { title: t('ehr.contract.endDate'), dataIndex: 'endDate', key: 'endDate' },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      render: (value) => (
        <Tag color={contractStatusColor(String(value))}>
          {contractStatusLabel(String(value), t)}
        </Tag>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Input.Search
        allowClear
        placeholder={t('ehr.employee.searchPlaceholder')}
        style={{ width: 280 }}
        onSearch={(value) => setKeyword(value)}
      />
      <Tabs
        items={[
          {
            key: 'org',
            label: t('ehr.org.tab'),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                {hasPermission('sys:erp:hr:org:add') ? (
                  <Button
                    type="primary"
                    onClick={() => {
                      setEditingOrg(null);
                      setOrgModalOpen(true);
                    }}
                  >
                    {t('ehr.org.create')}
                  </Button>
                ) : null}
                <Table<OrgUnitView>
                  rowKey="id"
                  size="small"
                  loading={loading}
                  columns={orgColumns}
                  dataSource={orgs}
                  pagination={false}
                />
              </Space>
            ),
          },
          {
            key: 'employee',
            label: t('ehr.employee.tab'),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                {hasPermission('sys:erp:hr:employee:add') ? (
                  <Button type="primary" onClick={() => setEmployeeModalOpen(true)}>
                    {t('ehr.employee.create')}
                  </Button>
                ) : null}
                <Table<EmployeeView>
                  rowKey="id"
                  size="small"
                  loading={loading}
                  columns={employeeColumns}
                  dataSource={employees}
                  pagination={false}
                />
              </Space>
            ),
          },
          {
            key: 'change',
            label: t('ehr.change.tab'),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                {hasPermission('sys:erp:hr:employee:change') ? (
                  <Button type="primary" onClick={() => setChangeModalOpen(true)}>
                    {t('ehr.change.create')}
                  </Button>
                ) : null}
                <Table<EmploymentChangeView>
                  rowKey="id"
                  size="small"
                  loading={loading}
                  columns={changeColumns}
                  dataSource={changes}
                  pagination={false}
                />
              </Space>
            ),
          },
          {
            key: 'contract',
            label: t('ehr.contract.tab'),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <Space>
                  {hasPermission('sys:erp:hr:contract:edit') ? (
                    <Button type="primary" onClick={() => setContractModalOpen(true)}>
                      {t('ehr.contract.create')}
                    </Button>
                  ) : null}
                  <Button onClick={handleExpiring}>{t('ehr.contract.expiring')}</Button>
                </Space>
                <Table<ContractView>
                  rowKey="id"
                  size="small"
                  loading={loading}
                  columns={contractColumns}
                  dataSource={contracts}
                  pagination={false}
                />
              </Space>
            ),
          },
        ]}
      />
      <OrgModal
        open={orgModalOpen}
        initial={editingOrg}
        orgs={orgs}
        onCancel={() => setOrgModalOpen(false)}
        onSaved={() => {
          setOrgModalOpen(false);
          setVersion((value) => value + 1);
        }}
      />
      <EmployeeModal
        open={employeeModalOpen}
        orgs={orgs}
        onCancel={() => setEmployeeModalOpen(false)}
        onSaved={() => {
          setEmployeeModalOpen(false);
          setVersion((value) => value + 1);
        }}
      />
      <EmployeeEditModal
        open={editingEmployee !== null}
        initial={editingEmployee}
        onCancel={() => setEditingEmployee(null)}
        onSaved={() => {
          setEditingEmployee(null);
          setVersion((value) => value + 1);
        }}
      />
      <ChangeModal
        open={changeModalOpen}
        orgs={orgs}
        employees={employees}
        onCancel={() => setChangeModalOpen(false)}
        onSaved={() => {
          setChangeModalOpen(false);
          setVersion((value) => value + 1);
        }}
      />
      <ContractModal
        open={contractModalOpen}
        employees={employees}
        onCancel={() => setContractModalOpen(false)}
        onSaved={() => {
          setContractModalOpen(false);
          setVersion((value) => value + 1);
        }}
      />
      <RenewModal
        open={renewingContract !== null}
        contract={renewingContract}
        onCancel={() => setRenewingContract(null)}
        onSaved={() => {
          setRenewingContract(null);
          setVersion((value) => value + 1);
        }}
      />
      <TerminateModal
        open={terminatingContract !== null}
        contract={terminatingContract}
        onCancel={() => setTerminatingContract(null)}
        onSaved={() => {
          setTerminatingContract(null);
          setVersion((value) => value + 1);
        }}
      />
      <Modal
        open={expiringOpen}
        title={t('ehr.contract.expiringTitle')}
        footer={null}
        width={760}
        onCancel={() => setExpiringOpen(false)}
      >
        <Table<ContractView>
          rowKey="id"
          size="small"
          loading={expiringLoading}
          columns={expiringColumns}
          dataSource={expiringContracts}
          pagination={false}
          locale={{ emptyText: t('ehr.contract.expiringEmpty') }}
        />
      </Modal>
    </Space>
  );
}
