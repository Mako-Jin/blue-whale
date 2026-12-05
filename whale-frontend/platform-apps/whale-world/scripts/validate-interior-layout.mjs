#!/usr/bin/env node
/**
 * 内景布局校验脚本（P0.3）。
 *
 * <p>校验 `src/world/interior-layouts/*.json`：
 * ① 通过 `interior-layout.schema.json`；② 引用完整性（房间/陈设/屏风）；
 * ③ nodeKey 唯一；④ 分区与 `city-layout.json` 父节点一致（对应 city-zoning.md）。</p>
 *
 * <p>用法：`pnpm --filter whale-world check:interior`，CI 的 vitest 用例也会覆盖同一批数据。</p>
 */

import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import Ajv2020 from 'ajv/dist/2020.js';

const WORLD_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const LAYOUT_DIR = join(WORLD_ROOT, 'src', 'world', 'interior-layouts');
const SCHEMA_PATH = join(WORLD_ROOT, 'src', 'world', 'interior-layout.schema.json');
const CITY_LAYOUT_PATH = join(WORLD_ROOT, 'src', 'world', 'city-layout.json');

const ZONE_BY_PARENT = new Map([
  ['royal-city', 'royal'],
  ['inner-city', 'inner'],
  ['outer-city', 'outer'],
]);

const ENTRANCE_ROOM_KINDS = new Set(['front-hall', 'courtyard']);
const REQUIRED_MEMORY_POINTS = 3;

const ajv = new Ajv2020({ allErrors: true, strict: true });
const validateSchema = ajv.compile(JSON.parse(readFileSync(SCHEMA_PATH, 'utf8')));
const zoneByNode = buildZoneIndex();

const errors = [];
const seenNodeKeys = new Map();

for (const file of readdirSync(LAYOUT_DIR).filter((name) => name.endsWith('.json')).sort()) {
  const layout = JSON.parse(readFileSync(join(LAYOUT_DIR, file), 'utf8'));
  const label = file;
  const schemaErrors = validateLayoutSchema(layout, label);
  if (schemaErrors.length > 0) {
    errors.push(...schemaErrors);
    continue;
  }
  errors.push(...validateReferences(layout, label));
  errors.push(...validateZone(layout, label));
  if (seenNodeKeys.has(layout.nodeKey)) {
    errors.push(`${label}: nodeKey "${layout.nodeKey}" 与 ${seenNodeKeys.get(layout.nodeKey)} 重复`);
  } else {
    seenNodeKeys.set(layout.nodeKey, label);
  }
}

if (errors.length > 0) {
  console.error('INTERIOR-LAYOUT-FAIL');
  for (const error of errors) {
    console.error(`  - ${error}`);
  }
  process.exit(1);
}

console.log(`INTERIOR-LAYOUT-PASS (${seenNodeKeys.size} layouts)`);

/**
 * schema 校验并格式化错误
 *
 * @param {unknown} layout 布局
 * @param {string} label 来源文件
 * @returns {string[]} 错误
 */
function validateLayoutSchema(layout, label) {
  if (validateSchema(layout)) {
    return [];
  }
  return (validateSchema.errors ?? []).map(
    (error) => `${label}: ${error.instancePath || '/'} ${error.message ?? '不符合 schema'}`,
  );
}

/**
 * 引用完整性校验
 *
 * @param {any} layout 已通过 schema 的布局
 * @param {string} label 来源文件
 * @returns {string[]} 错误
 */
function validateReferences(layout, label) {
  const errors = [];
  const roomIds = new Set();
  for (const room of layout.rooms) {
    if (roomIds.has(room.id)) {
      errors.push(`${label}: 房间 id "${room.id}" 重复`);
    }
    roomIds.add(room.id);
  }

  const entranceRoom = layout.rooms.find((room) => room.id === layout.entrance.roomId);
  if (!entranceRoom) {
    errors.push(`${label}: entrance.roomId "${layout.entrance.roomId}" 不存在`);
  } else if (!ENTRANCE_ROOM_KINDS.has(entranceRoom.kind)) {
    errors.push(`${label}: 入口只能落在前厅或前院，当前为 "${entranceRoom.kind}"`);
  }

  layout.props.forEach((prop, index) => {
    if (!roomIds.has(prop.roomId)) {
      errors.push(`${label}: props/${index}/roomId "${prop.roomId}" 不存在`);
    }
  });

  if (layout.screen && !roomIds.has(layout.screen.roomId)) {
    errors.push(`${label}: screen.roomId "${layout.screen.roomId}" 不存在`);
  }

  if (layout.grade !== 'D' && layout.memoryPoints.length !== REQUIRED_MEMORY_POINTS) {
    errors.push(`${label}: ${layout.grade} 级必须提供 ${REQUIRED_MEMORY_POINTS} 个记忆点`);
  }
  return errors;
}

/**
 * 分区一致性校验
 *
 * @param {any} layout 布局
 * @param {string} label 来源文件
 * @returns {string[]} 错误
 */
function validateZone(layout, label) {
  const expected = zoneByNode.get(layout.nodeKey);
  if (!expected) {
    return [`${label}: nodeKey "${layout.nodeKey}" 不在 city-layout.json 的建筑列表中`];
  }
  if (expected !== layout.zone) {
    return [`${label}: zone "${layout.zone}" 与 city-layout 分区 "${expected}" 不一致`];
  }
  return [];
}

/**
 * 从 city-layout 建立 nodeKey → 分区 索引
 *
 * @returns {Map<string, string>} 分区索引
 */
function buildZoneIndex() {
  const cityLayout = JSON.parse(readFileSync(CITY_LAYOUT_PATH, 'utf8'));
  const index = new Map();
  for (const node of cityLayout.buildings) {
    if (node.nodeType !== 'BUILDING') {
      continue;
    }
    const zone = ZONE_BY_PARENT.get(node.parentKey);
    if (zone) {
      index.set(node.nodeKey, zone);
    }
  }
  return index;
}
