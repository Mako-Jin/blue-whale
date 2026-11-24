// BPMN 2.0 导入弹窗：code / name 默认取当前定义元信息，提交后跳转到新定义。

import { App, Input, Modal, Space } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { workflowApi, type Id } from '../../../api/workflow';
import { useI18n } from '../../../i18n';
import { toMessage } from '../errors';

interface BpmnImportModalProps {
  open: boolean;
  /** 打开时预填的流程编码 */
  defaultCode: string;
  /** 打开时预填的流程名称 */
  defaultName: string;
  onClose: () => void;
  onImported: (id: Id) => void;
}

export default function BpmnImportModal({
  open,
  defaultCode,
  defaultName,
  onClose,
  onImported,
}: BpmnImportModalProps) {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [xml, setXml] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // 只在打开时预填 code / name（打开期间页面元信息变化不覆盖用户输入）
  const defaultsRef = useRef({ code: defaultCode, name: defaultName });
  useEffect(() => {
    defaultsRef.current = { code: defaultCode, name: defaultName };
  });
  useEffect(() => {
    if (open) {
      setCode(defaultsRef.current.code);
      setName(defaultsRef.current.name);
      setXml('');
    }
  }, [open]);

  const handleImport = async () => {
    if (!code.trim() || !name.trim()) {
      message.warning(t('runtime.fillCodeAndName'));
      return;
    }
    if (!xml.trim()) {
      message.warning(t('runtime.fillBpmnXml'));
      return;
    }
    setSubmitting(true);
    try {
      const created = await workflowApi.definitionBpmnImport({
        code: code.trim(),
        name: name.trim(),
        bpmnXml: xml,
      });
      message.success(t('runtime.bpmnImported'));
      onClose();
      if (created?.id) {
        onImported(created.id);
      }
    } catch (error) {
      message.error(toMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={t('panels.bpmnTitle')}
      open={open}
      width={720}
      okText={t('panels.importShort')}
      confirmLoading={submitting}
      onOk={() => void handleImport()}
      onCancel={onClose}
    >
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        <Input
          addonBefore="code"
          placeholder={t('common.processCode')}
          value={code}
          onChange={(event) => setCode(event.target.value)}
        />
        <Input
          addonBefore="name"
          placeholder={t('common.processName')}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Input.TextArea
          rows={12}
          placeholder={t('definition.pasteXml')}
          value={xml}
          onChange={(event) => setXml(event.target.value)}
        />
      </Space>
    </Modal>
  );
}
