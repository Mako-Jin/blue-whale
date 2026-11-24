// 设计器顶栏：撤销 / 重做、保存 / 校验、分组 / 版本、模拟 / BPMN 导入导出、返回列表。
// 纯展示组件：按钮可用性由页面状态决定，点击回调上抛。

import { Button, Space, Tooltip } from 'antd';
import { useI18n } from '../../../i18n';

interface DesignerToolbarProps {
  canUndo: boolean;
  canRedo: boolean;
  /** 保存中 */
  saving: boolean;
  /** 校验中 */
  validating: boolean;
  /** 已保存（有定义 id）才允许导出 BPMN / 版本管理 */
  saved: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
  onValidate: () => void;
  onOpenGroup: () => void;
  onOpenVersions: () => void;
  onOpenSimulate: () => void;
  onOpenBpmnImport: () => void;
  onExportBpmn: () => void;
  onBack: () => void;
}

export default function DesignerToolbar({
  canUndo,
  canRedo,
  saving,
  validating,
  saved,
  onUndo,
  onRedo,
  onSave,
  onValidate,
  onOpenGroup,
  onOpenVersions,
  onOpenSimulate,
  onOpenBpmnImport,
  onExportBpmn,
  onBack,
}: DesignerToolbarProps) {
  const { t } = useI18n();
  return (
    <Space wrap>
      <Tooltip title={t('designer.undoTip')}>
        <Button disabled={!canUndo} onClick={onUndo}>
          {t('designer.undo')}
        </Button>
      </Tooltip>
      <Tooltip title={t('designer.redoTip')}>
        <Button disabled={!canRedo} onClick={onRedo}>
          {t('designer.redo')}
        </Button>
      </Tooltip>
      <Button type="primary" loading={saving} onClick={onSave}>
        {t('common.save')}
      </Button>
      <Button loading={validating} onClick={onValidate}>
        {t('definition.validate')}
      </Button>
      <Button onClick={onOpenGroup}>{t('designer.groupAction')}</Button>
      <Button disabled={!saved} onClick={onOpenVersions}>
        {t('designer.versions')}
      </Button>
      <Button onClick={onOpenSimulate}>{t('designer.simulate')}</Button>
      <Button onClick={onOpenBpmnImport}>{t('definition.importBpmn')}</Button>
      <Button disabled={!saved} onClick={onExportBpmn}>
        {t('definition.exportBpmn')}
      </Button>
      <Button onClick={onBack}>{t('designer.backToList')}</Button>
    </Space>
  );
}
