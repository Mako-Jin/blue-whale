// 培训班详情页：班级信息 + 场次管理（草稿可加删）+ 必修分配 + 签到明细 + 讲师课时。
//
// 规则提示与后端一致：发布前需至少 1 个场次；发布后场次与头信息冻结；
// 学时台账由场次课时自动累加，合计等于各场次之和。

import { parseEntityId } from '@bluewhale/whale-common-tools';
import {
  Button,
  DatePicker,
  Descriptions,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { Dayjs } from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { hasPermission } from '../api/client';
import {
  addSession,
  assignLearners,
  changeTrainingClassStatus,
  checkin,
  lecturerHours,
  listCheckins,
  removeSession,
  supplementCheckin,
  trainingClassDetail,
  trainingCompletion,
  type CheckinItem,
  type CompletionItem,
  type LecturerHoursItem,
  type SessionItem,
  type TrainingClassDetail,
  type TrainingCompletion,
} from '../api/training';
import { useI18n } from '../i18n';
import { TRAINING_MODE_TAG, tagOf, type TagMeta } from '../utils/tag';

/** 完成认定依据：颜色 + 词条键，渲染时现翻 */
const BASIS_TAG: Record<string, TagMeta> = {
  ATTENDANCE: { color: 'green', labelKey: 'training.attendanceAll' },
  COURSE_PROGRESS: { color: 'green', labelKey: 'training.courseDone' },
  ATTENDANCE_AND_COURSE: { color: 'green', labelKey: 'training.attendanceAndCourse' },
  ATTENDANCE_PENDING: { color: 'orange', labelKey: 'training.attendancePending' },
  COURSE_PROGRESS_PENDING: { color: 'orange', labelKey: 'training.coursePending' },
  NO_BASIS: { color: 'default', labelKey: 'training.noBasis' },
};

/** 状态标签 */
const STATUS_TAG: Record<string, TagMeta> = {
  DRAFT: { color: 'default', labelKey: 'enum.draft' },
  PUBLISHED: { color: 'green', labelKey: 'enum.published' },
  CLOSED: { color: 'orange', labelKey: 'enum.closed' },
};

/** 场次表单值 */
interface SessionValues {
  title: string;
  range: [Dayjs, Dayjs];
  hours: number;
  location?: string;
  lecturer?: string;
}

/** 分配表单值 */
interface AssignValues {
  scopeType: string;
  scopeValue?: string;
  userIds: string;
}

/** 补签表单值 */
interface SupplementValues {
  userId: string;
  username?: string;
  remark: string;
}

export default function TrainingClassDetailPage() {
  const { id: idParam = '' } = useParams();
  const id = parseEntityId(idParam);
  const navigate = useNavigate();
  const { t } = useI18n();
  const [sessionForm] = Form.useForm<SessionValues>();
  const [assignForm] = Form.useForm<AssignValues>();
  const [supplementForm] = Form.useForm<SupplementValues>();

  const [detail, setDetail] = useState<TrainingClassDetail | null>(null);
  const [hours, setHours] = useState<LecturerHoursItem[]>([]);
  const [checkins, setCheckins] = useState<CheckinItem[]>([]);
  const [completion, setCompletion] = useState<TrainingCompletion | null>(null);
  const [checkinSession, setCheckinSession] = useState<SessionItem | null>(null);
  const [sessionOpen, setSessionOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [supplementOpen, setSupplementOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const canSession = hasPermission('sys:lms:training:session');
  const canAssign = hasPermission('sys:lms:training:assign');
  const canStatus = hasPermission('sys:lms:training:status');
  const canCheckin = hasPermission('sys:lms:training:checkin');
  const canCheckinManage = hasPermission('sys:lms:training:checkin:manage');
  const canCompletion = hasPermission('sys:lms:training:completion');

  const load = useCallback(async () => {
    if (!id) {
      return;
    }
    const data = await trainingClassDetail(id);
    setDetail(data);
    if (hasPermission('sys:lms:training:hours')) {
      setHours(await lecturerHours(id));
    }
    if (hasPermission('sys:lms:training:completion') && data.status !== 'DRAFT') {
      setCompletion(await trainingCompletion(id));
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const isDraft = detail?.status === 'DRAFT';

  const onAddSession = async (values: SessionValues) => {
    if (!id) {
      return;
    }
    setBusy(true);
    try {
      await addSession(id, {
        title: values.title,
        startTime: values.range[0].format('YYYY-MM-DDTHH:mm:ss'),
        endTime: values.range[1].format('YYYY-MM-DDTHH:mm:ss'),
        hours: values.hours,
        location: values.location,
        lecturer: values.lecturer,
      });
      message.success(t('training.addedSession'));
      setSessionOpen(false);
      sessionForm.resetFields();
      await load();
    } finally {
      setBusy(false);
    }
  };

  const onRemoveSession = async (sessionId: number) => {
    await removeSession(sessionId);
    message.success(t('training.removedSession'));
    await load();
  };

  const onAssign = async (values: AssignValues) => {
    if (!id) {
      return;
    }
    const userIds = values.userIds
      .split(/[\s,;]+/)
      .map((raw) => parseEntityId(raw))
      .filter((value): value is string => Boolean(value));
    if (userIds.length === 0) {
      message.warning(t('training.assignNoUser'));
      return;
    }
    setBusy(true);
    try {
      const result = await assignLearners(id, {
        scopeType: values.scopeType,
        scopeValue: values.scopeValue,
        userIds,
      });
      message.success(
        t('training.assignedDone', { created: result.created, skipped: result.skipped }),
      );
      setAssignOpen(false);
      assignForm.resetFields();
      await load();
    } finally {
      setBusy(false);
    }
  };

  const onStatus = async (action: 'PUBLISH' | 'CLOSE') => {
    if (!id) {
      return;
    }
    await changeTrainingClassStatus(id, action);
    message.success(action === 'PUBLISH' ? t('training.published') : t('training.closedMsg'));
    await load();
  };

  const onSelfCheckin = async (session: SessionItem) => {
    await checkin(session.id);
    message.success(t('training.checkinOk'));
  };

  const openCheckins = async (session: SessionItem | null) => {
    if (!id) {
      return;
    }
    setCheckinSession(session);
    setCheckins(await listCheckins(id, session?.id));
  };

  const onSupplement = async (values: SupplementValues) => {
    if (!checkinSession) {
      return;
    }
    setBusy(true);
    try {
      await supplementCheckin(checkinSession.id, values);
      message.success(t('training.supplemented'));
      setSupplementOpen(false);
      supplementForm.resetFields();
      await openCheckins(checkinSession);
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (!detail) {
    return <Empty description={t('common.loading')} />;
  }

  const statusTag = tagOf(STATUS_TAG, detail.status, t);

  return (
    <div style={{ background: '#fff', padding: 16, borderRadius: 8 }}>
      <Space style={{ marginBottom: 12 }} wrap>
        <Button onClick={() => navigate('/training')}>{t('training.backToList')}</Button>
        <Typography.Title level={5} style={{ margin: 0 }}>
          {detail.title}
        </Typography.Title>
        <Tag color={statusTag.color}>{statusTag.label}</Tag>
        {canStatus && isDraft && (
          <Popconfirm
            title={t('training.publishConfirmDetail')}
            onConfirm={() => void onStatus('PUBLISH')}
          >
            <Button type="primary" size="small">
              {t('training.publish')}
            </Button>
          </Popconfirm>
        )}
        {canStatus && detail.status === 'PUBLISHED' && (
          <Popconfirm
            title={t('training.closeConfirmDetail')}
            onConfirm={() => void onStatus('CLOSE')}
          >
            <Button size="small">{t('training.close')}</Button>
          </Popconfirm>
        )}
      </Space>

      <Descriptions bordered size="small" column={3} style={{ marginBottom: 16 }}>
        <Descriptions.Item label={t('training.codeField')}>{detail.classCode}</Descriptions.Item>
        <Descriptions.Item label={t('training.modeField')}>
          {tagOf(TRAINING_MODE_TAG, detail.mode, t).label}
        </Descriptions.Item>
        <Descriptions.Item label={t('training.lecturerField')}>
          {detail.lecturer ?? '-'}
        </Descriptions.Item>
        <Descriptions.Item label={t('training.period')}>
          {detail.startDate} ~ {detail.endDate}
        </Descriptions.Item>
        <Descriptions.Item label={t('training.locationField')}>
          {detail.location ?? '-'}
        </Descriptions.Item>
        <Descriptions.Item label={t('training.assignedOfPlan')}>
          {detail.assignedCount ?? 0} / {detail.capacity ?? t('training.unlimited')}
        </Descriptions.Item>
        <Descriptions.Item label={t('training.totalHours')}>
          {detail.totalHours ?? 0}
        </Descriptions.Item>
        <Descriptions.Item label={t('training.checkinCount')}>
          {detail.checkinCount ?? 0}
        </Descriptions.Item>
        <Descriptions.Item label={t('training.sessionCountField')}>
          {detail.sessions?.length ?? 0}
        </Descriptions.Item>
      </Descriptions>

      <Space style={{ marginBottom: 8 }} wrap>
        <Typography.Title level={5} style={{ margin: 0 }}>
          {t('training.sessionsTitle')}
        </Typography.Title>
        {canSession && isDraft && (
          <Button size="small" type="primary" onClick={() => setSessionOpen(true)}>
            {t('training.addSession')}
          </Button>
        )}
        {canAssign && detail.status === 'PUBLISHED' && (
          <Button size="small" onClick={() => setAssignOpen(true)}>
            {t('training.assign')}
          </Button>
        )}
        {canCheckinManage && (
          <Button size="small" onClick={() => void openCheckins(null)}>
            {t('training.allCheckins')}
          </Button>
        )}
      </Space>

      <Table<SessionItem>
        rowKey="id"
        size="small"
        dataSource={detail.sessions ?? []}
        pagination={false}
        columns={[
          { title: t('training.sessionNo'), dataIndex: 'sessionNo', width: 70 },
          { title: t('training.topic'), dataIndex: 'title' },
          { title: t('training.startCol'), dataIndex: 'startTime', width: 170 },
          { title: t('training.endCol'), dataIndex: 'endTime', width: 170 },
          { title: t('training.lecturerField'), dataIndex: 'lecturer', width: 110 },
          { title: t('training.hours'), dataIndex: 'hours', width: 80 },
          {
            title: t('common.actions'),
            width: 200,
            render: (_, row) => (
              <Space size="small">
                {canCheckin && detail.status === 'PUBLISHED' && (
                  <Button size="small" type="link" onClick={() => void onSelfCheckin(row)}>
                    {t('training.checkin')}
                  </Button>
                )}
                {canCheckinManage && (
                  <Button size="small" type="link" onClick={() => void openCheckins(row)}>
                    {t('training.checkinDetail')}
                  </Button>
                )}
                {canSession && isDraft && (
                  <Popconfirm
                    title={t('training.deleteSessionConfirm')}
                    onConfirm={() => void onRemoveSession(row.id)}
                  >
                    <Button size="small" type="link" danger>
                      {t('common.delete')}
                    </Button>
                  </Popconfirm>
                )}
              </Space>
            ),
          },
        ]}
      />

      <Typography.Title level={5} style={{ marginTop: 16 }}>
        {t('training.hoursLedger')}
      </Typography.Title>
      <Table<LecturerHoursItem>
        rowKey="lecturer"
        size="small"
        dataSource={hours}
        pagination={false}
        columns={[
          { title: t('training.lecturerField'), dataIndex: 'lecturer' },
          { title: t('training.sessionCountCol'), dataIndex: 'sessionCount', width: 100 },
          { title: t('training.totalHours'), dataIndex: 'totalHours', width: 120 },
        ]}
      />

      <Typography.Title level={5} style={{ marginTop: 16 }}>
        {t('training.completionTitle')}
        {completion && (
          <Typography.Text type="secondary" style={{ marginLeft: 8, fontWeight: 'normal' }}>
            {t('training.completionSummary', {
              done: completion.completed,
              total: completion.total,
              rate: completion.completionRate,
            })}
          </Typography.Text>
        )}
      </Typography.Title>
      <Table<CompletionItem>
        rowKey="userId"
        size="small"
        dataSource={completion?.items ?? []}
        pagination={false}
        locale={{
          emptyText: canCompletion
            ? t('training.noAssigned')
            : t('training.noCompletionPermission'),
        }}
        columns={[
          { title: t('training.studentId'), dataIndex: 'userId', width: 90 },
          { title: t('training.username'), dataIndex: 'username', width: 130 },
          {
            title: t('training.checkinCol'),
            width: 110,
            render: (_, row) => `${row.sessionsAttended} / ${row.sessionsTotal}`,
          },
          {
            title: t('training.courseProgress'),
            dataIndex: 'coursePercent',
            width: 110,
            render: (percent?: number) =>
              percent === undefined || percent === null ? '-' : `${percent}%`,
          },
          {
            title: t('training.result'),
            dataIndex: 'completed',
            width: 90,
            render: (completed: boolean) =>
              completed ? (
                <Tag color="green">{t('training.completed')}</Tag>
              ) : (
                <Tag>{t('training.notCompleted')}</Tag>
              ),
          },
          {
            title: t('training.basis'),
            dataIndex: 'basis',
            render: (basis: string) => {
              const tag = tagOf(BASIS_TAG, basis, t);
              return <Tag color={tag.color}>{tag.label}</Tag>;
            },
          },
        ]}
      />

      <Typography.Title level={5} style={{ marginTop: 16 }}>
        {checkinSession
          ? t('training.checkinDetailBySession', { no: checkinSession.sessionNo })
          : t('training.checkinDetailAll')}
        {canCheckinManage && checkinSession && (
          <Button size="small" type="link" onClick={() => setSupplementOpen(true)}>
            {t('training.supplement')}
          </Button>
        )}
      </Typography.Title>
      <Table<CheckinItem>
        rowKey="id"
        size="small"
        dataSource={checkins}
        pagination={false}
        columns={[
          { title: t('training.sessionId'), dataIndex: 'sessionId', width: 90 },
          { title: t('training.studentId'), dataIndex: 'userId', width: 90 },
          { title: t('training.username'), dataIndex: 'username', width: 120 },
          {
            title: t('training.method'),
            dataIndex: 'checkinType',
            width: 100,
            render: (type: string) =>
              type === 'SUPPLEMENT' ? (
                <Tag color="orange">{t('training.supplementTag')}</Tag>
              ) : (
                <Tag color="green">{t('training.selfTag')}</Tag>
              ),
          },
          { title: t('training.timeCol'), dataIndex: 'checkinAt', width: 180 },
          { title: t('training.operator'), dataIndex: 'operatorId', width: 90 },
          { title: t('common.remark'), dataIndex: 'remark' },
        ]}
      />

      <Modal
        title={t('training.addSession')}
        open={sessionOpen}
        confirmLoading={busy}
        onCancel={() => setSessionOpen(false)}
        onOk={() => sessionForm.submit()}
      >
        <Form form={sessionForm} layout="vertical" onFinish={onAddSession}>
          <Form.Item
            name="title"
            label={t('training.sessionTopic')}
            rules={[{ required: true, message: t('training.sessionTopicRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="range"
            label={t('training.sessionRange')}
            rules={[{ required: true, message: t('training.sessionRangeRequired') }]}
          >
            <DatePicker.RangePicker showTime style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="hours"
            label={t('training.hours')}
            rules={[{ required: true, message: t('training.hoursRequired') }]}
          >
            <InputNumber min={0} step={0.5} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="location" label={t('training.locationField')}>
            <Input />
          </Form.Item>
          <Form.Item name="lecturer" label={t('training.sessionLecturer')}>
            <Input />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t('training.assign')}
        open={assignOpen}
        confirmLoading={busy}
        onCancel={() => setAssignOpen(false)}
        onOk={() => assignForm.submit()}
      >
        <Form
          form={assignForm}
          layout="vertical"
          onFinish={onAssign}
          initialValues={{ scopeType: 'USER' }}
        >
          <Form.Item name="scopeType" label={t('training.assignScope')}>
            <Select
              options={[
                { value: 'USER', label: t('training.scopeUser') },
                { value: 'DEPT', label: t('training.scopeDept') },
                { value: 'ROLE', label: t('training.scopeRole') },
                { value: 'ALL', label: t('training.scopeAll') },
              ]}
            />
          </Form.Item>
          <Form.Item name="scopeValue" label={t('training.scopeValue')}>
            <Input placeholder={t('training.scopeValuePlaceholder')} />
          </Form.Item>
          <Form.Item
            name="userIds"
            label={t('training.userIds')}
            rules={[{ required: true, message: t('training.userIdsRequired') }]}
            extra={t('training.userIdsExtra')}
          >
            <Input.TextArea rows={3} placeholder={t('training.userIdsPlaceholder')} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t('training.supplement')}
        open={supplementOpen}
        confirmLoading={busy}
        onCancel={() => setSupplementOpen(false)}
        onOk={() => supplementForm.submit()}
      >
        <Form form={supplementForm} layout="vertical" onFinish={onSupplement}>
          <Form.Item
            name="userId"
            label={t('training.userIds')}
            rules={[{ required: true, message: t('training.supplementUserIdRequired') }]}
          >
            <Input style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="username" label={t('training.username')}>
            <Input />
          </Form.Item>
          <Form.Item
            name="remark"
            label={t('training.supplementReason')}
            rules={[{ required: true, message: t('training.supplementReasonRequired') }]}
          >
            <Input.TextArea rows={2} maxLength={200} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
