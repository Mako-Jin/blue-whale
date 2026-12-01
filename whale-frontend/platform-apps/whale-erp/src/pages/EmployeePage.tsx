// ERP 人力资源页：组织单元、员工档案、入转调离异动
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  DatePicker,
  Descriptions,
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
  acceptOffer,
  addInterview,
  candidateStatusColor,
  candidateStatusLabel,
  changeHeadcountStatus,
  changeHrOrgStatus,
  changePositionStatus,
  changeTypeLabel,
  contractStatusColor,
  contractStatusLabel,
  contractTypeLabel,
  createCandidate,
  createContract,
  createEmployee,
  createEmploymentChange,
  createHeadcount,
  createHrOrg,
  createPosition,
  createOffer,
  effectiveEmploymentChange,
  getCandidate,
  hireOffer,
  hrStatusColor,
  hrStatusLabel,
  INTERVIEW_RESULT_LABEL,
  interviewResultLabel,
  listExpiringContracts,
  listHrOrgs,
  listOrgHistory,
  listProbationEmployees,
  offerStatusColor,
  offerStatusLabel,
  pageCandidates,
  pageContracts,
  pageEmployees,
  pageEmploymentChanges,
  pageHeadcounts,
  pagePositions,
  regularizeEmployee,
  rejectOffer,
  renewContract,
  sendOffer,
  terminateContract,
  updateCandidateStatus,
  updateEmployee,
  updateHeadcount,
  updateHrOrg,
  updatePosition,
  type CandidateDetailView,
  type CandidateView,
  type ContractView,
  type EmployeeView,
  type EmploymentChangeView,
  type HeadcountView,
  type OfferView,
  type OrgHistoryView,
  type OrgUnitView,
  type PositionView,
} from '../api/hr';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';
import { hasPermission } from '../utils/permission';
import { money } from '../utils/scm';

/** 组织变更类型文案 */
function orgChangeTypeLabel(type: string, translate: (key: MessageKey) => string): string {
  const map: Record<string, MessageKey> = {
    CREATE: 'ehr.org.changeType.CREATE',
    UPDATE: 'ehr.org.changeType.UPDATE',
    ENABLE: 'ehr.org.changeType.ENABLE',
    DISABLE: 'ehr.org.changeType.DISABLE',
  };
  const key = map[type];
  return key ? translate(key) : type;
}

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
  probationEndDate?: Dayjs;
  onboardingDocsUrl?: string;
  baseSalary?: number;
  allowance?: number;
  socialBase?: number;
  userId?: number;
  bankName?: string;
  bankAccount?: string;
  remark?: string;
}

/** 员工编辑表单值 */
interface EmployeeEditFormValues {
  name: string;
  gender?: string;
  phone?: string;
  email?: string;
  position?: string;
  onboardingDocsUrl?: string;
  baseSalary?: number;
  allowance?: number;
  socialBase?: number;
  userId?: number;
  bankName?: string;
  bankAccount?: string;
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
  attachmentUrl?: string;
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

/** 候选人建档表单值 */
interface CandidateFormValues {
  name: string;
  gender?: string;
  phone?: string;
  email?: string;
  applyPosition?: string;
  orgCode?: string;
  source?: string;
  expectedSalary?: number;
  remark?: string;
}

/** 面试登记表单值 */
interface InterviewFormValues {
  interviewer: string;
  interviewTime: Dayjs;
  result?: string;
  score?: number;
  comment?: string;
}

/** Offer 表单值 */
interface OfferFormValues {
  orgCode: string;
  position: string;
  monthlySalary: number;
  expectedHireDate: Dayjs;
  probationMonths?: number;
  remark?: string;
}

/** 入职表单值 */
interface HireFormValues {
  employeeNo: string;
  hireDate: Dayjs;
  baseSalary?: number;
  remark?: string;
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
      probationEndDate: values.probationEndDate?.format('YYYY-MM-DD'),
      onboardingDocsUrl: values.onboardingDocsUrl,
      baseSalary: Number(values.baseSalary ?? 0),
      allowance: Number(values.allowance ?? 0),
      socialBase: Number(values.socialBase ?? 0),
      userId: values.userId,
      bankName: values.bankName,
      bankAccount: values.bankAccount,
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
          <Form.Item name="probationEndDate" label={t('ehr.probation.endDate')}>
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item name="onboardingDocsUrl" label={t('ehr.employee.onboardingDocs')}>
            <Input maxLength={512} placeholder="https://" style={{ width: 240 }} />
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
          <Form.Item name="bankName" label={t('ehr.employee.bankName')}>
            <Input maxLength={128} style={{ width: 200 }} />
          </Form.Item>
          <Form.Item name="bankAccount" label={t('ehr.employee.bankAccount')}>
            <Input maxLength={32} style={{ width: 200 }} />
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
      onboardingDocsUrl: initial.onboardingDocsUrl,
      baseSalary: initial.baseSalary,
      allowance: initial.allowance,
      socialBase: initial.socialBase,
      userId: initial.userId,
      bankName: initial.bankName,
      bankAccount: initial.bankAccount,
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
          <Form.Item name="bankName" label={t('ehr.employee.bankName')}>
            <Input maxLength={128} style={{ width: 200 }} />
          </Form.Item>
          <Form.Item name="bankAccount" label={t('ehr.employee.bankAccount')}>
            <Input maxLength={32} style={{ width: 200 }} />
          </Form.Item>
          <Form.Item name="phone" label={t('common.phone')}>
            <Input maxLength={32} style={{ width: 180 }} />
          </Form.Item>
          <Form.Item name="email" label={t('common.email')}>
            <Input maxLength={64} style={{ width: 220 }} />
          </Form.Item>
        </Space>
        <Form.Item name="onboardingDocsUrl" label={t('ehr.employee.onboardingDocs')}>
          <Input maxLength={512} placeholder="https://" />
        </Form.Item>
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
      attachmentUrl: values.attachmentUrl,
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
          <Form.Item
            name="contractType"
            label={t('ehr.contract.type')}
            rules={[{ required: true }]}
          >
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
        <Form.Item name="attachmentUrl" label={t('ehr.contract.attachment')}>
          <Input maxLength={512} placeholder="https://" />
        </Form.Item>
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

/** 候选人建档弹窗 */
function CandidateModal({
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
  const [form] = Form.useForm<CandidateFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
  }, [open, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createCandidate(values);
    message.success(t('ehr.recruit.created'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('ehr.recruit.createTitle')}
      width={720}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="name"
            label={t('ehr.recruit.name')}
            rules={[{ required: true, message: t('ehr.recruit.nameRequired') }]}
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
          <Form.Item name="phone" label={t('common.phone')}>
            <Input maxLength={32} style={{ width: 180 }} />
          </Form.Item>
          <Form.Item name="email" label={t('common.email')}>
            <Input maxLength={64} style={{ width: 220 }} />
          </Form.Item>
          <Form.Item name="applyPosition" label={t('ehr.recruit.applyPosition')}>
            <Input maxLength={64} style={{ width: 180 }} />
          </Form.Item>
          <Form.Item name="orgCode" label={t('ehr.recruit.org')}>
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: 220 }}
              options={orgs
                .filter((org) => org.status === 'ENABLED')
                .map((org) => ({ value: org.code, label: `${org.code} ${org.name}` }))}
            />
          </Form.Item>
          <Form.Item name="source" label={t('ehr.recruit.source')}>
            <Input maxLength={32} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="expectedSalary" label={t('ehr.recruit.expectedSalary')}>
            <InputNumber min={0} precision={2} style={{ width: 140 }} />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 面试登记弹窗 */
function InterviewModal({
  open,
  candidate,
  onCancel,
  onSaved,
}: {
  open: boolean;
  candidate: CandidateView | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<InterviewFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ interviewTime: dayjs(), result: 'PENDING' });
  }, [open, form]);

