/**
 * 浏览器标签页标题跟随语言。
 *
 * <p>子应用有两套运行方式，标题的口径完全不同：</p>
 * <ul>
 *   <li><b>嵌进基座</b>（qiankun）：整页只有一个标签标题，由基座负责。子应用去写
 *       {@code document.title} 会把基座与所有其他子应用的标题一起改掉——表现为
 *       "进了邮箱，后台标签变成「邮箱」再也没变回来"。所以这里什么都不做。</li>
 *   <li><b>独立运行</b>（直接开子应用端口调试 / 单独部署）：标题归自己，必须跟着
 *       语言切换，否则英文界面标签还是中文。</li>
 * </ul>
 *
 * <p>把这段判定收在共享包里，是因为它**没法靠肉眼发现**：嵌进基座时标题就是错的，
 * 但界面完全正常，只有在两个应用之间来回切才看得到。</p>
 */

import { subscribeLanguage } from './language';

type QiankunHost = { __POWERED_BY_QIANKUN__?: boolean };

/**
 * 绑定标签页标题：独立运行时立即生效并跟随语言，嵌入基座时不做任何事。
 *
 * @param getTitle 现读当前语言的标题（每次切换都会重新调用）
 * @returns 解绑函数（独立运行时才真正需要调用）
 */
export function bindDocumentTitle(getTitle: () => string): () => void {
  const hosted = Boolean((window as unknown as QiankunHost).__POWERED_BY_QIANKUN__);
  if (hosted) {
    // 嵌入基座：标题由基座持有，子应用必须放手
    return () => undefined;
  }
  const apply = () => {
    document.title = getTitle();
  };
  apply();
  return subscribeLanguage(apply);
}
