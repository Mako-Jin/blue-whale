// 页面级业务操作 hook：发布/审批、导入导出、复制、模板、归档、删除、收藏

import type { EntityId } from '@bluewhale/whale-common-tools';
import { App } from 'antd';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { Editor, JSONContent } from '@tiptap/react';
import { pageApi } from '../../api/page';
import { starApi } from '../../api/star';
import { templateApi } from '../../api/template';
import { downloadBlob, transferApi, type ExportFormat } from '../../api/transfer';
import type { DocJson, DocPage } from '../../api/types';
import { tt } from '../../i18n/t';

/** 页面操作 hook 选项 */
interface UseDocPageActionsOptions {
  pageId: EntityId;
  page: DocPage | null;
  approvalEnabled: boolean;
  /** 保存当前页面（发布/归档/导出前先落盘本地修改） */
  save: (force?: boolean) => Promise<boolean>;
  reload: () => Promise<void>;
  dirtyRef: MutableRefObject<boolean>;
  revisionRef: MutableRefObject<number>;
  treeChangeRef: MutableRefObject<() => void>;
  detachCollab: (captureContent: boolean) => boolean;
  collabEditorRef: MutableRefObject<Editor | null>;
  contentRef: MutableRefObject<JSONContent | null>;
  pageRef: MutableRefObject<DocPage | null>;
  setPage: Dispatch<SetStateAction<DocPage | null>>;
  setConflictOpen: Dispatch<SetStateAction<boolean>>;
  /** 导入文件选择框 */
  importInputRef: MutableRefObject<HTMLInputElement | null>;
  /** 页面删除后的回调，用于清理当前选中项 */
  onDeleted?: () => void;
}

/** 页面级操作动作集合（发布、导入导出、复制、模板、归档、删除、收藏） */
export function useDocPageActions({
  pageId,
  page,
  approvalEnabled,
  save,
  reload,
  dirtyRef,
  revisionRef,
  treeChangeRef,
  detachCollab,
  collabEditorRef,
  contentRef,
  pageRef,
  setPage,
  setConflictOpen,
  importInputRef,
  onDeleted,
}: UseDocPageActionsOptions) {
  const { message, modal } = App.useApp();

  const publish = () => {
    if (!page) {
      return;
    }
    modal.confirm({
      title: approvalEnabled
        ? tt('editor.publishConfirmApprovalTitle')
        : tt('editor.publishConfirmTitle'),
      content: approvalEnabled
        ? tt('editor.publishConfirmApprovalContent')
        : tt('editor.publishConfirmContent'),
      okText: approvalEnabled ? tt('editor.submitApproval') : tt('editor.publish'),
      onOk: async () => {
        if (dirtyRef.current && !(await save(true))) {
          return;
        }
        if (approvalEnabled) {
          await pageApi.submitApproval(page.id);
          message.success(tt('editor.approvalSubmitted'));
        } else {
          await pageApi.publish(page.id);
          message.success(tt('editor.published'));
        }
        await reload();
        treeChangeRef.current();
      },
    });
  };

  /** 导出当前页面为 Markdown / HTML */
  const exportCurrent = async (format: ExportFormat) => {
    if (!page) {
      return;
    }
    try {
      if (dirtyRef.current && !(await save(true))) {
        return;
      }
      const blob = await transferApi.exportPage(page.id, format);
      downloadBlob(blob, `${page.slug || `doc-${page.id}`}.${format}`);
      message.success(tt('editor.exported'));
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  /** 导入 Markdown / HTML 覆盖正文 */
  const handleImportFile = async (file: File) => {
    if (!page) {
      return;
    }
    modal.confirm({
      title: tt('editor.importConfirmTitle'),
      content: tt('editor.importConfirmContent', { file: file.name }),
      okText: tt('editor.import'),
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          detachCollab(false);
          const result = await transferApi.importPage(page.id, file);
          message.success(tt('editor.imported', { revision: result.revision }));
          await reload();
          treeChangeRef.current();
        } catch (error) {
          message.error((error as Error).message);
        }
      },
    });
  };

  /** 复制当前页面（含子页面） */
  const duplicatePage = () => {
    if (!page) {
      return;
    }
    modal.confirm({
      title: tt('editor.duplicateConfirmTitle'),
      content: tt('editor.duplicateConfirmContent'),
      okText: tt('editor.copy'),
      onOk: async () => {
        try {
          await pageApi.duplicate(page.id, {
            spaceId: page.spaceId,
            parentId: page.parentId,
            includeChildren: true,
          });
          message.success(tt('editor.duplicated'));
          treeChangeRef.current();
        } catch (error) {
          message.error((error as Error).message);
        }
      },
    });
  };

  /** 将当前正文保存为模板 */
  const saveAsTemplate = async () => {
    if (!page) {
      return;
    }
    const name = window.prompt(tt('editor.templateNamePrompt'), page.title);
    if (!name || !name.trim()) {
      return;
    }
    try {
      const collab = collabEditorRef.current;
      const contentJson =
        collab && !collab.isDestroyed
          ? (collab.getJSON() as DocJson)
          : (contentRef.current as DocJson);
      await templateApi.create({
        spaceId: page.spaceId,
        name: name.trim(),
        description: tt('editor.templateDescription', { title: page.title }),
        pageType: 'PAGE',
        icon: page.icon ?? undefined,
        contentJson,
      });
      message.success(tt('editor.templateSaved'));
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const archive = () => {
    if (!page) {
      return;
    }
    modal.confirm({
      title: tt('editor.archiveConfirmTitle'),
      content: tt('editor.archiveConfirmContent'),
      okText: tt('editor.archive'),
      okButtonProps: { danger: true },
      onOk: async () => {
        if (dirtyRef.current && !(await save(true))) {
          return;
        }
        await pageApi.archive(page.id);
        detachCollab(false);
        message.success(tt('editor.archived'));
        await reload();
        treeChangeRef.current();
      },
    });
  };

  const restore = async () => {
    if (!page) {
      return;
    }
    await pageApi.restore(page.id);
    message.success(tt('editor.unarchived'));
    await reload();
    treeChangeRef.current();
  };

  const removePage = () => {
    if (!page) {
      return;
    }
    modal.confirm({
      title: tt('editor.deleteConfirmTitle', { title: page.title }),
      content: tt('editor.deleteConfirmContent'),
      okText: tt('editor.deleteConfirmOk'),
      okButtonProps: { danger: true },
      onOk: async () => {
        detachCollab(false);
        await pageApi.remove(page.id);
        message.success(tt('editor.deleted'));
        treeChangeRef.current();
        onDeleted?.();
      },
    });
  };

  const toggleStar = async () => {
    if (!page) {
      return;
    }
    try {
      const result = await starApi.toggle(page.id);
      const updated = { ...page, starred: result.starred };
      pageRef.current = updated;
      setPage(updated);
      message.success(result.starred ? tt('editor.starred') : tt('editor.unstarred'));
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const loadLatest = async () => {
    setConflictOpen(false);
    await reload();
  };

  const overwrite = async () => {
    setConflictOpen(false);
    try {
      const latest = await pageApi.detail(pageId);
      revisionRef.current = latest.revision;
      await save(true);
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  /** 触发导入文件选择 */
  const triggerImport = () => {
    importInputRef.current?.click();
  };

  return {
    publish,
    exportCurrent,
    handleImportFile,
    duplicatePage,
    saveAsTemplate,
    archive,
    restore,
    removePage,
    toggleStar,
    loadLatest,
    overwrite,
    triggerImport,
  };
}
