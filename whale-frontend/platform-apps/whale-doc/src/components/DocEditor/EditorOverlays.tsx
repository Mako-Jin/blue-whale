// 编辑器覆盖层视图：信息面板、保存冲突弹窗、导入文件选择与共享/权限/AI 抽屉

import type { MutableRefObject } from 'react';
import { Button, Modal, Typography } from 'antd';
import type { DocPage } from '../../api/types';
import { useI18n } from '../../i18n';
import DocAclDrawer from '../DocAclDrawer';
import DocAiDrawer from '../DocAiDrawer';
import InfoPanel from '../InfoPanel';
import ShareDrawer from '../ShareDrawer';

const { Text } = Typography;

/** 覆盖层视图属性 */
interface EditorOverlaysProps {
  page: DocPage;
  infoOpen: boolean;
  onInfoClose: () => void;
  onReload: () => Promise<void>;
  onTreeChange: () => void;
  conflictOpen: boolean;
  onConflictClose: () => void;
  onLoadLatest: () => void;
  onOverwrite: () => void;
  importInputRef: MutableRefObject<HTMLInputElement | null>;
  onImportFile: (file: File) => void;
  shareOpen: boolean;
  onShareClose: () => void;
  aclOpen: boolean;
  onAclClose: () => void;
  onAclUpdated: () => void;
  aiOpen: boolean;
  onAiClose: () => void;
}

/** 编辑器覆盖层：信息面板 + 冲突弹窗 + 导入输入 + 抽屉集合 */
export default function EditorOverlays({
  page,
  infoOpen,
  onInfoClose,
  onReload,
  onTreeChange,
  conflictOpen,
  onConflictClose,
  onLoadLatest,
  onOverwrite,
  importInputRef,
  onImportFile,
  shareOpen,
  onShareClose,
  aclOpen,
  onAclClose,
  onAclUpdated,
  aiOpen,
  onAiClose,
}: EditorOverlaysProps) {
  const { t } = useI18n();
  return (
    <>
      <InfoPanel
        open={infoOpen}
        page={page}
        onClose={onInfoClose}
        onReload={onReload}
        onTreeChange={onTreeChange}
      />

      <Modal
        open={conflictOpen}
        title={t('editor.conflictTitle')}
        closable={false}
        maskClosable={false}
        footer={[
          <Button key="later" onClick={onConflictClose}>
            {t('editor.conflictLater')}
          </Button>,
          <Button key="latest" onClick={onLoadLatest}>
            {t('editor.conflictLoadLatest')}
          </Button>,
          <Button key="overwrite" type="primary" danger onClick={onOverwrite}>
            {t('editor.conflictOverwrite')}
          </Button>,
        ]}
      >
        <Text>{t('editor.conflictHint')}</Text>
      </Modal>

      <input
        ref={importInputRef}
        type="file"
        accept=".md,.markdown,.txt,.html,.htm"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) {
            onImportFile(file);
          }
        }}
      />

      <ShareDrawer pageId={page.id} open={shareOpen} onClose={onShareClose} />
      <DocAclDrawer
        pageId={page.id}
        pageTitle={page.title}
        open={aclOpen}
        onClose={onAclClose}
        onUpdated={onAclUpdated}
      />
      <DocAiDrawer open={aiOpen} onClose={onAiClose} pageTitle={page.title} />
    </>
  );
}
