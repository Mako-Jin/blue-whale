// 流程定义页的弹窗：新建 / 编辑 / 校验结果 / BPMN 导入。

import {
  Button,
  Descriptions,
  Form,
  Input,
  Modal,
  Space,
  Table,
  Tag,
  Typography,
  Upload,
  type TableProps,
} from 'antd';
import type { ValidationIssue } from '../../api/workflow';
import { useI18n } from '../../i18n';
import type { BpmnFormValues, CreateFormValues, EditFormValues, IssueRow } from './constants';
import type { DefinitionListController } from './useDefinitionList';

const { Paragraph, Text } = Typography;

interface DefinitionDialogsProps {
  controller: DefinitionListController;
}

export default function DefinitionDialogs({ controller }: DefinitionDialogsProps) {
  const {
    createOpen,
    submitting,
    createForm,
    closeCreate,
    handleCreate,
    editing,
    editForm,
    closeEdit,
    handleUpdate,
    validateOpen,
    validating,
    validateResult,
    issueRows,
    closeValidate,
    bpmnOpen,
    bpmnSubmitting,
    bpmnForm,
    closeBpmn,
    handleBpmnFile,
    handleBpmnImport,
  } = controller;
  const { t } = useI18n();

  const issueColumns: TableProps<IssueRow>['columns'] = [
    {
      title: t('definition.level'),
      dataIndex: 'level',
      width: 100,
      render: (level: ValidationIssue['level']) =>
        level === 'ERROR' ? (
          <Tag color="red">{t('definition.error')}</Tag>
        ) : (
          <Tag color="orange">{t('definition.warning')}</Tag>
        ),
    },
    { title: t('definition.validateCode'), dataIndex: 'code', width: 240 },
    { title: t('definition.description'), dataIndex: 'message' },
    {
      title: t('definition.reference'),
      dataIndex: 'refKey',
      width: 140,
      render: (refKey: string | null | undefined) => refKey ?? '-',
    },
  ];

  return (
    <>
      <Modal
        open={createOpen}
        title={t('definition.createTitle')}
        destroyOnClose
        confirmLoading={submitting}
        onOk={() => void handleCreate()}
        onCancel={closeCreate}
      >
        <Form<CreateFormValues> form={createForm} layout="vertical">
          <Form.Item
            name="code"
            label={t('common.processCode')}
            rules={[{ required: true, message: t('common.enterProcessCode') }]}
          >
            <Input placeholder={t('common.codeExample')} />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('common.processName')}
            rules={[{ required: true, message: t('common.enterProcessName') }]}
          >
            <Input placeholder={t('common.nameExample')} />
          </Form.Item>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            {t('definition.createHint')}
          </Paragraph>
        </Form>
      </Modal>

      <Modal
        open={editing !== null}
        title={t('definition.editTitle')}
        destroyOnClose
        confirmLoading={submitting}
        onOk={() => void handleUpdate()}
        onCancel={closeEdit}
      >
        <Form<EditFormValues> form={editForm} layout="vertical">
          <Form.Item
            name="code"
            label={t('common.processCode')}
            rules={[{ required: true, message: t('common.enterProcessCode') }]}
          >
            <Input placeholder={t('common.codeExample')} />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('common.processName')}
            rules={[{ required: true, message: t('common.enterProcessName') }]}
          >
            <Input placeholder={t('common.nameExample')} />
          </Form.Item>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            {t('definition.editHint')}
          </Paragraph>
        </Form>
      </Modal>

      <Modal
        open={validateOpen}
        title={t('definition.validateTitle')}
        loading={validating}
        footer={<Button onClick={closeValidate}>{t('common.close')}</Button>}
        width={720}
        onCancel={closeValidate}
      >
        {validateResult ? (
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <Descriptions column={2} size="small" bordered>
              <Descriptions.Item label={t('definition.validLabel')}>
                {validateResult.valid ? (
                  <Tag color="green">{t('definition.valid')}</Tag>
                ) : (
                  <Tag color="red">{t('definition.invalid')}</Tag>
                )}
              </Descriptions.Item>
              <Descriptions.Item label={t('definition.mode')}>
                {validateResult.mode}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.nodeCount')}>
                {validateResult.nodeCount}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.flowCount')}>
                {validateResult.flowCount}
              </Descriptions.Item>
            </Descriptions>
            {issueRows.length === 0 ? (
              <Text type="secondary">{t('definition.noIssues')}</Text>
            ) : (
              <Table<IssueRow>
                rowKey="rowKey"
                size="small"
                columns={issueColumns}
                dataSource={issueRows}
                pagination={false}
              />
            )}
          </Space>
        ) : (
          <Text type="secondary">{t('definition.validating')}</Text>
        )}
      </Modal>

      <Modal
        open={bpmnOpen}
        title={t('panels.bpmnTitle')}
        destroyOnClose
        confirmLoading={bpmnSubmitting}
        onOk={() => void handleBpmnImport()}
        onCancel={closeBpmn}
      >
        <Form<BpmnFormValues> form={bpmnForm} layout="vertical">
          <Form.Item
            name="code"
            label={t('common.processCode')}
            rules={[{ required: true, message: t('common.enterProcessCode') }]}
          >
            <Input placeholder={t('common.codeExample')} />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('common.processName')}
            rules={[{ required: true, message: t('common.enterProcessName') }]}
          >
            <Input placeholder={t('common.nameExample')} />
          </Form.Item>
          <Form.Item label={t('definition.bpmnFile')}>
            <Upload accept=".bpmn,.xml" showUploadList={false} beforeUpload={handleBpmnFile}>
              <Button>{t('definition.chooseFile')}</Button>
            </Upload>
          </Form.Item>
          <Form.Item
            name="bpmnXml"
            label="BPMN XML"
            rules={[{ required: true, message: t('definition.pasteXmlRequired') }]}
          >
            <Input.TextArea rows={8} placeholder={t('definition.pasteXml')} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
