// 定义元信息栏：code / name 受控输入 + 已保存 ID（或「未保存」标记）。

import { Input, Space, Tag, Typography } from 'antd';
import type { Id } from '../../../api/workflow';
import { useI18n } from '../../../i18n';

interface DefinitionMetaProps {
  code: string;
  name: string;
  onCodeChange: (value: string) => void;
  onNameChange: (value: string) => void;
  definitionId: Id | null;
}

export default function DefinitionMeta({
  code,
  name,
  onCodeChange,
  onNameChange,
  definitionId,
}: DefinitionMetaProps) {
  const { t } = useI18n();
  return (
    <Space style={{ marginBottom: 8 }} wrap>
      <Input
        addonBefore="code"
        style={{ width: 240 }}
        placeholder={t('common.processCode')}
        value={code}
        onChange={(event) => onCodeChange(event.target.value)}
      />
      <Input
        addonBefore="name"
        style={{ width: 280 }}
        placeholder={t('common.processName')}
        value={name}
        onChange={(event) => onNameChange(event.target.value)}
      />
      {definitionId ? (
        <Typography.Text type="secondary">
          {t('designer.idLabel', { id: definitionId })}
        </Typography.Text>
      ) : (
        <Tag color="orange">{t('designer.unsaved')}</Tag>
      )}
    </Space>
  );
}
