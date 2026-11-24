// 枚举选项表：值 → 词条键。
// 只存键不存文案——带中文 label 的模块级常量在切换语言后会冻在首屏语言，
// 页面必须在组件体里用 t(key) 现翻。

import type { MessageKey } from '../i18n/messages';

/** 一个「值 + 词条键」的选项 */
export interface KeyOption<T extends string> {
  value: T;
  key: MessageKey;
}

/** 歌曲语言选项 */
export const LANGUAGE_OPTIONS: ReadonlyArray<KeyOption<string>> = [
  { value: 'ZH', key: 'enum.language.ZH' },
  { value: 'EN', key: 'enum.language.EN' },
  { value: 'JA', key: 'enum.language.JA' },
  { value: 'OTHER', key: 'enum.language.OTHER' },
];

/** 歌曲可见性选项（筛选与行内标签） */
export const SONG_VISIBILITY_OPTIONS: ReadonlyArray<KeyOption<'PUBLIC' | 'PRIVATE'>> = [
  { value: 'PUBLIC', key: 'enum.songVisibility.PUBLIC' },
  { value: 'PRIVATE', key: 'enum.songVisibility.PRIVATE' },
];

/** 歌单可见性选项（新建 / 编辑弹窗，带说明） */
export const PLAYLIST_VISIBILITY_OPTIONS: ReadonlyArray<KeyOption<'PUBLIC' | 'PRIVATE'>> = [
  { value: 'PUBLIC', key: 'enum.playlistVisibilityLong.PUBLIC' },
  { value: 'PRIVATE', key: 'enum.playlistVisibilityLong.PRIVATE' },
];

/** 歌曲编辑弹窗的可见性选项（与上传页口径一致） */
export const SONG_VISIBILITY_EDIT_OPTIONS: ReadonlyArray<KeyOption<'PUBLIC' | 'PRIVATE'>> = [
  { value: 'PUBLIC', key: 'mine.visibilityPublic' },
  { value: 'PRIVATE', key: 'mine.visibilityPrivate' },
];
