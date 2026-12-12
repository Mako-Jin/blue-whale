/**
 * 内景布局：schema + TS 类型 + 运行时校验（P0.3）。
 *
 * <p>「加一座殿 = 加一份 JSON」，结构由 `interior-layout.schema.json` 约束，
 * JSON Schema 负责字段类型/枚举/范围，本文件补充 schema 表达不了的引用完整性：
 * 入口房间、陈设房间、屏风房间必须存在，房间 id 不得重复，非 D 级必须有 3 个记忆点。</p>
 *
 * <p>坐标口径：1 单位 = 1 米，`xM/zM` 以建筑中心为原点；1 unit=1m 与资产规范
 * （P0.5）一致，禁止在配置里写像素或缩放系数。</p>
 */

import Ajv2020 from 'ajv/dist/2020';
import type { ErrorObject } from 'ajv';

import schema from './interior-layout.schema.json';
import type { InteriorBackdrop, InteriorPropKind } from './interior-themes';

/** 四级分区，必须与 `docs/specs/city-zoning.md` 一致 */
export const INTERIOR_LAYOUT_ZONES = ['royal', 'inner', 'outer', 'outside'] as const;

/** 建筑分级 */
export const INTERIOR_LAYOUT_GRADES = ['S', 'A', 'B', 'C', 'D'] as const;

/** 房间类型 */
export const INTERIOR_ROOM_KINDS = [
  'front-hall',
  'office',
  'back-room',
  'side-room',
  'courtyard',
  'stage',
  'feature',
] as const;

/** 入口朝向 */
export const INTERIOR_ENTRANCE_SIDES = ['north', 'south', 'east', 'west'] as const;

/** 内景分区 */
export type InteriorLayoutZone = (typeof INTERIOR_LAYOUT_ZONES)[number];

/** 建筑分级 */
export type InteriorLayoutGrade = (typeof INTERIOR_LAYOUT_GRADES)[number];

/** 房间类型 */
export type InteriorRoomKind = (typeof INTERIOR_ROOM_KINDS)[number];

/** 入口朝向 */
export type InteriorEntranceSide = (typeof INTERIOR_ENTRANCE_SIDES)[number];

/** 建筑内景尺寸（米） */
export interface InteriorDimensions {
  widthM: number;
  depthM: number;
  heightM: number;
}

/** 入口：朝向 + 落在哪个房间 */
export interface InteriorEntrance {
  side: InteriorEntranceSide;
  roomId: string;
}

/** 房间：局部坐标与尺寸（米） */
export interface InteriorRoom {
  id: string;
  name: string;
  kind: InteriorRoomKind;
  widthM: number;
  depthM: number;
  heightM: number;
  xM: number;
  zM: number;
}

/** 主题陈设：kind 必须来自 `INTERIOR_PROP_KINDS` */
export interface InteriorProp {
  kind: InteriorPropKind;
  roomId: string;
  xM: number;
  zM: number;
  rotationDeg?: number;
  scale?: number;
}

/** 光色 */
export interface InteriorLighting {
  dayColor: string;
  nightColor: string;
  intensity: number;
}

/** 业务屏风绑定 */
export interface InteriorScreenBinding {
  roomId: string;
  screenId: string;
}

/** 一座建筑的内景布局 */
export interface InteriorLayout {
  schemaVersion: 1;
  nodeKey: string;
  zone: InteriorLayoutZone;
  grade: InteriorLayoutGrade;
  dimensions: InteriorDimensions;
  entrance: InteriorEntrance;
  rooms: InteriorRoom[];
  props: InteriorProp[];
  backdrop: InteriorBackdrop;
  lighting: InteriorLighting;
  screen?: InteriorScreenBinding;
  memoryPoints: string[];
}

/** 校验器：schema 只编译一次 */
const ajv = new Ajv2020({ allErrors: true, strict: true });
const validateSchema = ajv.compile<InteriorLayout>(schema as object);

/** 允许作为入口的房间类型：前厅或前院 */
const ENTRANCE_ROOM_KINDS: ReadonlySet<InteriorRoomKind> = new Set<InteriorRoomKind>([
  'front-hall',
  'courtyard',
]);

/** 非 D 级必须提供 3 个记忆点 */
const REQUIRED_MEMORY_POINTS = 3;

/**
 * 校验单份内景布局。
 *
 * @param data 待校验数据（可为任意 JSON）
 * @returns 错误信息列表；空数组表示通过
 */
export function validateInteriorLayout(data: unknown): string[] {
  if (!validateSchema(data)) {
    return (validateSchema.errors ?? []).map(formatSchemaError);
  }
  return validateReferences(data as InteriorLayout);
}

/**
 * 批量校验并检查 nodeKey 唯一性。
 *
 * @param layouts 带来源名的布局列表
 * @returns 错误信息列表；空数组表示通过
 */
export function validateInteriorLayouts(
  layouts: ReadonlyArray<{ source: string; data: unknown }>,
): string[] {
  const errors: string[] = [];
  const seen = new Map<string, string>();
  for (const { source, data } of layouts) {
    const layoutErrors = validateInteriorLayout(data);
    if (layoutErrors.length > 0) {
      errors.push(...layoutErrors.map((error) => `${source}: ${error}`));
      continue;
    }
    const { nodeKey } = data as InteriorLayout;
    const previous = seen.get(nodeKey);
    if (previous) {
      errors.push(`${source}: nodeKey "${nodeKey}" 与 ${previous} 重复`);
    } else {
      seen.set(nodeKey, source);
    }
  }
  return errors;
}

/**
 * 引用完整性校验：schema 通过后再跑。
 *
 * @param layout 已通过 schema 的布局
 * @returns 错误信息列表
 */
function validateReferences(layout: InteriorLayout): string[] {
  const errors: string[] = [];
  const roomIds = new Set<string>();
  for (const room of layout.rooms) {
    if (roomIds.has(room.id)) {
      errors.push(`rooms: 房间 id "${room.id}" 重复`);
    }
    roomIds.add(room.id);
  }

  const entranceRoom = layout.rooms.find((room) => room.id === layout.entrance.roomId);
  if (!entranceRoom) {
    errors.push(`entrance.roomId: 房间 "${layout.entrance.roomId}" 不存在`);
  } else if (!ENTRANCE_ROOM_KINDS.has(entranceRoom.kind)) {
    errors.push(`entrance.roomId: 入口只能落在前厅或前院，当前为 "${entranceRoom.kind}"`);
  }

  layout.props.forEach((prop, index) => {
    if (!roomIds.has(prop.roomId)) {
      errors.push(`props/${index}/roomId: 房间 "${prop.roomId}" 不存在`);
    }
  });

  if (layout.screen && !roomIds.has(layout.screen.roomId)) {
    errors.push(`screen.roomId: 房间 "${layout.screen.roomId}" 不存在`);
  }

  if (layout.grade !== 'D' && layout.memoryPoints.length !== REQUIRED_MEMORY_POINTS) {
    errors.push(`memoryPoints: ${layout.grade} 级建筑必须提供 ${REQUIRED_MEMORY_POINTS} 个记忆点`);
  }

  return errors;
}

/**
 * 把 Ajv 错误格式化为可读单行。
 *
 * @param error Ajv 错误
 * @returns 可读错误
 */
function formatSchemaError(error: ErrorObject): string {
  const path = error.instancePath || '/';
  const detail = error.message ?? '不符合 schema';
  return `${path} ${detail}`;
}
