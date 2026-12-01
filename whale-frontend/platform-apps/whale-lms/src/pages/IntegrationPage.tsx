// 集成设置页（M5）：员工只读快照 / 通知投递日志 / 未完成必修催办与请假冲突。
//
// 权限码与 migration-5.87-lms-m5a.sql 对齐：
//   sys:lms:member:manage（快照同步与查询）、sys:lms:notify:list（通知日志）、
//   sys:lms:urge:manage（催办执行与预览）。
// 口径：快照由 ERP 单向同步，LMS 不回写；离职员工保留记录但不再催办；
// 催办按「培训班 + 日期」幂等，同一天重复执行不会重复发。

import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Descriptions,
  Input,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  message,
} from 'antd';
import type { Dayjs } from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import { hasPermission } from '../api/client';
import {
  leaveConflicts,
  pageMembers,
  pageNotifyLogs,
  previewUrge,
  runUrge,
  syncMembers,
  type MemberSnapshotItem,
  type MemberSyncResult,
  type NotifyLogItem,
  type ScheduleConflictItem,
  type UrgeItem,
  type UrgeRunResult,
} from '../api/integration';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';
import { tagOf, type TagMeta } from '../utils/tag';

/** 在职状态展示：颜色 + 词条键，渲染时现翻 */
const MEMBER_STATUS: Record<string, TagMeta> = {
  ACTIVE: { color: 'green', labelKey: 'enum.memberActive' },
  LEFT: { color: 'default', labelKey: 'enum.memberLeft' },
};

/** 通知场景 → 词条键：与学分来源共用同一套场景翻译 */
const SCENE_LABEL_KEYS: Record<string, MessageKey> = {
  ENROLL: 'enum.sceneEnroll',
  CLASS_START: 'enum.sceneClassStart',
  URGE: 'enum.sceneUrge',
  CERT_ISSUE: 'enum.sceneCertIssue',
};

/** 投递状态展示 */
const SEND_STATUS: Record<string, TagMeta> = {
  SENT: { color: 'green', labelKey: 'enum.sendSent' },
  FAILED: { color: 'red', labelKey: 'enum.sendFailed' },
};

