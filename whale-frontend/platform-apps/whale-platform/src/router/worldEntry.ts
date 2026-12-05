// 蓝鲸城 3D 独立入口地址
//
// 3D 已从 qiankun 子应用拆为独立应用：
// - 生产（同域反代）：默认 /world/
// - 开发：直连 8124 dev server
// - 可用 VITE_SUBAPP_ENTRY_WORLD 覆盖为完整地址（独立域名/端口）

/** 3D 入口地址（始终以 / 结尾） */
export function worldEntryUrl(): string {
  const configured = import.meta.env.VITE_SUBAPP_ENTRY_WORLD?.trim();
  const base = configured || (import.meta.env.DEV ? '//localhost:8124' : '/world');
  return base.endsWith('/') ? base : `${base}/`;
}
