// 雪花 ID 工具：后端 Long 一律以字符串序列化（>2^53），前端禁止对实体 ID 做 Number() 数值化
// （会静默丢精度 → 详情 404 / 选错对象）。路由参数与表单/选项里的 ID 一律保持原字符串。

/** 实体 ID：后端返回 string（雪花），少数场景（新建未落库、测试桩）可能是 number */
export type EntityId = string | number;

/**
 * 校验路由/查询参数中的实体 ID（纯数字且非全零）：
 * 合法时原样返回字符串（不转 number，避免丢精度），否则返回 null。
 */
export function parseEntityId(raw: string | undefined | null): string | null {
  const id = raw?.trim() ?? '';
  if (!/^\d+$/.test(id) || /^0+$/.test(id)) {
    return null;
  }
  return id;
}

/**
 * 把实体 ID 转成用于请求/表单的字符串；空值返回 undefined。
 * 仅做 String() 透传（对已是字符串的 ID 无副作用），不经过 Number。
 */
export function toEntityIdString(value: EntityId | null | undefined): string | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }
  const id = String(value).trim();
  return id === '' ? undefined : id;
}