/** 员工快照面板 */
function MemberPanel() {
  const { t } = useI18n();
  const [rows, setRows] = useState<MemberSnapshotItem[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<MemberSyncResult | null>(null);

  const canManage = hasPermission('sys:lms:member:manage');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageMembers({ keyword, status, current, size: 20 });
      setRows(page.records);
      setTotal(page.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('integration.loadMembersFailed'));
    } finally {
      setLoading(false);
    }
  }, [keyword, status, current, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const onSync = async () => {
    setSyncing(true);
    try {
      const result = await syncMembers();
      setLastSync(result);
      message.success(
        t('integration.syncDone', {
          created: result.created,
          updated: result.updated,
          skipped: result.skipped,
        }),
      );
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('integration.syncFailed'));
    } finally {
      setSyncing(false);
    }
  };

  return (
    <Space direction="vertical" size="middle" style={{ display: 'flex' }}>
      <Alert
        type="info"
        showIcon
        message={t('integration.syncNotice')}
        description={t('integration.syncNoticeDesc')}
      />
      <Space wrap>
        <Button type="primary" loading={syncing} disabled={!canManage} onClick={onSync}>
          {t('integration.syncMembers')}
        </Button>
        <Input
          allowClear
          placeholder={t('integration.memberSearch')}
          style={{ width: 200 }}
          value={keyword}
          onChange={(event) => {
            setKeyword(event.target.value);
            setCurrent(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('integration.memberStatus')}
          style={{ width: 140 }}
          value={status}
          onChange={(value) => {
            setStatus(value);
            setCurrent(1);
          }}
          options={Object.entries(MEMBER_STATUS).map(([value, item]) => ({
            value,
            label: t(item.labelKey),
          }))}
        />
      </Space>
      {lastSync && (
        <Descriptions size="small" bordered column={5}>
          <Descriptions.Item label={t('integration.srcTotal')}>
            {lastSync.sourceTotal}
          </Descriptions.Item>
          <Descriptions.Item label={t('integration.created')}>{lastSync.created}</Descriptions.Item>
          <Descriptions.Item label={t('integration.updated')}>{lastSync.updated}</Descriptions.Item>
          <Descriptions.Item label={t('integration.skipped')}>{lastSync.skipped}</Descriptions.Item>
          <Descriptions.Item label={t('integration.snapshotTotal')}>
            {lastSync.snapshotTotal}
          </Descriptions.Item>
        </Descriptions>
      )}
      <Table<MemberSnapshotItem>
        rowKey="id"
        size="small"
        loading={loading}
        dataSource={rows}
        pagination={{
          current,
          pageSize: 20,
          total,
          showSizeChanger: false,
          onChange: (page) => setCurrent(page),
        }}
        columns={[
          { title: t('integration.employeeNo'), dataIndex: 'employeeNo', width: 140 },
          { title: t('integration.employeeName'), dataIndex: 'name', width: 120 },
          { title: t('integration.org'), dataIndex: 'orgCode', width: 140 },
          { title: t('integration.position'), dataIndex: 'position', width: 140 },
          {
            title: t('integration.memberStatus'),
            dataIndex: 'status',
            width: 100,
            render: (value: string) => {
              const tag = tagOf(MEMBER_STATUS, value, t);
              return <Tag color={tag.color}>{tag.label}</Tag>;
            },
          },
          {
            title: t('integration.urgeable'),
            dataIndex: 'urgeable',
            width: 100,
            render: (value: boolean) =>
              value ? <Tag color="blue">{t('common.yes')}</Tag> : <Tag>{t('common.no')}</Tag>,
          },
          { title: t('integration.lastSyncedAt'), dataIndex: 'lastSyncedAt', width: 180 },
        ]}
      />
    </Space>
  );
}

/** 通知日志面板 */
function NotifyPanel() {
  const { t } = useI18n();
  const [rows, setRows] = useState<NotifyLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [scene, setScene] = useState<string | undefined>();
  const [sendStatus, setSendStatus] = useState<string | undefined>();
  const [keyPrefix, setKeyPrefix] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageNotifyLogs({
        scene,
        sendStatus,
        idempotencyKey: keyPrefix.trim() || undefined,
        current,
        size: 20,
      });
      setRows(page.records);
      setTotal(page.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('integration.loadNotifyFailed'));
    } finally {
      setLoading(false);
    }
  }, [scene, sendStatus, keyPrefix, current, t]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Space direction="vertical" size="middle" style={{ display: 'flex' }}>
      <Alert
        type="info"
        showIcon
        message={t('integration.notifyNotice')}
        description={t('integration.notifyNoticeDesc')}
      />
      <Space wrap>
        <Select
          allowClear
          placeholder={t('integration.scene')}
          style={{ width: 160 }}
          value={scene}
          onChange={(value) => {
            setScene(value);
            setCurrent(1);
          }}
          options={Object.entries(SCENE_LABEL_KEYS).map(([value, key]) => ({
            value,
            label: t(key),
          }))}
        />
        <Select
          allowClear
          placeholder={t('integration.sendStatus')}
          style={{ width: 160 }}
          value={sendStatus}
          onChange={(value) => {
            setSendStatus(value);
            setCurrent(1);
          }}
          options={Object.entries(SEND_STATUS).map(([value, item]) => ({
            value,
            label: t(item.labelKey),
          }))}
        />
        <Input
          allowClear
          placeholder={t('integration.keyPlaceholder')}
          style={{ width: 260 }}
          value={keyPrefix}
          onChange={(event) => {
            setKeyPrefix(event.target.value);
            setCurrent(1);
          }}
        />
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
      </Space>
      <Table<NotifyLogItem>
        rowKey="id"
        size="small"
        loading={loading}
        dataSource={rows}
        pagination={{
          current,
          pageSize: 20,
          total,
          showSizeChanger: false,
          onChange: (page) => setCurrent(page),
        }}
        columns={[
          {
            title: t('integration.sceneCol'),
            dataIndex: 'scene',
            width: 120,
            render: (value: string) =>
              SCENE_LABEL_KEYS[value] ? t(SCENE_LABEL_KEYS[value]) : value,
          },
          { title: t('integration.idempotencyKey'), dataIndex: 'idempotencyKey', width: 240 },
          { title: t('integration.recipient'), dataIndex: 'userId', width: 100 },
          { title: t('common.title'), dataIndex: 'title' },
          {
            title: t('common.status'),
            dataIndex: 'sendStatus',
            width: 120,
            render: (value: string) => {
              const tag = tagOf(SEND_STATUS, value, t);
              return <Tag color={tag.color}>{tag.label}</Tag>;
            },
          },
          { title: t('integration.failReason'), dataIndex: 'failReason', width: 200 },
          { title: t('integration.sentAt'), dataIndex: 'sentAt', width: 180 },
        ]}
      />
    </Space>
  );
}

