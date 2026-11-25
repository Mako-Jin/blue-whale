// 党员档案（M-P1）：列表 + 建档/编辑 + 组织关系转出 + 预备党员转正。
//
// 转出与转正走独立按钮而不是编辑框里的字段：两件事都带日期、有前置条件、会改档案状态，
// 混进通用编辑会让「谁在什么时候办的手续」无从追溯。

import {
  Button,
  Card,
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
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { type Dayjs } from 'dayjs';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  branchTree,
  createMember,
  pageMember,
  promoteMember,
  transferMember,
  updateMember,
  type BranchTreeView,
  type MemberSaveCommand,
  type MemberView,
} from '../api/party';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

/** 每页条数 */
const PAGE_SIZE = 10;

/** 表单值：日期字段在表单里是 Dayjs */
type MemberFormValues = Omit<MemberSaveCommand, 'joinPartyDate' | 'birthDate'> & {
  joinPartyDate?: Dayjs;
  birthDate?: Dayjs;
};

/** 学历选项（空值计入看板「未知」桶）：只存词条键，渲染时现翻 */
const EDUCATION_OPTIONS: Array<{ value: string; labelKey: MessageKey }> = [
  { value: 'DOCTOR', labelKey: 'enum.educationDoctor' },
  { value: 'MASTER', labelKey: 'enum.educationMaster' },
  { value: 'BACHELOR', labelKey: 'enum.educationBachelor' },
  { value: 'COLLEGE', labelKey: 'enum.educationCollege' },
  { value: 'SECONDARY', labelKey: 'enum.educationSecondary' },
  { value: 'OTHER', labelKey: 'enum.other' },
];

/**
 * 把支部树拍平成下拉选项。
 *
 * @param nodes 树节点
 * @param depth 当前层级
 * @returns 选项列表
 */
function flattenBranches(
  nodes: BranchTreeView[],
  depth = 0,
): Array<{ value: number; label: string }> {
  return nodes.flatMap((node) => [
    { value: node.id, label: `${'　'.repeat(depth)}${node.branchCode} ${node.branchName}` },
    ...flattenBranches(node.children ?? [], depth + 1),
  ]);
}

