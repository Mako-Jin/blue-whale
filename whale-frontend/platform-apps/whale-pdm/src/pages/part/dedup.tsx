// 零件去重：归一化名称+材质+规格候选组，人工确认源件与保留件后合并
import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Card, Form, Input, Modal, Select, Space, Table, Tag, message } from 'antd';
import type { TableProps } from 'antd';
import {
  listDedupCandidates,
  mergeParts,
  type PartDedupGroup,
  type PartDedupItem,
} from '../../api/part';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

interface MergeForm {
  sourceId: string;
  targetId: string;
  remark?: string;
}

export default function PartDedup() {
  const { t } = useI18n();
  const [groups, setGroups] = useState<PartDedupGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [merging, setMerging] = useState(false);
  const [current, setCurrent] = useState<PartDedupGroup | null>(null);
  const [form] = Form.useForm<MergeForm>();
  const canMerge = hasPermission('sys:pdm:part:merge');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setGroups(await listDedupCandidates());
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('dedup.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  /**
   * 打开合并弹窗：默认取组内前两件作为源件与保留件
   *
   * @param group 候选组
   */
  const openMerge = (group: PartDedupGroup) => {
    setCurrent(group);
    form.setFieldsValue({
      sourceId: group.parts[0]?.id,
      targetId: group.parts[1]?.id,
      remark: '',
    });
  };

  /**
   * 提交合并
   */
  const submitMerge = async () => {
    const values = await form.validateFields();
    setMerging(true);
    try {
      const result = await mergeParts(values);
      message.success(
        t('dedup.merged', {
          rewritten: result.rewrittenLines,
          merged: result.mergedLines,
          skipped: result.skippedReleasedLines,
        }),
      );
      setCurrent(null);
      setRefreshKey((key) => key + 1);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('dedup.mergeFailed'));
    } finally {
      setMerging(false);
    }
  };

  /** 候选组内零件明细表头（标题现翻，故放在组件内） */
  const itemColumns: TableProps<PartDedupItem>['columns'] = [
    { title: t('part.code'), dataIndex: 'code', width: 160 },
    { title: t('part.name'), dataIndex: 'name' },
    { title: t('part.type'), dataIndex: 'partType', width: 110 },
    { title: t('part.uomLabel'), dataIndex: 'uom', width: 100 },
    { title: t('part.erpItemCode'), dataIndex: 'erpItemCode', width: 160 },
    {
      title: t('part.status'),
      dataIndex: 'status',
      width: 100,
      render: (status: string) => (
        <Tag color={status === 'ENABLED' ? 'green' : 'default'}>
          {t(status === 'ENABLED' ? 'part.statusEnabled' : 'part.statusDisabled')}
        </Tag>
      ),
    },
  ];

  const columns: TableProps<PartDedupGroup>['columns'] = [
    { title: t('part.name'), dataIndex: 'name' },
    {
      title: t('part.material'),
      dataIndex: 'material',
      width: 140,
      render: (value?: string) => value || '—',
    },
    {
      title: t('part.spec'),
      dataIndex: 'spec',
      width: 180,
      render: (value?: string) => value || '—',
    },
    {
      title: t('dedup.candidateCount'),
      dataIndex: 'count',
      width: 100,
      render: (count: number) => <Tag color="orange">{count}</Tag>,
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 120,
      render: (_, group) =>
        canMerge ? (
          <Button type="link" onClick={() => openMerge(group)}>
            {t('dedup.merge')}
          </Button>
        ) : null,
    },
  ];

  const options = (current?.parts ?? []).map((part) => ({
    value: part.id,
    label: `${part.code} ${part.name}`,
  }));

  return (
    <Card
      title={t('dedup.title')}
      extra={
        <Space>
          <Button onClick={() => setRefreshKey((key) => key + 1)} loading={loading}>
            {t('common.refresh')}
          </Button>
        </Space>
      }
    >
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message={t('dedup.alert')}
      />
      <Table<PartDedupGroup>
        rowKey="dedupKey"
        loading={loading}
        columns={columns}
        dataSource={groups}
        pagination={false}
        locale={{ emptyText: t('dedup.empty') }}
        expandable={{
          expandedRowRender: (group) => (
            <Table<PartDedupItem>
              rowKey="id"
              size="small"
              columns={itemColumns}
              dataSource={group.parts}
              pagination={false}
            />
          ),
        }}
      />

      <Modal
        title={t('dedup.modalTitle')}
        open={current !== null}
        onOk={() => void submitMerge()}
        onCancel={() => setCurrent(null)}
        confirmLoading={merging}
        okText={t('dedup.confirmMerge')}
        destroyOnHidden
      >
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={t('dedup.mergeNote')}
        />
        <Form form={form} layout="vertical">
          <Form.Item
            name="sourceId"
            label={t('dedup.sourcePart')}
            rules={[{ required: true, message: t('dedup.sourceRequired') }]}
          >
            <Select options={options} placeholder={t('dedup.sourcePlaceholder')} />
          </Form.Item>
          <Form.Item
            name="targetId"
            label={t('dedup.targetPart')}
            rules={[
              { required: true, message: t('dedup.targetRequired') },
              ({ getFieldValue }) => ({
                validator(_, value: string) {
                  return value === getFieldValue('sourceId')
                    ? Promise.reject(new Error(t('dedup.samePart')))
                    : Promise.resolve();
                },
              }),
            ]}
          >
            <Select options={options} placeholder={t('dedup.targetPlaceholder')} />
          </Form.Item>
          <Form.Item name="remark" label={t('dedup.remark')}>
            <Input.TextArea
              rows={2}
              maxLength={200}
              showCount
              placeholder={t('dedup.remarkPlaceholder')}
            />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
