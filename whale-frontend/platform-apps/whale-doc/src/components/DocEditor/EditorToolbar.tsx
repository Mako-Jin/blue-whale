// 编辑器工具栏：撤销/重做、标题、行内格式、列表、引用、链接与图片

import { Button, Divider, Space, Tooltip } from 'antd';
import {
  BoldOutlined,
  CodeOutlined,
  DeleteOutlined,
  ItalicOutlined,
  LinkOutlined,
  OrderedListOutlined,
  PictureOutlined,
  RedoOutlined,
  StrikethroughOutlined,
  UnderlineOutlined,
  UndoOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import type { Editor } from '@tiptap/react';
import { useI18n } from '../../i18n';

/** 编辑器工具栏 */
export default function EditorToolbar({ editor }: { editor: Editor | null }) {
  const { t } = useI18n();
  if (!editor) {
    return null;
  }
  const setLink = () => {
    const previous = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt(t('editor.linkPrompt'), previous ?? 'https://');
    if (url === null) {
      return;
    }
    if (!url) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
  };
  const setImage = () => {
    const url = window.prompt(t('editor.imagePrompt'));
    if (url) {
      editor.chain().focus().setImage({ src: url }).run();
    }
  };
  return (
    <Space wrap size={2} className="doc-editor-toolbar">
      <Tooltip title={t('editor.undo')}>
        <Button
          size="small"
          type="text"
          icon={<UndoOutlined />}
          disabled={!editor.can().undo()}
          aria-label={t('editor.undo')}
          onClick={() => editor.chain().focus().undo().run()}
        />
      </Tooltip>
      <Tooltip title={t('editor.redo')}>
        <Button
          size="small"
          type="text"
          icon={<RedoOutlined />}
          disabled={!editor.can().redo()}
          aria-label={t('editor.redo')}
          onClick={() => editor.chain().focus().redo().run()}
        />
      </Tooltip>
      <Divider type="vertical" />
      <Button
        size="small"
        type={editor.isActive('heading', { level: 1 }) ? 'primary' : 'text'}
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
      >
        H1
      </Button>
      <Button
        size="small"
        type={editor.isActive('heading', { level: 2 }) ? 'primary' : 'text'}
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
      >
        H2
      </Button>
      <Button
        size="small"
        type={editor.isActive('heading', { level: 3 }) ? 'primary' : 'text'}
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
      >
        H3
      </Button>
      <Divider type="vertical" />
      <Button
        size="small"
        type={editor.isActive('bold') ? 'primary' : 'text'}
        icon={<BoldOutlined />}
        aria-label={t('editor.bold')}
        onClick={() => editor.chain().focus().toggleBold().run()}
      />
      <Button
        size="small"
        type={editor.isActive('italic') ? 'primary' : 'text'}
        icon={<ItalicOutlined />}
        aria-label={t('editor.italic')}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      />
      <Button
        size="small"
        type={editor.isActive('underline') ? 'primary' : 'text'}
        icon={<UnderlineOutlined />}
        aria-label={t('editor.underline')}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      />
      <Button
        size="small"
        type={editor.isActive('strike') ? 'primary' : 'text'}
        icon={<StrikethroughOutlined />}
        aria-label={t('editor.strike')}
        onClick={() => editor.chain().focus().toggleStrike().run()}
      />
      <Divider type="vertical" />
      <Button
        size="small"
        type={editor.isActive('bulletList') ? 'primary' : 'text'}
        icon={<UnorderedListOutlined />}
        aria-label={t('editor.bulletList')}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      />
      <Button
        size="small"
        type={editor.isActive('orderedList') ? 'primary' : 'text'}
        icon={<OrderedListOutlined />}
        aria-label={t('editor.orderedList')}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      />
      <Button
        size="small"
        type={editor.isActive('blockquote') ? 'primary' : 'text'}
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
      >
        {t('editor.quote')}
      </Button>
      <Button
        size="small"
        type={editor.isActive('codeBlock') ? 'primary' : 'text'}
        icon={<CodeOutlined />}
        aria-label={t('editor.codeBlock')}
        onClick={() => editor.chain().focus().toggleCodeBlock().run()}
      />
      <Divider type="vertical" />
      <Button
        size="small"
        type={editor.isActive('link') ? 'primary' : 'text'}
        icon={<LinkOutlined />}
        aria-label={t('editor.link')}
        onClick={setLink}
      />
      <Button
        size="small"
        type="text"
        icon={<PictureOutlined />}
        aria-label={t('editor.image')}
        onClick={setImage}
      />
      <Button
        size="small"
        type="text"
        icon={<UnorderedListOutlined />}
        aria-label={t('editor.horizontalRule')}
        onClick={() => editor.chain().focus().setHorizontalRule().run()}
      />
      <Button
        size="small"
        type="text"
        icon={<DeleteOutlined />}
        danger
        aria-label={t('editor.clearFormat')}
        onClick={() => editor.chain().focus().clearNodes().run()}
      />
    </Space>
  );
}
