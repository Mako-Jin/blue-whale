// 2D 工作台入口地址（3D 内「返回工作台」使用）
//
// - 生产（同域反代）：默认 /
// - 开发：直连 whale-platform 8000
// - 可用 VITE_PLATFORM_URL 覆盖为完整地址

/** 2D 工作台地址（始终以 / 结尾） */
export function platformEntryUrl(): string {
  const configured = import.meta.env.VITE_PLATFORM_URL?.trim();
  const base = configured || (import.meta.env.DEV ? '//localhost:8000' : '/');
  return base.endsWith('/') ? base : `${base}/`;
}