/** 催办与冲突面板 */
function UrgePanel() {
  const { t } = useI18n();
  const [day, setDay] = useState<Dayjs | null>(null);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<UrgeRunResult | null>(null);
  const [classId, setClassId] = useState<number | null>(null);
  const [preview, setPreview] = useState<UrgeItem | null>(null);
  const [conflicts, setConflicts] = useState<ScheduleConflictItem[]>([]);

  const canManage = hasPermission('sys:lms:urge:manage');

  const onRun = async () => {
    setRunning(true);
    try {
      const data = await runUrge(day ? day.format('YYYY-MM-DD') : undefined);
      setResult(data);
      message.success(t('integration.urgeDone', { count: data.notified }));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('integration.urgeFailed'));
    } finally {
      setRunning(false);
    }
  };

  const onInspect = async () => {
    if (!classId) {
      message.warning(t('integration.classIdRequired'));
      return;
    }
    try {
      const [item, list] = await Promise.all([previewUrge(classId), leaveConflicts(classId)]);
      setPreview(item);
      setConflicts(list);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('integration.inspectFailed'));
    }
  };

  return (
    <Space direction="vertical" size="middle" style={{ display: 'flex' }}>
      <Alert
        type="info"
        showIcon
        message={t('integration.urgeNotice')}
        description={t('integration.urgeNoticeDesc')}
      />
      <Space wrap>
        <DatePicker
          value={day}
          onChange={(value) => setDay(value)}
          placeholder={t('integration.urgeDayPlaceholder')}
        />
        <Button type="primary" loading={running} disabled={!canManage} onClick={onRun}>
          {t('integration.runUrge')}
        </Button>
        <Input
          allowClear
          type="number"
          placeholder={t('integration.classIdPlaceholder')}
          style={{ width: 160 }}
          value={classId ?? ''}
          onChange={(event) => setClassId(event.target.value ? Number(event.target.value) : null)}
        />
        <Button disabled={!canManage} onClick={onInspect}>
          {t('integration.inspect')}
        </Button>
      </Space>

      {preview && (
        <Card
          size="small"
          title={t('integration.classCard', {
            code: preview.classCode ?? preview.classId,
            count: preview.pendingCount,
          })}
        >
          <Row gutter={16}>
            <Col span={4}>
              <Statistic title={t('integration.skippedOffboard')} value={preview.skippedOffboard} />
            </Col>
            <Col span={4}>
              <Statistic
                title={t('integration.skippedUnrecorded')}
                value={preview.skippedUnrecorded}
              />
            </Col>
            <Col span={8}>
              <Statistic
                title={t('integration.urgeableCount')}
                value={preview.pendingCount - preview.skippedOffboard - preview.skippedUnrecorded}
              />
            </Col>
          </Row>
          {preview.error && (
            <Alert type="warning" showIcon message={preview.error} style={{ marginTop: 12 }} />
          )}
        </Card>
      )}

      {conflicts.length > 0 && (
        <Card size="small" title={t('integration.conflictCard', { count: conflicts.length })}>
          <Table<ScheduleConflictItem>
            rowKey={(row) => `${row.sessionId}-${row.userId}`}
            size="small"
            pagination={false}
            dataSource={conflicts}
            columns={[
              { title: t('integration.session'), dataIndex: 'sessionTitle', width: 160 },
              { title: t('integration.startTime'), dataIndex: 'startTime', width: 180 },
              { title: t('integration.student'), dataIndex: 'username', width: 140 },
              { title: t('integration.leaveCode'), dataIndex: 'leaveCode', width: 160 },
              { title: t('integration.leaveType'), dataIndex: 'leaveType', width: 120 },
              {
                title: t('integration.leaveRange'),
                width: 200,
                render: (_value, row) => `${row.leaveStart ?? ''} ~ ${row.leaveEnd ?? ''}`,
              },
            ]}
          />
        </Card>
      )}

      {result && (
        <Card size="small" title={t('integration.resultCard', { day: result.day })}>
          <Row gutter={16} style={{ marginBottom: 12 }}>
            <Col span={4}>
              <Statistic title={t('integration.scannedClasses')} value={result.scannedClasses} />
            </Col>
            <Col span={4}>
              <Statistic title={t('integration.urgentClasses')} value={result.urgentClasses} />
            </Col>
            <Col span={4}>
              <Statistic title={t('integration.notified')} value={result.notified} />
            </Col>
            <Col span={4}>
              <Statistic title={t('integration.skippedOffboard')} value={result.skippedOffboard} />
            </Col>
            <Col span={4}>
              <Statistic
                title={t('integration.skippedUnrecorded')}
                value={result.skippedUnrecorded}
              />
            </Col>
            <Col span={4}>
              <Statistic title={t('integration.failedClasses')} value={result.failedClasses} />
            </Col>
          </Row>
          <Table<UrgeItem>
            rowKey="classId"
            size="small"
            pagination={false}
            dataSource={result.items}
            columns={[
              { title: t('integration.className'), dataIndex: 'className', width: 200 },
              { title: t('integration.pendingCount'), dataIndex: 'pendingCount', width: 100 },
              { title: t('integration.notifiedCol'), dataIndex: 'notified', width: 100 },
              { title: t('integration.offboardSkipCol'), dataIndex: 'skippedOffboard', width: 100 },
              { title: t('integration.unrecordedCol'), dataIndex: 'skippedUnrecorded', width: 100 },
              { title: t('integration.error'), dataIndex: 'error' },
            ]}
          />
        </Card>
      )}
    </Space>
  );
}

export default function IntegrationPage() {
  const { t } = useI18n();
  return (
    <div style={{ background: '#fff', padding: 16, borderRadius: 8 }}>
      <Tabs
        items={[
          { key: 'member', label: t('integration.tabMember'), children: <MemberPanel /> },
          { key: 'notify', label: t('integration.tabNotify'), children: <NotifyPanel /> },
          { key: 'urge', label: t('integration.tabUrge'), children: <UrgePanel /> },
        ]}
      />
    </div>
  );
}
