// 非组件场景的翻译出口：API 层抛错、SSE 回调里用 t 会把 hook 的订阅带进
// useCallback / useEffect 的依赖数组，重建回调、重跑副作用（重跑 effect = 会话被重新拉一次）。
//
// 约定：
// - 界面上持续显示的文案走 useI18n().t（订阅语言变化，切换即时生效）
// - 用户操作后弹一次的提示走这里的 tt（调用时现读语言）

import { createTranslator } from '@bluewhale/whale-common-i18n';

import { dictionary } from './messages';

/** 按当前界面语言翻译一条文案（现读，不订阅） */
export const tt = createTranslator(dictionary);