  const handleOk = async () => {
    if (!candidate) return;
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await addInterview(candidate.id, {
      interviewer: values.interviewer,
      interviewTime: values.interviewTime.format('YYYY-MM-DDTHH:mm:ss'),
      result: values.result,
      score: values.score,
      comment: values.comment,
    });
    message.success(t('ehr.recruit.interviewSaved'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('ehr.recruit.interviewTitle')}
      width={560}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="interviewer"
            label={t('ehr.recruit.interviewer')}
            rules={[{ required: true, message: t('ehr.recruit.interviewerRequired') }]}
          >
            <Input maxLength={64} style={{ width: 180 }} />
          </Form.Item>
          <Form.Item
            name="interviewTime"
            label={t('ehr.recruit.interviewTime')}
            rules={[{ required: true, message: t('ehr.recruit.interviewTimeRequired') }]}
          >
            <DatePicker showTime format="YYYY-MM-DD HH:mm" />
          </Form.Item>
          <Form.Item name="result" label={t('ehr.recruit.interviewResult')}>
            <Select
              style={{ width: 120 }}
              options={Object.entries(INTERVIEW_RESULT_LABEL).map(([value, labelKey]) => ({
                value,
                label: t(labelKey),
              }))}
            />
          </Form.Item>
          <Form.Item name="score" label={t('ehr.recruit.score')}>
            <InputNumber min={0} max={100} precision={0} style={{ width: 100 }} />
          </Form.Item>
        </Space>
        <Form.Item name="comment" label={t('ehr.recruit.comment')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 创建 Offer 弹窗 */
function OfferModal({
  open,
  candidate,
  orgs,
  onCancel,
  onSaved,
}: {
  open: boolean;
  candidate: CandidateView | null;
  orgs: OrgUnitView[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<OfferFormValues>();

  useEffect(() => {
    if (!open || !candidate) return;
    form.resetFields();
    form.setFieldsValue({
      orgCode: candidate.orgCode,
      position: candidate.applyPosition,
      expectedHireDate: dayjs().add(1, 'month'),
      probationMonths: 3,
    });
  }, [open, candidate, form]);

  const handleOk = async () => {
    if (!candidate) return;
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createOffer(candidate.id, {
      orgCode: values.orgCode,
      position: values.position,
      monthlySalary: Number(values.monthlySalary),
      expectedHireDate: values.expectedHireDate.format('YYYY-MM-DD'),
      probationMonths: values.probationMonths,
      remark: values.remark,
    });
    message.success(t('ehr.recruit.offerCreated'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('ehr.recruit.offerTitle')}
      width={640}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="orgCode"
            label={t('ehr.recruit.offerOrg')}
            rules={[{ required: true, message: t('ehr.recruit.offerOrgRequired') }]}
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
          <Form.Item
            name="position"
            label={t('ehr.recruit.offerPosition')}
            rules={[{ required: true, message: t('ehr.recruit.offerPositionRequired') }]}
          >
            <Input maxLength={64} style={{ width: 180 }} />
          </Form.Item>
          <Form.Item
            name="monthlySalary"
            label={t('ehr.recruit.monthlySalary')}
            rules={[{ required: true, message: t('ehr.recruit.monthlySalaryRequired') }]}
          >
            <InputNumber min={0.01} precision={2} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item
            name="expectedHireDate"
            label={t('ehr.recruit.expectedHireDate')}
            rules={[{ required: true, message: t('ehr.recruit.expectedHireDateRequired') }]}
          >
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item name="probationMonths" label={t('ehr.recruit.probationMonths')}>
            <InputNumber min={0} precision={0} style={{ width: 100 }} />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 入职办理弹窗 */
function HireModal({
  open,
  offer,
  onCancel,
  onSaved,
}: {
  open: boolean;
  offer: OfferView | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<HireFormValues>();

  useEffect(() => {
    if (!open || !offer) return;
    form.resetFields();
    form.setFieldsValue({
      hireDate: dayjs(offer.expectedHireDate),
      baseSalary: offer.monthlySalary,
    });
  }, [open, offer, form]);

  const handleOk = async () => {
    if (!offer) return;
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await hireOffer(offer.id, {
      employeeNo: values.employeeNo,
      hireDate: values.hireDate.format('YYYY-MM-DD'),
      baseSalary: values.baseSalary === undefined ? undefined : Number(values.baseSalary),
      remark: values.remark,
    });
    message.success(t('ehr.recruit.hired'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('ehr.recruit.hireTitle')}
      width={560}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="employeeNo"
            label={t('ehr.recruit.hireEmployeeNo')}
            rules={[{ required: true, message: t('ehr.recruit.hireEmployeeNoRequired') }]}
          >
            <Input maxLength={32} style={{ width: 180 }} />
          </Form.Item>
          <Form.Item
            name="hireDate"
            label={t('ehr.recruit.hireDate')}
            rules={[{ required: true, message: t('ehr.recruit.hireDateRequired') }]}
          >
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item name="baseSalary" label={t('ehr.recruit.baseSalary')}>
            <InputNumber min={0} precision={2} style={{ width: 140 }} />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 候选人详情弹窗：面试记录与 Offer 处理 */
function CandidateDetailModal({
  open,
  candidateId,
  onClose,
  onCreateOffer,
  onHire,
  onChanged,
}: {
  open: boolean;
  candidateId: number | null;
  onClose: () => void;
  onCreateOffer: (candidate: CandidateView) => void;
  onHire: (offer: OfferView) => void;
  onChanged: () => void;
}) {
  const { t } = useI18n();
  const [detail, setDetail] = useState<CandidateDetailView | null>(null);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    if (candidateId === null) return;
    setLoading(true);
    try {
      setDetail(await getCandidate(candidateId));
    } finally {
      setLoading(false);
    }
  }, [candidateId]);

  useEffect(() => {
    if (open) {
      void reload();
    } else {
      setDetail(null);
    }
  }, [open, reload]);

  const handleSend = async (offer: OfferView) => {
    await sendOffer(offer.id);
    message.success(t('ehr.recruit.sent'));
    await reload();
    onChanged();
  };

  const handleAccept = async (offer: OfferView) => {
    await acceptOffer(offer.id);
    message.success(t('ehr.recruit.accepted'));
    await reload();
    onChanged();
  };

  const handleReject = async (offer: OfferView) => {
    await rejectOffer(offer.id);
    message.success(t('ehr.recruit.rejected'));
    await reload();
    onChanged();
  };

  const interviewColumns: TableProps<CandidateDetailView['interviews'][number]>['columns'] = [
    { title: t('ehr.recruit.roundNo'), dataIndex: 'roundNo', key: 'roundNo', width: 80 },
    {
      title: t('ehr.recruit.interviewer'),
      dataIndex: 'interviewer',
      key: 'interviewer',
      width: 120,
    },
    { title: t('ehr.recruit.interviewTime'), dataIndex: 'interviewTime', key: 'interviewTime' },
    {
      title: t('ehr.recruit.interviewResult'),
      dataIndex: 'result',
      key: 'result',
      width: 90,
      render: (value) => interviewResultLabel(String(value), t),
    },
    { title: t('ehr.recruit.score'), dataIndex: 'score', key: 'score', width: 90 },
    { title: t('ehr.recruit.comment'), dataIndex: 'comment', key: 'comment' },
  ];

  const offer = detail?.offer ?? null;
  const candidate = detail?.candidate ?? null;

  return (
    <Modal
      open={open}
      title={
        candidate ? t('ehr.recruit.detailTitle', { name: candidate.name }) : t('ehr.recruit.detail')
      }
      footer={null}
      width={820}
      onCancel={onClose}
      destroyOnHidden
    >
      {detail && candidate ? (
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Descriptions
            size="small"
            column={3}
            items={[
              { key: 'no', label: t('ehr.recruit.no'), children: candidate.candidateNo },
              {
                key: 'position',
                label: t('ehr.recruit.applyPosition'),
                children: candidate.applyPosition ?? '-',
              },
              { key: 'org', label: t('ehr.recruit.org'), children: candidate.orgCode ?? '-' },
              {
                key: 'salary',
                label: t('ehr.recruit.expectedSalary'),
                children:
                  candidate.expectedSalary === undefined ? '-' : money(candidate.expectedSalary),
              },
              { key: 'source', label: t('ehr.recruit.source'), children: candidate.source ?? '-' },
              {
                key: 'status',
                label: t('common.status'),
                children: (
                  <Tag color={candidateStatusColor(candidate.status)}>
                    {candidateStatusLabel(candidate.status, t)}
                  </Tag>
                ),
              },
            ]}
          />
          <Space>
            {candidate.status === 'INTERVIEW' && !offer ? (
              <Button size="small" onClick={() => onCreateOffer(candidate)}>
                {t('ehr.recruit.offer')}
              </Button>
            ) : null}
          </Space>
          <Table
            rowKey="id"
            size="small"
            loading={loading}
            columns={interviewColumns}
            dataSource={detail.interviews}
            pagination={false}
          />
          {offer ? (
            <Space direction="vertical" size="small" style={{ width: '100%' }}>
              <Descriptions
                size="small"
                column={3}
                items={[
                  { key: 'offerOrg', label: t('ehr.recruit.offerOrg'), children: offer.orgCode },
                  {
                    key: 'offerPosition',
                    label: t('ehr.recruit.offerPosition'),
                    children: offer.position,
                  },
                  {
                    key: 'offerSalary',
                    label: t('ehr.recruit.monthlySalary'),
                    children: money(offer.monthlySalary),
                  },
                  {
                    key: 'expected',
                    label: t('ehr.recruit.expectedHireDate'),
                    children: offer.expectedHireDate,
                  },
                  {
                    key: 'probation',
                    label: t('ehr.recruit.probationMonths'),
                    children: offer.probationMonths,
                  },
                  {
                    key: 'offerStatus',
                    label: t('common.status'),
                    children: (
                      <Tag color={offerStatusColor(offer.status)}>
                        {offerStatusLabel(offer.status, t)}
                      </Tag>
                    ),
                  },
                ]}
              />
              <Space>
                {offer.status === 'DRAFT' ? (
                  <Popconfirm
                    title={t('ehr.recruit.confirmSend')}
                    onConfirm={() => handleSend(offer)}
                  >
                    <Button size="small">{t('ehr.recruit.send')}</Button>
                  </Popconfirm>
                ) : null}
                {offer.status === 'SENT' ? (
                  <Popconfirm
                    title={t('ehr.recruit.confirmAccept')}
                    onConfirm={() => handleAccept(offer)}
                  >
                    <Button size="small">{t('ehr.recruit.accept')}</Button>
                  </Popconfirm>
                ) : null}
                {offer.status === 'DRAFT' || offer.status === 'SENT' ? (
                  <Popconfirm
                    title={t('ehr.recruit.confirmReject')}
                    onConfirm={() => handleReject(offer)}
                  >
                    <Button size="small" danger>
                      {t('ehr.recruit.reject')}
                    </Button>
                  </Popconfirm>
                ) : null}
                {offer.status === 'ACCEPTED' && hasPermission('sys:erp:hr:recruit:hire') ? (
                  <Popconfirm title={t('ehr.recruit.confirmHire')} onConfirm={() => onHire(offer)}>
                    <Button size="small" type="primary">
                      {t('ehr.recruit.hire')}
                    </Button>
                  </Popconfirm>
                ) : null}
              </Space>
            </Space>
          ) : null}
        </Space>
      ) : null}
    </Modal>
  );
}

/** 编制表单值 */
interface HeadcountFormValues {
  orgCode: string;
  position: string;
  plannedCount: number;
  remark?: string;
}

/** 编制建档/编辑弹窗 */
function HeadcountModal({
  open,
  initial,
  orgs,
  onCancel,
  onSaved,
}: {
  open: boolean;
  initial: HeadcountView | null;
  orgs: OrgUnitView[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<HeadcountFormValues>();

  useEffect(() => {
    if (!open) return;
    if (initial) {
      form.setFieldsValue({
        orgCode: initial.orgCode,
        position: initial.position,
        plannedCount: initial.plannedCount,
        remark: initial.remark,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ plannedCount: 1 });
    }
  }, [open, initial, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    if (initial) {
      await updateHeadcount(initial.id, {
        plannedCount: Number(values.plannedCount),
        remark: values.remark,
      });
      message.success(t('ehr.headcount.updated'));
    } else {
      await createHeadcount({
        orgCode: values.orgCode,
        position: values.position,
        plannedCount: Number(values.plannedCount),
        remark: values.remark,
      });
      message.success(t('ehr.headcount.created'));
    }
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={initial ? t('ehr.headcount.edit') : t('ehr.headcount.create')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="orgCode"
          label={t('ehr.headcount.org')}
          rules={[{ required: true, message: t('ehr.headcount.orgRequired') }]}
        >
          <Select
            showSearch
            optionFilterProp="label"
            disabled={initial !== null}
            options={orgs
              .filter((org) => org.status === 'ENABLED')
              .map((org) => ({ value: org.code, label: `${org.code} ${org.name}` }))}
          />
        </Form.Item>
        <Form.Item
          name="position"
          label={t('ehr.headcount.position')}
          rules={[{ required: true, message: t('ehr.headcount.positionRequired') }]}
        >
          <Input maxLength={64} disabled={initial !== null} />
        </Form.Item>
        <Form.Item
          name="plannedCount"
          label={t('ehr.headcount.planned')}
          rules={[{ required: true, message: t('ehr.headcount.plannedRequired') }]}
        >
          <InputNumber min={1} precision={0} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 岗位表单值 */
interface PositionFormValues {
  positionCode: string;
  positionName: string;
  jobLevel: string;
  jobFamily?: string;
  orgCode?: string;
  remark?: string;
}

/** 岗位建档/编辑弹窗 */
function PositionModal({
  open,
  initial,
  orgs,
  onCancel,
  onSaved,
}: {
  open: boolean;
  initial: PositionView | null;
  orgs: OrgUnitView[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<PositionFormValues>();

  useEffect(() => {
    if (!open) return;
    if (initial) {
      form.setFieldsValue({
        positionCode: initial.positionCode,
        positionName: initial.positionName,
        jobLevel: initial.jobLevel,
        jobFamily: initial.jobFamily,
        orgCode: initial.orgCode,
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
      await updatePosition(initial.id, {
        positionName: values.positionName,
        jobLevel: values.jobLevel,
        jobFamily: values.jobFamily,
        orgCode: values.orgCode,
        remark: values.remark,
      });
      message.success(t('ehr.position.updated'));
    } else {
      await createPosition({
        positionCode: values.positionCode,
        positionName: values.positionName,
        jobLevel: values.jobLevel,
        jobFamily: values.jobFamily,
        orgCode: values.orgCode,
        remark: values.remark,
      });
      message.success(t('ehr.position.created'));
    }
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={initial ? t('ehr.position.edit') : t('ehr.position.create')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="positionCode"
          label={t('ehr.position.code')}
          extra={initial ? undefined : t('ehr.position.codeHint')}
          rules={[{ required: true, message: t('ehr.position.codeRequired') }]}
        >
          <Input maxLength={32} disabled={initial !== null} />
        </Form.Item>
        <Form.Item
          name="positionName"
          label={t('ehr.position.name')}
          rules={[{ required: true, message: t('ehr.position.nameRequired') }]}
        >
          <Input maxLength={64} />
        </Form.Item>
        <Form.Item
          name="jobLevel"
          label={t('ehr.position.level')}
          rules={[{ required: true, message: t('ehr.position.levelRequired') }]}
        >
          <Input maxLength={32} />
        </Form.Item>
        <Form.Item name="jobFamily" label={t('ehr.position.family')}>
          <Input maxLength={32} />
        </Form.Item>
        <Form.Item name="orgCode" label={t('ehr.position.org')}>
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            options={orgs
              .filter((org) => org.status === 'ENABLED')
              .map((org) => ({ value: org.code, label: `${org.code} ${org.name}` }))}
          />
        </Form.Item>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 试用期跟踪页签 */
function ProbationTab() {
  const { t } = useI18n();
  const [data, setData] = useState<EmployeeView[]>([]);
  const [loading, setLoading] = useState(false);
  const [days, setDays] = useState(30);
  const [version, setVersion] = useState(0);
  const [target, setTarget] = useState<EmployeeView | null>(null);
  const [regularDay, setRegularDay] = useState<Dayjs>(dayjs());
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await listProbationEmployees(days));
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const handleRegularize = async () => {
    if (!target) return;
    setSubmitting(true);
    try {
      await regularizeEmployee(target.employeeNo, regularDay.format('YYYY-MM-DD'));
      message.success(t('ehr.probation.regularized'));
      setTarget(null);
      setVersion((value) => value + 1);
    } finally {
      setSubmitting(false);
    }
  };

  const columns: TableProps<EmployeeView>['columns'] = [
    { title: t('common.employeeNo'), dataIndex: 'employeeNo', key: 'employeeNo', width: 120 },
    { title: t('common.name'), dataIndex: 'name', key: 'name', width: 110 },
    { title: t('ehr.probation.org'), dataIndex: 'orgCode', key: 'orgCode', width: 120 },
    { title: t('ehr.probation.position'), dataIndex: 'position', key: 'position', width: 120 },
    { title: t('ehr.probation.hireDate'), dataIndex: 'hireDate', key: 'hireDate', width: 120 },
    {
      title: t('ehr.probation.endDate'),
      dataIndex: 'probationEndDate',
      key: 'probationEndDate',
      width: 130,
    },
    {
      title: t('ehr.probation.remaining'),
      key: 'remaining',
      width: 130,
      render: (_, record) => {
        if (!record.probationEndDate) return '-';
        const diff = dayjs(record.probationEndDate)
          .startOf('day')
          .diff(dayjs().startOf('day'), 'day');
        return diff < 0
          ? t('ehr.probation.overdue', { days: Math.abs(diff) })
          : t('ehr.probation.daysLeft', { days: diff });
      },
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
              setRegularDay(dayjs());
              setTarget(record);
            }}
          >
            {t('ehr.probation.regularize')}
          </Button>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space>
        <Select
          value={days}
          style={{ width: 150 }}
          onChange={(value) => setDays(value)}
          options={[7, 15, 30, 60, 90].map((value) => ({
            value,
            label: t('ehr.probation.window', { days: value }),
          }))}
        />
        <Button onClick={() => setVersion((value) => value + 1)}>
          {t('ehr.probation.refresh')}
        </Button>
      </Space>
      <Table<EmployeeView>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <Modal
        open={target !== null}
        title={t('ehr.probation.regularizeTitle')}
        width={420}
        confirmLoading={submitting}
        onOk={handleRegularize}
        onCancel={() => setTarget(null)}
        destroyOnHidden
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <span>{target ? `${target.employeeNo} ${target.name}` : ''}</span>
          <DatePicker
            value={regularDay}
            format="YYYY-MM-DD"
            style={{ width: '100%' }}
            onChange={(value) => setRegularDay(value ?? dayjs())}
          />
        </Space>
      </Modal>
    </Space>
  );
}

/** 人力资源页 */
export default function EmployeePage() {
  const { t } = useI18n();
  const [orgs, setOrgs] = useState<OrgUnitView[]>([]);
  const [employees, setEmployees] = useState<EmployeeView[]>([]);
  const [changes, setChanges] = useState<EmploymentChangeView[]>([]);
  const [contracts, setContracts] = useState<ContractView[]>([]);
  const [headcounts, setHeadcounts] = useState<HeadcountView[]>([]);
  const [headcountStatus, setHeadcountStatus] = useState<string | undefined>();
  const [positions, setPositions] = useState<PositionView[]>([]);
  const [positionStatus, setPositionStatus] = useState<string | undefined>();
  const [candidates, setCandidates] = useState<CandidateView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [version, setVersion] = useState(0);
  const [orgModalOpen, setOrgModalOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState<OrgUnitView | null>(null);
  const [orgHistoryOpen, setOrgHistoryOpen] = useState(false);
  const [orgHistoryCode, setOrgHistoryCode] = useState('');
  const [orgHistory, setOrgHistory] = useState<OrgHistoryView[]>([]);
  const [orgHistoryLoading, setOrgHistoryLoading] = useState(false);
  const [employeeModalOpen, setEmployeeModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<EmployeeView | null>(null);
  const [changeModalOpen, setChangeModalOpen] = useState(false);
  const [contractModalOpen, setContractModalOpen] = useState(false);
  const [headcountModalOpen, setHeadcountModalOpen] = useState(false);
  const [editingHeadcount, setEditingHeadcount] = useState<HeadcountView | null>(null);
  const [positionModalOpen, setPositionModalOpen] = useState(false);
  const [editingPosition, setEditingPosition] = useState<PositionView | null>(null);
  const [renewingContract, setRenewingContract] = useState<ContractView | null>(null);
  const [terminatingContract, setTerminatingContract] = useState<ContractView | null>(null);
  const [expiringOpen, setExpiringOpen] = useState(false);
  const [expiringContracts, setExpiringContracts] = useState<ContractView[]>([]);
  const [expiringLoading, setExpiringLoading] = useState(false);
  const [candidateModalOpen, setCandidateModalOpen] = useState(false);
  const [interviewingCandidate, setInterviewingCandidate] = useState<CandidateView | null>(null);
  const [offeringCandidate, setOfferingCandidate] = useState<CandidateView | null>(null);
  const [detailCandidateId, setDetailCandidateId] = useState<number | null>(null);
  const [hiringOffer, setHiringOffer] = useState<OfferView | null>(null);

  const loadOrgs = useCallback(async () => {
    setOrgs(await listHrOrgs({ size: 200 }));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [employeePage, changePage, contractPage, headcountPage, positionPage, candidatePage] =
        await Promise.all([
          pageEmployees({ size: 50, keyword }),
          pageEmploymentChanges({ size: 50, keyword }),
          pageContracts({ size: 50, keyword }),
          pageHeadcounts({ size: 50, keyword, status: headcountStatus }),
          pagePositions({ size: 50, keyword, status: positionStatus }),
          pageCandidates({ size: 50, keyword }),
        ]);
      setEmployees(employeePage.records);
      setChanges(changePage.records);
      setContracts(contractPage.records);
      setHeadcounts(headcountPage.records);
      setPositions(positionPage.records);
      setCandidates(candidatePage.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, headcountStatus, positionStatus]);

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

  const handleRejectCandidate = async (id: number) => {
    await updateCandidateStatus(id, 'REJECTED');
    message.success(t('ehr.recruit.rejectedCandidate'));
    setVersion((value) => value + 1);
  };

  const handleHeadcountStatus = async (record: HeadcountView) => {
    await changeHeadcountStatus(record.id, record.status === 'ENABLED' ? 'DISABLED' : 'ENABLED');
    message.success(t('ehr.headcount.statusChanged'));
    setVersion((value) => value + 1);
  };

  const handlePositionStatus = async (record: PositionView) => {
    await changePositionStatus(record.id, record.status === 'ENABLED' ? 'DISABLED' : 'ENABLED');
    message.success(t('ehr.position.statusChanged'));
    setVersion((value) => value + 1);
  };

  const handleOrgStatus = async (record: OrgUnitView) => {
    await changeHrOrgStatus(record.code, record.status === 'ENABLED' ? 'DISABLED' : 'ENABLED');
    message.success(t('ehr.org.statusChanged'));
    setVersion((value) => value + 1);
  };

  const openOrgHistory = async (record: OrgUnitView) => {
    setOrgHistoryCode(record.code);
    setOrgHistoryOpen(true);
    setOrgHistoryLoading(true);
    try {
      setOrgHistory(await listOrgHistory(record.code));
    } finally {
      setOrgHistoryLoading(false);
    }
  };

  const orgHistoryColumns: TableProps<OrgHistoryView>['columns'] = [
    { title: t('ehr.org.changeTime'), dataIndex: 'changedAt', key: 'changedAt', width: 170 },
    {
      title: t('ehr.org.changeType'),
      dataIndex: 'changeType',
      key: 'changeType',
      width: 110,
      render: (value: string) => orgChangeTypeLabel(value, t),
    },
    { title: t('ehr.org.name'), dataIndex: 'name', key: 'name' },
    { title: t('ehr.org.parent'), dataIndex: 'parentCode', key: 'parentCode', width: 130 },
    { title: t('common.owner'), dataIndex: 'manager', key: 'manager', width: 110 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value) => (
        <Tag color={hrStatusColor(String(value))}>{hrStatusLabel(String(value), t)}</Tag>
      ),
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
  ];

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
      width: 220,
      render: (_, record) => (
        <Space size="small">
          <Button type="link" size="small" onClick={() => void openOrgHistory(record)}>
            {t('ehr.org.history')}
          </Button>
          {hasPermission('sys:erp:hr:org:update') ? (
            <>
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
              <Popconfirm
                title={
                  record.status === 'ENABLED'
                    ? t('ehr.org.confirmDisable')
                    : t('ehr.org.confirmEnable')
                }
                onConfirm={() => handleOrgStatus(record)}
              >
                <Button type="link" size="small" danger={record.status === 'ENABLED'}>
                  {record.status === 'ENABLED' ? t('ehr.org.disable') : t('ehr.org.enable')}
                </Button>
              </Popconfirm>
            </>
          ) : null}
        </Space>
      ),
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
      title: t('ehr.employee.onboardingDocs'),
      dataIndex: 'onboardingDocsUrl',
      key: 'onboardingDocsUrl',
      width: 110,
      render: (value?: string) =>
        value ? (
          <a href={value} target="_blank" rel="noreferrer">
            {t('ehr.employee.viewOnboardingDocs')}
          </a>
        ) : (
          '-'
        ),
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
    {
      title: t('ehr.contract.employeeName'),
      dataIndex: 'employeeName',
      key: 'employeeName',
      width: 110,
    },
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
      title: t('ehr.contract.attachment'),
      dataIndex: 'attachmentUrl',
      key: 'attachmentUrl',
      width: 110,
      render: (value?: string) =>
        value ? (
          <a href={value} target="_blank" rel="noreferrer">
            {t('ehr.contract.viewAttachment')}
          </a>
        ) : (
          '-'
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

  const headcountColumns: TableProps<HeadcountView>['columns'] = [
    { title: t('ehr.headcount.org'), dataIndex: 'orgCode', key: 'orgCode', width: 140 },
    { title: t('ehr.headcount.position'), dataIndex: 'position', key: 'position', width: 160 },
    {
      title: t('ehr.headcount.planned'),
      dataIndex: 'plannedCount',
      key: 'plannedCount',
      width: 110,
    },
    {
      title: t('ehr.headcount.actual'),
      dataIndex: 'actualCount',
      key: 'actualCount',
      width: 110,
      render: (value, record) =>
        Number(record.actualCount) > Number(record.plannedCount) ? (
          <span style={{ color: '#cf1322' }}>{String(value)}</span>
        ) : (
          String(value)
        ),
    },
    {
      title: t('ehr.headcount.vacancy'),
      dataIndex: 'vacancy',
      key: 'vacancy',
      width: 100,
      render: (value) =>
        Number(value) < 0 ? (
          <span style={{ color: '#cf1322' }}>{String(value)}</span>
        ) : (
          String(value)
        ),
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
      width: 160,
      render: (_, record) =>
        hasPermission('sys:erp:hr:headcount:edit') ? (
          <Space size="small">
            <Button
              type="link"
              size="small"
              onClick={() => {
                setEditingHeadcount(record);
                setHeadcountModalOpen(true);
              }}
            >
              {t('common.edit')}
            </Button>
            <Popconfirm
              title={
                record.status === 'ENABLED'
                  ? t('ehr.headcount.confirmDisable')
                  : t('ehr.headcount.confirmEnable')
              }
              onConfirm={() => handleHeadcountStatus(record)}
            >
              <Button type="link" size="small" danger={record.status === 'ENABLED'}>
                {record.status === 'ENABLED'
                  ? t('ehr.headcount.disable')
                  : t('ehr.headcount.enable')}
              </Button>
            </Popconfirm>
          </Space>
        ) : null,
    },
  ];

  const positionColumns: TableProps<PositionView>['columns'] = [
    { title: t('ehr.position.code'), dataIndex: 'positionCode', key: 'positionCode', width: 140 },
    { title: t('ehr.position.name'), dataIndex: 'positionName', key: 'positionName', width: 180 },
    { title: t('ehr.position.level'), dataIndex: 'jobLevel', key: 'jobLevel', width: 100 },
    { title: t('ehr.position.family'), dataIndex: 'jobFamily', key: 'jobFamily', width: 120 },
    { title: t('ehr.position.org'), dataIndex: 'orgCode', key: 'orgCode', width: 140 },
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
      width: 160,
      render: (_, record) =>
        hasPermission('sys:erp:hr:position:edit') ? (
          <Space size="small">
            <Button
              type="link"
              size="small"
              onClick={() => {
                setEditingPosition(record);
                setPositionModalOpen(true);
              }}
            >
              {t('common.edit')}
            </Button>
            <Popconfirm
              title={
                record.status === 'ENABLED'
                  ? t('ehr.position.confirmDisable')
                  : t('ehr.position.confirmEnable')
              }
              onConfirm={() => handlePositionStatus(record)}
            >
              <Button type="link" size="small" danger={record.status === 'ENABLED'}>
                {record.status === 'ENABLED' ? t('ehr.position.disable') : t('ehr.position.enable')}
              </Button>
            </Popconfirm>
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

  const recruitColumns: TableProps<CandidateView>['columns'] = [
    { title: t('ehr.recruit.no'), dataIndex: 'candidateNo', key: 'candidateNo', width: 170 },
    { title: t('ehr.recruit.name'), dataIndex: 'name', key: 'name', width: 110 },
    {
      title: t('ehr.recruit.applyPosition'),
      dataIndex: 'applyPosition',
      key: 'applyPosition',
      width: 130,
    },
    { title: t('ehr.recruit.org'), dataIndex: 'orgCode', key: 'orgCode', width: 120 },
    {
      title: t('ehr.recruit.expectedSalary'),
      dataIndex: 'expectedSalary',
      key: 'expectedSalary',
      width: 120,
      render: (value) => (value === undefined || value === null ? '-' : money(value)),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (value) => (
        <Tag color={candidateStatusColor(String(value))}>
          {candidateStatusLabel(String(value), t)}
        </Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 240,
      render: (_, record) => (
        <Space size="small">
          <Button type="link" size="small" onClick={() => setDetailCandidateId(record.id)}>
            {t('ehr.recruit.detail')}
          </Button>
          {record.status !== 'HIRED' &&
          record.status !== 'REJECTED' &&
          hasPermission('sys:erp:hr:recruit:edit') ? (
            <Button type="link" size="small" onClick={() => setInterviewingCandidate(record)}>
              {t('ehr.recruit.interview')}
            </Button>
          ) : null}
          {record.status === 'INTERVIEW' && hasPermission('sys:erp:hr:recruit:edit') ? (
            <Button type="link" size="small" onClick={() => setOfferingCandidate(record)}>
              {t('ehr.recruit.offer')}
            </Button>
          ) : null}
          {record.status !== 'HIRED' &&
          record.status !== 'REJECTED' &&
          hasPermission('sys:erp:hr:recruit:edit') ? (
            <Popconfirm
              title={t('ehr.recruit.confirmRejectCandidate')}
              onConfirm={() => handleRejectCandidate(record.id)}
            >
              <Button type="link" size="small" danger>
                {t('ehr.recruit.rejectCandidate')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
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
            key: 'probation',
            label: t('ehr.probation.tab'),
            children: <ProbationTab />,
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
          {
            key: 'headcount',
            label: t('ehr.headcount.tab'),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <Space>
                  {hasPermission('sys:erp:hr:headcount:edit') ? (
                    <Button
                      type="primary"
                      onClick={() => {
                        setEditingHeadcount(null);
                        setHeadcountModalOpen(true);
                      }}
                    >
                      {t('ehr.headcount.create')}
                    </Button>
                  ) : null}
                  <Select
                    allowClear
                    placeholder={t('common.status')}
                    style={{ width: 140 }}
                    value={headcountStatus}
                    onChange={(value) => setHeadcountStatus(value)}
                    options={[
                      { value: 'ENABLED', label: t('dict.status.ENABLED') },
                      { value: 'DISABLED', label: t('dict.status.DISABLED') },
                    ]}
                  />
                </Space>
                <Table<HeadcountView>
                  rowKey="id"
                  size="small"
                  loading={loading}
                  columns={headcountColumns}
                  dataSource={headcounts}
                  pagination={false}
                />
              </Space>
            ),
          },
          {
            key: 'position',
            label: t('ehr.position.tab'),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <Space>
                  {hasPermission('sys:erp:hr:position:edit') ? (
                    <Button
                      type="primary"
                      onClick={() => {
                        setEditingPosition(null);
                        setPositionModalOpen(true);
                      }}
                    >
                      {t('ehr.position.create')}
                    </Button>
                  ) : null}
                  <Select
                    allowClear
                    placeholder={t('common.status')}
                    style={{ width: 140 }}
                    value={positionStatus}
                    onChange={(value) => setPositionStatus(value)}
                    options={[
                      { value: 'ENABLED', label: t('dict.status.ENABLED') },
                      { value: 'DISABLED', label: t('dict.status.DISABLED') },
                    ]}
                  />
                </Space>
                <Table<PositionView>
                  rowKey="id"
                  size="small"
                  loading={loading}
                  columns={positionColumns}
                  dataSource={positions}
                  pagination={false}
                />
              </Space>
            ),
          },
          {
            key: 'recruit',
            label: t('ehr.recruit.tab'),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                {hasPermission('sys:erp:hr:recruit:edit') ? (
                  <Button type="primary" onClick={() => setCandidateModalOpen(true)}>
                    {t('ehr.recruit.create')}
                  </Button>
                ) : null}
                <Table<CandidateView>
                  rowKey="id"
                  size="small"
                  loading={loading}
                  columns={recruitColumns}
                  dataSource={candidates}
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
      <Modal
        open={orgHistoryOpen}
        title={t('ehr.org.historyTitle', { code: orgHistoryCode })}
        footer={null}
        width={900}
        onCancel={() => setOrgHistoryOpen(false)}
        destroyOnHidden
      >
        <Table<OrgHistoryView>
          rowKey="id"
          size="small"
          loading={orgHistoryLoading}
          columns={orgHistoryColumns}
          dataSource={orgHistory}
          pagination={false}
        />
      </Modal>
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
      <HeadcountModal
        open={headcountModalOpen}
        initial={editingHeadcount}
        orgs={orgs}
        onCancel={() => {
          setHeadcountModalOpen(false);
          setEditingHeadcount(null);
        }}
        onSaved={() => {
          setHeadcountModalOpen(false);
          setEditingHeadcount(null);
          setVersion((value) => value + 1);
        }}
      />
      <PositionModal
        open={positionModalOpen}
        initial={editingPosition}
        orgs={orgs}
        onCancel={() => {
          setPositionModalOpen(false);
          setEditingPosition(null);
        }}
        onSaved={() => {
          setPositionModalOpen(false);
          setEditingPosition(null);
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
      <CandidateModal
        open={candidateModalOpen}
        orgs={orgs}
        onCancel={() => setCandidateModalOpen(false)}
        onSaved={() => {
          setCandidateModalOpen(false);
          setVersion((value) => value + 1);
        }}
      />
      <InterviewModal
        open={interviewingCandidate !== null}
        candidate={interviewingCandidate}
        onCancel={() => setInterviewingCandidate(null)}
        onSaved={() => {
          setInterviewingCandidate(null);
          setVersion((value) => value + 1);
        }}
      />
      <OfferModal
        open={offeringCandidate !== null}
        candidate={offeringCandidate}
        orgs={orgs}
        onCancel={() => setOfferingCandidate(null)}
        onSaved={() => {
          setOfferingCandidate(null);
          setVersion((value) => value + 1);
        }}
      />
      <HireModal
        open={hiringOffer !== null}
        offer={hiringOffer}
        onCancel={() => setHiringOffer(null)}
        onSaved={() => {
          setHiringOffer(null);
          setVersion((value) => value + 1);
        }}
      />
      <CandidateDetailModal
        open={detailCandidateId !== null}
        candidateId={detailCandidateId}
        onClose={() => setDetailCandidateId(null)}
        onCreateOffer={(candidate) => {
          setDetailCandidateId(null);
          setOfferingCandidate(candidate);
        }}
        onHire={(offer) => {
          setDetailCandidateId(null);
          setHiringOffer(offer);
        }}
        onChanged={() => setVersion((value) => value + 1)}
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