/** 党员档案页 */
export default function MemberPage() {
  const { t } = useI18n();
  const [rows, setRows] = useState<MemberView[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [tree, setTree] = useState<BranchTreeView[]>([]);
  const [editing, setEditing] = useState<MemberView | null>(null);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm<MemberFormValues>();

  const branchOptions = useMemo(() => flattenBranches(tree), [tree]);
  const educationOptions = useMemo(
    () => EDUCATION_OPTIONS.map((item) => ({ value: item.value, label: t(item.labelKey) })),
    [t],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageMember({
        keyword: keyword || undefined,
        status,
        current,
        size: PAGE_SIZE,
      });
      setRows(page.records);
      setTotal(Number(page.total));
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('member.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [current, keyword, status, t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    branchTree()
      .then(setTree)
      .catch(() => setTree([]));
  }, []);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ politicalStatus: 'FULL_MEMBER' } as MemberFormValues);
    setOpen(true);
  };

  const openEdit = (row: MemberView) => {
    setEditing(row);
    form.setFieldsValue({
      employeeNo: row.employeeNo,
      memberName: row.memberName,
      branchId: row.branchId,
      politicalStatus: row.politicalStatus,
      birthDate: row.birthDate ? dayjs(row.birthDate) : undefined,
      education: row.education ?? undefined,
      joinPartyDate: dayjs(row.joinPartyDate),
      duesBase: row.duesBase,
      phone: row.phone ?? undefined,
      remark: row.remark ?? undefined,
    });
    setOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields();
    const payload: MemberSaveCommand = {
      ...values,
      birthDate: values.birthDate ? values.birthDate.format('YYYY-MM-DD') : null,
      joinPartyDate: values.joinPartyDate ? values.joinPartyDate.format('YYYY-MM-DD') : '',
    };
    try {
      if (editing) {
        await updateMember(editing.id, payload);
        message.success(t('member.updated'));
      } else {
        await createMember(payload);
        message.success(t('member.created'));
      }
      setOpen(false);
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  };

  const transfer = async (row: MemberView) => {
    try {
      await transferMember(row.id);
      message.success(t('member.transferred'));
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('member.transferFailed'));
    }
  };

  const promote = async (row: MemberView) => {
    try {
      await promoteMember(row.id);
      message.success(t('member.promoted'));
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('member.promoteFailed'));
    }
  };

  const columns: ColumnsType<MemberView> = [
    { title: t('member.memberNo'), dataIndex: 'memberNo', width: 130 },
    { title: t('common.employeeNo'), dataIndex: 'employeeNo', width: 110 },
    { title: t('common.name'), dataIndex: 'memberName', width: 100 },
    { title: t('member.branch'), dataIndex: 'branchName', render: (value) => value ?? '—' },
    {
      title: t('member.politicalStatus'),
      dataIndex: 'politicalLabel',
      width: 100,
      render: (_value, row) => (
        <Tag color={row.politicalStatus === 'PROBATIONARY' ? 'gold' : 'blue'}>
          {row.politicalLabel}
        </Tag>
      ),
    },
    { title: t('member.joinPartyDate'), dataIndex: 'joinPartyDate', width: 110 },
    {
      title: t('member.partyAge'),
      dataIndex: 'partyAgeYears',
      width: 80,
      render: (value: number, row) => (
        <Space size={4}>
          <span>{t('member.partyAgeYears', { years: value })}</span>
          {row.probationaryPending ? <Tag color="orange">{t('member.pendingConversion')}</Tag> : null}
        </Space>
      ),
    },
    {
      title: t('common.status'),
      dataIndex: 'statusLabel',
      width: 90,
      render: (_value, row) => (
        <Tag
          color={
            row.status === 'ACTIVE' ? 'green' : row.status === 'TRANSFERRED' ? 'default' : 'red'
          }
        >
          {row.statusLabel}
        </Tag>
      ),
    },
    {
      title: t('common.operation'),
      key: 'actions',
      width: 190,
      render: (_value, row) => (
        <Space size={4}>
          <Button
            type="link"
            size="small"
            disabled={row.status === 'TRANSFERRED'}
            onClick={() => openEdit(row)}
          >
            {t('common.edit')}
          </Button>
          {row.probationaryPending ? (
            <Popconfirm title={t('member.promoteConfirm')} onConfirm={() => void promote(row)}>
              <Button type="link" size="small">
                {t('member.promote')}
              </Button>
            </Popconfirm>
          ) : null}
          {row.status === 'ACTIVE' ? (
            <Popconfirm
              title={t('member.transferConfirm')}
              onConfirm={() => void transfer(row)}
            >
              <Button type="link" size="small" danger>
                {t('member.transfer')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <Card
      title={t('member.title')}
      size="small"
      extra={
        <Space>
          <Input.Search
            allowClear
            placeholder={t('member.searchPlaceholder')}
            style={{ width: 200 }}
            onSearch={(value) => {
              setCurrent(1);
              setKeyword(value.trim());
            }}
          />
          <Select
            allowClear
            placeholder={t('common.allStatus')}
            style={{ width: 120 }}
            options={[
              { value: 'ACTIVE', label: t('enum.active') },
              { value: 'TRANSFERRED', label: t('enum.transferred') },
              { value: 'SUSPENDED', label: t('enum.suspended') },
            ]}
            onChange={(value) => {
              setCurrent(1);
              setStatus(value);
            }}
          />
          <Button type="primary" onClick={openCreate}>
            {t('member.create')}
          </Button>
        </Space>
      }
    >
      <Table
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1100 }}
        pagination={{
          current,
          pageSize: PAGE_SIZE,
          total,
          showSizeChanger: false,
          onChange: setCurrent,
        }}
      />

      <Modal
        title={editing ? t('member.editTitle') : t('member.create')}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => void submit()}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            name="employeeNo"
            label={t('member.employeeNo')}
            rules={[{ required: true, message: t('member.employeeNoRequired') }]}
          >
            <Input maxLength={64} disabled={Boolean(editing)} />
          </Form.Item>
          <Form.Item
            name="memberName"
            label={t('common.name')}
            rules={[{ required: true, message: t('member.nameRequired') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item
            name="branchId"
            label={t('member.branch')}
            rules={[{ required: true, message: t('member.branchRequired') }]}
          >
            <Select showSearch optionFilterProp="label" options={branchOptions} />
          </Form.Item>
          <Form.Item name="politicalStatus" label={t('member.politicalStatus')}>
            <Select
              options={[
                { value: 'FULL_MEMBER', label: t('enum.fullMember') },
                { value: 'PROBATIONARY', label: t('enum.probationary') },
              ]}
            />
          </Form.Item>
          <Form.Item name="birthDate" label={t('member.birthDate')}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="education" label={t('member.education')}>
            <Select
              allowClear
              options={educationOptions}
              placeholder={t('member.educationPlaceholder')}
            />
          </Form.Item>
          <Form.Item
            name="joinPartyDate"
            label={t('member.joinPartyDate')}
            rules={[{ required: !editing, message: t('member.joinPartyDateRequired') }]}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="duesBase" label={t('member.duesBase')}>
            <InputNumber min={0} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="phone" label={t('member.phone')}>
            <Input maxLength={32} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
