// 3D 查看器页：左实体树 + 右 three.js 画布 + 数据绑定与实时联动（M2）+ 标注热点（M3）
//   + AI 解读（6.04 M1）+ 告警中心（6.06 M2）
//
// 渲染规则：
//   - 有 modelFileId 的实体：从 /file/{id}/preview 拉流为 Blob → GLTFLoader 加载；
//   - 无模型的实体：占位立方体；
//   - transformJson 约定：{"position":[x,y,z],"rotation":[x,y,z],"scale":[x,y,z]}
//     （rotation 为弧度欧拉角；缺省分量按 0/1 处理）；
//   - 相机：OrbitControls（three/addons），鼠标拖拽旋转、滚轮缩放；
//   - 标注（M3）：twin_marker 按 positionJson 渲染为文字 Sprite（label 黄 /
//     hotspot 青 / alarm 红），热点带 linkUrl 时点击 Sprite 新窗口打开。
//
// 实时联动（M2）：
//   - 订阅 /twin/v1/scenes/{id}/stream（fetch 读流手工分帧，EventSource 带不了头）；
//   - binding 事件按 propertyMap 的 thresholds 驱动实体 emissive 变色：
//     离线灰 / 低于 t1 绿 / t1~t2 橙 / 高于 t2 红 / 在线无阈值青色底光；
//   - 6.07：thresholds 键可带 confirmSeconds（越界持续确认）与 recoveryDelta
//     （回差防抖），绑定表单可直接编辑并写回 JSON；
//   - 右上角实时面板展示各绑定最新值。

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  App,
  Badge,
  Button,
  Drawer,
  Form,
  Input,
  InputNumber,
  List,
  Modal,
  Popconfirm,
  Radio,
  Select,
  Space,
  Switch,
  Tag,
  Tree,
} from 'antd';
import type { DataNode } from 'antd/es/tree';
import { WhaleSceneManager, loadGltf } from '@bluewhale/whale-common-three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import type { MessageKey } from '../i18n/messages';
import {
  Box3,
  BoxGeometry,
  CanvasTexture,
  Color,
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Raycaster,
  Sprite,
  SpriteMaterial,
  Vector2,
  Vector3,
} from 'three';
import {
  alertApi,
  bindingApi,
  entityApi,
  fetchIotDevices,
  fetchModelUrl,
  buildInsightStreamUrl,
  markerApi,
  revokeModelUrl,
  sceneApi,
  subscribeSceneStream,
  type BindingAlertVO,
  type BindingSaveRequest,
  type BindingStateVO,
  type BindingVO,
  type EntitySaveRequest,
  type EntityVO,
  type IotDeviceItem,
  type InsightDoneMeta,
  type MarkerSaveRequest,
  type MarkerVO,
  type SceneVO,
  type TwinAlertVO,
} from '../api/twin';

/** 变换 JSON 约定结构（分量可缺省） */
interface TransformJson {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
}

/** 解析变换 JSON（非法/为空返回缺省值） */
function parseTransform(json: string | null | undefined): TransformJson {
  if (!json) return {};
  try {
    const parsed = JSON.parse(json) as TransformJson;
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

/** 把变换 JSON 应用到 three 对象（缺省分量不覆盖） */
function applyTransform(target: Object3D, json: string | null | undefined): void {
  const transform = parseTransform(json);
  if (transform.position) target.position.set(...transform.position);
  if (transform.rotation) target.rotation.set(...transform.rotation);
  if (transform.scale) target.scale.set(...transform.scale);
}

/** 属性映射条目（值可为字符串状态键，或 {stateKey, thresholds, ...告警规则} 对象） */
interface PropertyMapEntry {
  stateKey?: string;
  thresholds?: number[];
  confirmSeconds?: number;
  recoveryDelta?: number;
}

/** 解析属性映射 JSON（非法返回空对象，不打断联动） */
function parsePropertyMap(json: string | null | undefined): Record<string, PropertyMapEntry> {
  if (!json) return {};
  try {
    const parsed = JSON.parse(json) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, PropertyMapEntry>;
  } catch {
    return {};
  }
}

/** 状态 → 自发光色：null 表示恢复本色 */
function resolveEmissive(
  state: BindingStateVO | null,
  mapping: Record<string, PropertyMapEntry>,
): number | null {
  if (!state) return null;
  if (!state.online) return 0x606060;
  for (const entry of Object.values(mapping)) {
    const key = entry?.stateKey;
    if (!key) continue;
    const value = state.values?.[key];
    const thresholds = entry?.thresholds;
    if (typeof value === 'number' && Array.isArray(thresholds) && thresholds.length === 2) {
      if (value < thresholds[0]) return 0x2ecc71;
      if (value < thresholds[1]) return 0xe67e22;
      return 0xe74c3c;
    }
  }
  return 0x18a999;
}

/** 从属性映射读取告警规则预填值（取首个带阈值的条目；无则空对象） */
function readAlertRules(json: string | null | undefined): {
  confirmSeconds?: number;
  recoveryDelta?: number;
} {
  for (const entry of Object.values(parsePropertyMap(json))) {
    if (entry && typeof entry === 'object' && Array.isArray(entry.thresholds)) {
      return { confirmSeconds: entry.confirmSeconds, recoveryDelta: entry.recoveryDelta };
    }
  }
  return {};
}

/**
 * 把表单里的告警规则写回属性映射（应用到全部带阈值的条目；
 * 0/缺省表示移除该字段，保持 JSON 干净）。
 */
function applyAlertRules(
  json: string | undefined,
  confirmSeconds?: number,
  recoveryDelta?: number,
): string | null {
  const text = json?.trim();
  if (!text) return null;
  let parsed: Record<string, PropertyMapEntry>;
  try {
    parsed = JSON.parse(text) as Record<string, PropertyMapEntry>;
  } catch {
    return text;
  }
  for (const entry of Object.values(parsed)) {
    if (!entry || typeof entry !== 'object' || !Array.isArray(entry.thresholds)) {
      continue;
    }
    if (confirmSeconds && confirmSeconds > 0) {
      entry.confirmSeconds = confirmSeconds;
    } else {
      delete entry.confirmSeconds;
    }
    if (recoveryDelta && recoveryDelta > 0) {
      entry.recoveryDelta = recoveryDelta;
    } else {
      delete entry.recoveryDelta;
    }
  }
  return JSON.stringify(parsed);
}

/** 标注类型 → 描边/文字色（label 黄 / hotspot 青 / alarm 红） */
const MARKER_COLORS: Record<MarkerVO['markerType'], string> = {
  label: '#f1c40f',
  hotspot: '#18a999',
  alarm: '#e74c3c',
};

/** 标注类型缺省文案（只存词条键，渲染时现翻） */
const MARKER_LABELS: Record<MarkerVO['markerType'], MessageKey> = {
  label: 'viewer.markerTypeLabel',
  hotspot: 'viewer.markerTypeHotspot',
  alarm: 'viewer.markerTypeAlarm',
};

/** 告警级别 → 展示文案与配色（与实时变色口径一致：橙预警 / 红严重） */
const ALERT_LEVEL_META: Record<string, { color: string; labelKey: MessageKey }> = {
  critical: { color: 'red', labelKey: 'common.critical' },
  warn: { color: 'orange', labelKey: 'common.warn' },
  normal: { color: 'green', labelKey: 'common.normal' },
};

/** SSE alert 帧条目 → 告警视图（实时插入列表用，resolved 恒 false） */
function frameToAlert(item: BindingAlertVO): TwinAlertVO {
  return {
    id: `live-${item.bindingId}-${item.stateKey}-${item.ts ?? ''}`,
    entityId: item.entityId ?? null,
    entityCode: item.entityCode ?? null,
    bindingId: item.bindingId,
    stateKey: item.stateKey,
    value: item.value == null ? null : String(item.value),
    previousLevel: item.previous ?? null,
    level: item.level,
    thresholds: item.thresholds ?? null,
    resolved: false,
    resolveTime: null,
    createTime: item.ts ?? null,
  };
}

/** 解析标注坐标 JSON（支持 {"x","y","z"} 与 [x,y,z] 两种形态；非法返回 null） */
function parseMarkerPosition(json: string | null | undefined): [number, number, number] | null {
  if (!json) return null;
  try {
    const parsed = JSON.parse(json) as unknown;
    if (
      Array.isArray(parsed) &&
      parsed.length === 3 &&
      parsed.every((n) => typeof n === 'number')
    ) {
      return [parsed[0], parsed[1], parsed[2]];
    }
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const object = parsed as Record<string, unknown>;
      const x = Number(object.x);
      const y = Number(object.y);
      const z = Number(object.z);
      if ([x, y, z].every((n) => Number.isFinite(n))) return [x, y, z];
    }
    return null;
  } catch {
    return null;
  }
}

/** 画布圆角矩形路径 */
function traceRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** 构建标注文字 Sprite（离屏 canvas → CanvasTexture；纹理挂在 userData 便于释放） */
function buildMarkerSprite(marker: MarkerVO): Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const color = MARKER_COLORS[marker.markerType] ?? MARKER_COLORS.label;
  if (ctx) {
    const text = (marker.content ?? tt(MARKER_LABELS[marker.markerType])).slice(0, 12);
    traceRoundRect(ctx, 10, 18, 236, 60, 14);
    ctx.fillStyle = 'rgba(12, 22, 32, 0.85)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = 'bold 30px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 49);
  }
  const texture = new CanvasTexture(canvas);
  const sprite = new Sprite(
    new SpriteMaterial({ map: texture, transparent: true, depthTest: false }),
  );
  sprite.scale.set(3.2, 1.2, 1);
  sprite.userData.__texture = texture;
  sprite.userData.__linkUrl = marker.linkUrl ?? null;
  return sprite;
}

/** 释放 Sprite 的纹理与材质（重建/卸载时调用） */
function disposeMarkerSprites(group: Group | null): void {
  if (!group) return;
  for (const child of group.children) {
    const sprite = child as Sprite;
    const material = sprite.material as SpriteMaterial | undefined;
    const texture = sprite.userData?.__texture as CanvasTexture | undefined;
    texture?.dispose();
    material?.dispose();
  }
  group.clear();
}

/** antd 树节点装配（附加原始实体引用便于选中编辑） */
interface EntityNode extends DataNode {
  key: string;
  title: string;
  entity: EntityVO;
  children: EntityNode[];
}

function toTreeNodes(list: EntityVO[]): EntityNode[] {
  return list.map((entity) => ({
    key: entity.id,
    title: tt('viewer.entityTreeTitle', { name: entity.name, code: entity.entityCode }),
    entity,
    children: toTreeNodes(entity.children ?? []),
  }));
}

/** 扁平化实体树（供父节点下拉选择；树节点内持有原始实体引用） */
function flatten(list: EntityNode[], depth = 0): Array<{ entity: EntityVO; depth: number }> {
  const result: Array<{ entity: EntityVO; depth: number }> = [];
  for (const node of list) {
    result.push({ entity: node.entity, depth });
    result.push(...flatten(node.children ?? [], depth + 1));
  }
  return result;
}

/** 实体表单值（与 EntitySaveRequest 对齐） */
interface EntityFormValues {
  entityCode: string;
  name: string;
  parentId?: string | null;
  modelFileId?: string | null;
  transformJson?: string;
  sortOrder?: number;
}

/** 绑定表单值（bindKey 按来源拆成设备ID/接口路径两个控件） */
interface BindingFormValues {
  entityId: string;
  sourceType: BindingVO['sourceType'];
  deviceId?: string;
  apiPath?: string;
  propertyMap?: string;
  confirmSeconds?: number;
  recoveryDelta?: number;
  pollIntervalMs?: number;
  enabled?: boolean;
}

/** 标注表单值（与 MarkerSaveRequest 对齐） */
interface MarkerFormValues {
  entityId?: string | null;
  markerType: MarkerVO['markerType'];
  content?: string;
  positionJson?: string;
  linkUrl?: string;
  enabled?: boolean;
}

export default function ViewerPage({ initialSceneId }: { initialSceneId: string | null }) {
  const { t } = useI18n();
  const { message } = App.useApp();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const managerRef = useRef<WhaleSceneManager | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const rootGroupRef = useRef<Group | null>(null);
  const objectUrlsRef = useRef<string[]>([]);
  /** 实体ID → 3D 宿主对象（实时变色用） */
  const holdersRef = useRef<Map<string, Group>>(new Map());
  const streamAbortRef = useRef<AbortController | null>(null);

  const [scenes, setScenes] = useState<SceneVO[]>([]);
  const [sceneId, setSceneId] = useState<string | null>(initialSceneId);
  const [tree, setTree] = useState<EntityNode[]>([]);
  const [selected, setSelected] = useState<EntityVO | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loadingModel, setLoadingModel] = useState(false);
  const [form] = Form.useForm<EntityFormValues>();

  // ---- M2：绑定与实时态 ----
  const [bindings, setBindings] = useState<BindingVO[]>([]);
  const [devices, setDevices] = useState<IotDeviceItem[]>([]);
  const [liveStates, setLiveStates] = useState<Record<string, BindingStateVO>>({});
  const [streaming, setStreaming] = useState(false);
  const [bindingDrawerOpen, setBindingDrawerOpen] = useState(false);
  const [editingBinding, setEditingBinding] = useState<BindingVO | null>(null);
  const [bindingForm] = Form.useForm<BindingFormValues>();

  // ---- M3：标注/热点 ----
  const markersRootRef = useRef<Group | null>(null);
  const [markers, setMarkers] = useState<MarkerVO[]>([]);
  const [markerDrawerOpen, setMarkerDrawerOpen] = useState(false);
  const [editingMarker, setEditingMarker] = useState<MarkerVO | null>(null);
  const [markerForm] = Form.useForm<MarkerFormValues>();
  // 坐标拾取模式（6.05 M1）：点击模型表面 → Raycaster 世界坐标回填 positionJson
  const [picking, setPicking] = useState(false);
  const pickingRef = useRef(false);

  // AI 解读（6.04 M1 → 6.05 M0 流式）：服务端组装上下文，SSE 逐帧渲染
  const [insightOpen, setInsightOpen] = useState(false);
  const [insightStreaming, setInsightStreaming] = useState(false);
  const [insightText, setInsightText] = useState('');
  const [insightMeta, setInsightMeta] = useState<InsightDoneMeta | null>(null);
  const [insightQuestion, setInsightQuestion] = useState('');
  const insightAbortRef = useRef<AbortController | null>(null);

  // 告警中心（6.06 M2）：未恢复角标 + 抽屉列表；SSE alert 帧实时插入
  const [alertDrawerOpen, setAlertDrawerOpen] = useState(false);
  const [alerts, setAlerts] = useState<TwinAlertVO[]>([]);
  const [alertFilter, setAlertFilter] = useState<'unresolved' | 'all'>('unresolved');
  const [unresolvedCount, setUnresolvedCount] = useState(0);

  // 1) 场景下拉数据（含从场景页带入的初始场景）
  useEffect(() => {
    sceneApi
      .page({ current: 1, size: 100 })
      .then((page) => setScenes(page.records ?? []))
      .catch((error) => message.error(tt('runtime.sceneListFailed', { error: String(error) })));
    fetchIotDevices().then(setDevices);
  }, [message]);

  // 2) 实体树
  const loadTree = useCallback(
    async (id: string) => {
      try {
        const data = await entityApi.tree(id);
        setTree(toTreeNodes(data ?? []));
      } catch (error) {
        message.error(tt('runtime.entityTreeFailed', { error: String(error) }));
      }
    },
    [message],
  );

  // 3) three 初始化（挂载一次；容器随页面布局给满高度）
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const manager = new WhaleSceneManager({ container, backgroundColor: 0x1a2b3c }).init();
    manager.getCamera().position.set(6, 5, 8);
    const controls = new OrbitControls(manager.getCamera(), manager.getRenderer().domElement);
    controls.enableDamping = true;
    const root = new Group();
    manager.getScene().add(root);
    // 标注根节点（独立于实体 root：实体重建 root.clear() 不影响标注）
    const markersRoot = new Group();
    manager.getScene().add(markersRoot);
    // 热点点击：Raycaster 命中 Sprite 且带 linkUrl 时新窗口打开；
    // 拾取模式：点击模型表面把世界坐标回填到标注表单（并自动带出挂靠实体）
    const raycaster = new Raycaster();
    const pointer = new Vector2();
    const domElement = manager.getRenderer().domElement;
    // 拖拽（旋转相机）后浏览器仍会派发 click：位移超阈值即视为拖拽，不触发拾取/跳转
    let downX = 0;
    let downY = 0;
    const handlePointerDown = (event: PointerEvent) => {
      downX = event.clientX;
      downY = event.clientY;
    };
    const handleClick = (event: MouseEvent) => {
      if (Math.hypot(event.clientX - downX, event.clientY - downY) > 4) return;
      const rect = domElement.getBoundingClientRect();
      pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointer, manager.getCamera());
      if (pickingRef.current) {
        const entityRoot = rootGroupRef.current;
        if (!entityRoot) return;
        const entityHits = raycaster.intersectObjects(entityRoot.children, true);
        if (entityHits.length === 0) {
          message.info(tt('runtime.pickMiss'));
          return;
        }
        const hit = entityHits[0];
        let node: Object3D | null = hit.object;
        let entityId: string | null = null;
        while (node && !entityId) {
          const raw = (node.userData as Record<string, unknown>).__entityId;
          if (raw) entityId = String(raw);
          node = node.parent;
        }
        const point = hit.point;
        const json = `{"x":${point.x.toFixed(3)},"y":${point.y.toFixed(3)},"z":${point.z.toFixed(3)}}`;
        markerForm.setFieldsValue({
          positionJson: json,
          ...(entityId ? { entityId } : {}),
        });
        setPicking(false);
        message.success(
          entityId
            ? tt('runtime.pickedWithEntity', { json })
            : tt('runtime.picked', { json }),
        );
        return;
      }
      if (markersRoot.children.length === 0) return;
      const hits = raycaster.intersectObjects(markersRoot.children, false);
      const link = hits[0]?.object.userData?.__linkUrl;
      if (typeof link === 'string' && link) {
        window.open(link, '_blank', 'noopener');
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && pickingRef.current) {
        setPicking(false);
      }
    };
    domElement.addEventListener('click', handleClick);
    domElement.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    manager.onFrame(() => controls.update());
    manager.start();
    managerRef.current = manager;
    controlsRef.current = controls;
    rootGroupRef.current = root;
    markersRootRef.current = markersRoot;
    return () => {
      domElement.removeEventListener('click', handleClick);
      domElement.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      disposeMarkerSprites(markersRootRef.current);
      manager.dispose();
      managerRef.current = null;
      controlsRef.current = null;
      rootGroupRef.current = null;
      markersRootRef.current = null;
    };
  }, [markerForm, message]);

  // 拾取模式：同步 ref（点击回调早于 state 生效）+ 十字光标
  useEffect(() => {
    pickingRef.current = picking;
    const dom = managerRef.current?.getRenderer().domElement;
    if (dom) dom.style.cursor = picking ? 'crosshair' : '';
    if (picking) {
      message.info(tt('runtime.pickingHint'));
    }
  }, [picking, message]);

  /** 按绑定映射与实时态给实体上自发光色 */
  const applyLiveColor = useCallback(
    (state: BindingStateVO, propertyMap: string | null | undefined) => {
      const holder = holdersRef.current.get(state.entityId);
      if (!holder) return;
      const emissive = resolveEmissive(state, parsePropertyMap(propertyMap));
      holder.traverse((child) => {
        const mesh = child as Mesh;
        const isMesh = (child as unknown as { isMesh?: boolean }).isMesh === true;
        if (!isMesh) return;
        const material = mesh.material as MeshStandardMaterial | MeshStandardMaterial[];
        const list = Array.isArray(material) ? material : [material];
        for (const mat of list) {
          if (!mat || !(mat as MeshStandardMaterial).emissive) continue;
          const userData = mesh.userData as Record<string, unknown>;
          if (!userData.__baseEmissive) {
            userData.__baseEmissive = mat.emissive.clone();
          }
          if (emissive === null) {
            mat.emissive.copy(userData.__baseEmissive as Color);
          } else {
            mat.emissive.setHex(emissive);
          }
        }
      });
    },
    [],
  );

  /** 用一批实时态刷新面板与 3D 颜色 */
  const mergeStates = useCallback(
    (items: BindingStateVO[]) => {
      setLiveStates((previous) => {
        const next = { ...previous };
        for (const item of items) {
          next[item.entityId] = item;
        }
        return next;
      });
      for (const item of items) {
        const binding = bindings.find((item2) => item2.id === item.bindingId);
        applyLiveColor(item, binding?.propertyMap);
      }
    },
    [applyLiveColor, bindings],
  );

  // 4) 场景变化 → 重建场景内容（先清空旧对象与 objectURL）
  const buildSceneObjects = useCallback(
    async (id: string) => {
      const manager = managerRef.current;
      const root = rootGroupRef.current;
      if (!manager || !root) return;
      setLoadingModel(true);
      for (const url of objectUrlsRef.current) revokeModelUrl(url);
      objectUrlsRef.current = [];
      holdersRef.current.clear();
      root.clear();
      try {
        const flat = await entityApi.list(id);
        const placeholder = new BoxGeometry(1, 1, 1);
        for (const entity of flat) {
          const holder = new Group();
          holder.name = `${entity.entityCode}:${entity.name}`;
          holder.userData.__entityId = entity.id;
          holdersRef.current.set(entity.id, holder);
          if (entity.modelFileId) {
            try {
              const url = await fetchModelUrl(entity.modelFileId);
              objectUrlsRef.current.push(url);
              const gltf = await loadGltf(url);
              holder.add(gltf.scene);
            } catch {
              holder.add(new Mesh(placeholder, new MeshStandardMaterial({ color: 0x8b0000 })));
            }
          } else {
            holder.add(new Mesh(placeholder, new MeshStandardMaterial({ color: 0x4c8dbf })));
          }
          applyTransform(holder, entity.transformJson);
          root.add(holder);
        }
        const box = new Box3().setFromObject(root);
        if (!box.isEmpty()) {
          const center = box.getCenter(new Vector3());
          const size = box.getSize(new Vector3()).length();
          const camera = manager.getCamera();
          camera.position.set(center.x + size, center.y + size * 0.6, center.z + size);
          controlsRef.current?.target.copy(center);
          controlsRef.current?.update();
        }
      } catch (error) {
        message.error(tt('runtime.sceneBuildFailed', { error: String(error) }));
      } finally {
        setLoadingModel(false);
      }
    },
    [message],
  );

  const loadBindings = useCallback(
    async (id: string) => {
      try {
        setBindings(await bindingApi.list(id));
      } catch (error) {
        message.error(tt('runtime.bindingLoadFailed', { error: String(error) }));
      }
    },
    [message],
  );

  const loadMarkers = useCallback(
    async (id: string) => {
      try {
        setMarkers(await markerApi.list(id));
      } catch (error) {
        message.error(tt('runtime.markerLoadFailed', { error: String(error) }));
      }
    },
    [message],
  );

  useEffect(() => {
    if (!sceneId) return;
    void loadTree(sceneId);
    void buildSceneObjects(sceneId);
    void loadBindings(sceneId);
    void loadMarkers(sceneId);
  }, [sceneId, loadTree, buildSceneObjects, loadBindings, loadMarkers]);

  // M3：标注 Sprite 重建（标注列表或场景变化时；释放旧纹理避免泄漏）
  useEffect(() => {
    const group = markersRootRef.current;
    if (!group) return;
    disposeMarkerSprites(group);
    if (!sceneId) return;
    for (const marker of markers) {
      if (marker.enabled !== 1) continue;
      const position = parseMarkerPosition(marker.positionJson);
      if (!position) continue;
      const sprite = buildMarkerSprite(marker);
      sprite.position.set(...position);
      group.add(sprite);
    }
  }, [markers, sceneId]);

  // 卸载时释放 objectURL 与实时流
  useEffect(
    () => () => {
      streamAbortRef.current?.abort();
      streamAbortRef.current = null;
      for (const url of objectUrlsRef.current) revokeModelUrl(url);
      objectUrlsRef.current = [];
    },
    [],
  );

  // 5) 实时订阅（订阅前先拉一次快照，避免白屏等 tick）
  const stopStream = useCallback(() => {
    streamAbortRef.current?.abort();
    streamAbortRef.current = null;
    setStreaming(false);
  }, []);

  // 未恢复告警角标：切场景重置并按接口拉取种子值（SSE alert 帧实时累加）
  useEffect(() => {
    setUnresolvedCount(0);
    setAlerts([]);
    if (!sceneId) return;
    alertApi
      .unresolved(sceneId)
      .then((list) => setUnresolvedCount(list.length))
      .catch(() => {
        // 角标拉取失败不打断查看器，抽屉打开时会再拉
      });
  }, [sceneId]);

  // 拉取告警列表（抽屉内切换过滤条件时调用）
  const loadAlerts = useCallback(
    async (mode: 'unresolved' | 'all') => {
      if (!sceneId) return;
      try {
        const data =
          mode === 'unresolved'
            ? await alertApi.unresolved(sceneId)
            : await alertApi.list(sceneId, { limit: 100 });
        setAlerts(data);
        if (mode === 'unresolved') setUnresolvedCount(data.length);
      } catch (error) {
        message.error(tt('runtime.alertLoadFailed', { error: String(error) }));
      }
    },
    [sceneId, message],
  );

  const openAlertDrawer = () => {
    setAlertDrawerOpen(true);
    void loadAlerts(alertFilter);
  };

  // 确认告警（人工知悉）：成功后刷新当前列表；未确认数不变（ACK 不影响恢复语义）
  const ackAlert = async (item: TwinAlertVO) => {
    if (!sceneId) return;
    try {
      await alertApi.ack(sceneId, item.id);
      message.success(tt('runtime.alertAcked'));
      void loadAlerts(alertFilter);
    } catch (error) {
      message.error(tt('runtime.ackFailed', { error: String(error) }));
    }
  };

  // SSE alert 帧：非 normal 级别累加角标并插入列表头部；严重级别弹全局提示
  const handleAlertFrame = useCallback(
    (data: string) => {
      try {
        const parsed = JSON.parse(data) as { items?: BindingAlertVO[] };
        for (const item of parsed.items ?? []) {
          const target = item.entityCode ?? tt('common.entityFallback');
          if (item.level === 'critical') {
            message.error(
              tt('runtime.alertFrameCritical', {
                target,
                key: item.stateKey,
                value: String(item.value),
              }),
            );
          } else if (item.level === 'warn') {
            message.warning(
              tt('runtime.alertFrameWarn', {
                target,
                key: item.stateKey,
                value: String(item.value),
              }),
            );
          }
          if (item.level !== 'normal') {
            setUnresolvedCount((count) => count + 1);
            setAlerts((list) => [frameToAlert(item), ...list].slice(0, 200));
          }
        }
      } catch {
        // 半包/脏帧忽略
      }
    },
    [message],
  );

  const startStream = useCallback(async () => {
    if (!sceneId || streaming) return;
    const controller = new AbortController();
    streamAbortRef.current = controller;
    setStreaming(true);
    try {
      const snapshot = await bindingApi.state(sceneId);
      mergeStates(snapshot ?? []);
      await subscribeSceneStream(
        `/twin/v1/scenes/${sceneId}/stream`,
        (event, data) => {
          if (event === 'binding') {
            try {
              const parsed = JSON.parse(data) as { items?: BindingStateVO[] };
              if (parsed.items?.length) mergeStates(parsed.items);
            } catch {
              // 半包/脏帧忽略，等下一帧
            }
            return;
          }
          if (event === 'alert') {
            handleAlertFrame(data);
          }
        },
        controller.signal,
      );
    } catch (error) {
      if (!controller.signal.aborted) {
        message.error(error instanceof Error ? error.message : tt('runtime.streamFailed'));
      }
    } finally {
      if (streamAbortRef.current === controller) {
        streamAbortRef.current = null;
        setStreaming(false);
      }
    }
  }, [sceneId, streaming, mergeStates, handleAlertFrame, message]);

  // 切场景即断流并清实时面板
  useEffect(() => {
    stopStream();
    setLiveStates({});
    // 清除上一场景的颜色标记
    for (const holder of holdersRef.current.values()) {
      holder.traverse((child) => {
        const mesh = child as Mesh;
        if ((child as unknown as { isMesh?: boolean }).isMesh !== true) return;
        const material = mesh.material as MeshStandardMaterial | MeshStandardMaterial[];
        const list = Array.isArray(material) ? material : [material];
        for (const mat of list) {
          const base = (mesh.userData as Record<string, unknown>).__baseEmissive;
          if (mat && (mat as MeshStandardMaterial).emissive && base) {
            mat.emissive.copy(base as Color);
          }
        }
      });
    }
  }, [sceneId, stopStream]);

  // 6) 实体编辑抽屉
  const openCreate = (parentId: string | null) => {
    setSelected(null);
    form.resetFields();
    form.setFieldsValue({ parentId: parentId ?? null, sortOrder: 0 });
    setDrawerOpen(true);
  };

  const openEdit = (entity: EntityVO) => {
    setSelected(entity);
    form.setFieldsValue({
      entityCode: entity.entityCode,
      name: entity.name,
      parentId: entity.parentId ?? null,
      modelFileId: entity.modelFileId ?? null,
      transformJson: entity.transformJson ?? undefined,
      sortOrder: entity.sortOrder,
    });
    setDrawerOpen(true);
  };

  const submit = async () => {
    if (!sceneId) return;
    const values = await form.validateFields();
    const body: EntitySaveRequest = {
      entityCode: (values.entityCode ?? '').trim(),
      name: (values.name ?? '').trim(),
      parentId: values.parentId ? String(values.parentId) : null,
      modelFileId: values.modelFileId ? String(values.modelFileId) : null,
      transformJson: values.transformJson?.trim() || null,
      sortOrder: values.sortOrder ?? 0,
    };
    try {
      if (selected) {
        await entityApi.update(sceneId, selected.id, body);
        message.success(tt('runtime.entityUpdated'));
      } else {
        await entityApi.create(sceneId, body);
        message.success(tt('runtime.entityCreated'));
      }
      setDrawerOpen(false);
      void loadTree(sceneId);
      void buildSceneObjects(sceneId);
    } catch (error) {
      message.error(tt('runtime.saveFailed', { error: String(error) }));
    }
  };

  const removeEntity = async (entity: EntityVO) => {
    if (!sceneId) return;
    try {
      await entityApi.remove(sceneId, entity.id);
      message.success(tt('runtime.entityDeleted'));
      setSelected(null);
      void loadTree(sceneId);
      void buildSceneObjects(sceneId);
    } catch (error) {
      message.error(tt('runtime.deleteFailed', { error: String(error) }));
    }
  };

  // 7) 绑定抽屉
  const openBindingCreate = () => {
    setEditingBinding(null);
    bindingForm.resetFields();
    bindingForm.setFieldsValue({
      sourceType: 'iot_device',
      pollIntervalMs: 5000,
      enabled: true,
      entityId: selected?.id,
    });
    setBindingDrawerOpen(true);
  };

  const openBindingEdit = (binding: BindingVO) => {
    setEditingBinding(binding);
    const rules = readAlertRules(binding.propertyMap);
    bindingForm.setFieldsValue({
      entityId: binding.entityId,
      sourceType: binding.sourceType,
      deviceId: binding.sourceType === 'iot_device' ? binding.bindKey : undefined,
      apiPath: binding.sourceType === 'internal_api' ? binding.bindKey : undefined,
      propertyMap: binding.propertyMap ?? undefined,
      confirmSeconds: rules.confirmSeconds,
      recoveryDelta: rules.recoveryDelta,
      pollIntervalMs: binding.pollIntervalMs,
      enabled: binding.enabled === 1,
    });
    setBindingDrawerOpen(true);
  };

  const submitBinding = async () => {
    if (!sceneId) return;
    const values = await bindingForm.validateFields();
    const bindKey = values.sourceType === 'iot_device' ? values.deviceId : values.apiPath;
    if (!bindKey) {
      message.error(values.sourceType === 'iot_device' ? tt('runtime.deviceRequired') : tt('runtime.apiPathRequired'));
      return;
    }
    const body: BindingSaveRequest = {
      entityId: String(values.entityId),
      sourceType: values.sourceType,
      bindKey,
      propertyMap: applyAlertRules(values.propertyMap, values.confirmSeconds, values.recoveryDelta),
      pollIntervalMs: values.pollIntervalMs ?? 5000,
      enabled: values.enabled === false ? 0 : 1,
    };
    try {
      if (editingBinding) {
        await bindingApi.update(sceneId, editingBinding.id, body);
        message.success(tt('runtime.bindingUpdated'));
      } else {
        await bindingApi.create(sceneId, body);
        message.success(tt('runtime.bindingCreated'));
      }
      setBindingDrawerOpen(false);
      void loadBindings(sceneId);
    } catch (error) {
      message.error(tt('runtime.bindingSaveFailed', { error: String(error) }));
    }
  };

  const removeBinding = async (binding: BindingVO) => {
    if (!sceneId) return;
    try {
      await bindingApi.remove(sceneId, binding.id);
      message.success(tt('runtime.bindingDeleted'));
      void loadBindings(sceneId);
    } catch (error) {
      message.error(tt('runtime.bindingDeleteFailed', { error: String(error) }));
    }
  };

  // 8) 标注抽屉（M3）
  const openMarkerCreate = () => {
    setEditingMarker(null);
    setPicking(false);
    markerForm.resetFields();
    markerForm.setFieldsValue({
      markerType: 'label',
      enabled: true,
      entityId: selected?.id ?? null,
    });
    setMarkerDrawerOpen(true);
  };

  /** 打开 AI 解读弹窗（携带当前选中实体上下文） */
  const openInsight = () => {
    setInsightText('');
    setInsightMeta(null);
    setInsightQuestion('');
    setInsightOpen(true);
  };

  /** 流式请求 AI 解读：delta 逐帧追加正文，done 落统计，error 弹错 */
  const askInsight = async () => {
    if (!sceneId || insightStreaming) return;
    setInsightText('');
    setInsightMeta(null);
    setInsightStreaming(true);
    const controller = new AbortController();
    insightAbortRef.current = controller;
    try {
      await subscribeSceneStream(
        buildInsightStreamUrl(sceneId, selected ? selected.id : null, insightQuestion),
        (event, data) => {
          try {
            if (event === 'delta') {
              const payload = JSON.parse(data) as { text?: string };
              if (payload.text) setInsightText((prev) => prev + payload.text);
            } else if (event === 'done') {
              setInsightMeta(JSON.parse(data) as InsightDoneMeta);
            } else if (event === 'error') {
              const payload = JSON.parse(data) as { message?: string };
              message.error(payload.message || tt('runtime.insightFailed'));
            }
          } catch {
            // 半包/脏帧忽略
          }
        },
        controller.signal,
      );
    } catch (error) {
      if (!controller.signal.aborted) {
        message.error(tt('runtime.insightFailedWith', { error: String(error) }));
      }
    } finally {
      setInsightStreaming(false);
      insightAbortRef.current = null;
    }
  };

  /** 中止本次流式解读 */
  const stopInsight = () => {
    insightAbortRef.current?.abort();
  };

  const openMarkerEdit = (marker: MarkerVO) => {
    setEditingMarker(marker);
    markerForm.setFieldsValue({
      entityId: marker.entityId ?? null,
      markerType: marker.markerType,
      content: marker.content ?? undefined,
      positionJson: marker.positionJson ?? undefined,
      linkUrl: marker.linkUrl ?? undefined,
      enabled: marker.enabled === 1,
    });
    setMarkerDrawerOpen(true);
  };

  const submitMarker = async () => {
    if (!sceneId) return;
    const values = await markerForm.validateFields();
    const body: MarkerSaveRequest = {
      entityId: values.entityId ? String(values.entityId) : null,
      markerType: values.markerType,
      content: values.content?.trim() || null,
      positionJson: values.positionJson?.trim() || null,
      linkUrl: values.linkUrl?.trim() || null,
      enabled: values.enabled === false ? 0 : 1,
    };
    try {
      if (editingMarker) {
        await markerApi.update(sceneId, editingMarker.id, body);
        message.success(tt('runtime.markerUpdated'));
      } else {
        await markerApi.create(sceneId, body);
        message.success(tt('runtime.markerCreated'));
      }
      setMarkerDrawerOpen(false);
      void loadMarkers(sceneId);
    } catch (error) {
      message.error(tt('runtime.markerSaveFailed', { error: String(error) }));
    }
  };

  const removeMarker = async (marker: MarkerVO) => {
    if (!sceneId) return;
    try {
      await markerApi.remove(sceneId, marker.id);
      message.success(tt('runtime.markerDeleted'));
      void loadMarkers(sceneId);
    } catch (error) {
      message.error(tt('runtime.markerDeleteFailed', { error: String(error) }));
    }
  };

  const flatEntities = flatten(tree);
  const liveItems = Object.values(liveStates);

  return (
    <div className="twin-viewer">
      <div className="twin-viewer-tree">
        <Space direction="vertical" style={{ width: '100%' }} size="small">
          <Select
            placeholder={t('viewer.scenePlaceholder')}
            style={{ width: '100%' }}
            value={sceneId ?? undefined}
            options={scenes.map((scene) => ({
              value: scene.id,
              label: t('viewer.sceneOption', { name: scene.name, code: scene.code }),
            }))}
            onChange={(value) => setSceneId(value)}
          />
          <Space wrap>
            <Button
              size="small"
              type="primary"
              disabled={!sceneId}
              onClick={() => openCreate(null)}
            >
              {t('viewer.createRoot')}
            </Button>
            <Button
              size="small"
              disabled={!selected}
              onClick={() => selected && openEdit(selected)}
            >
              {t('viewer.editSelected')}
            </Button>
            <Button size="small" disabled={!sceneId} onClick={openBindingCreate}>
              {t('viewer.binding')}
            </Button>
            <Button size="small" disabled={!sceneId} onClick={openMarkerCreate}>
              {t('viewer.marker')}
            </Button>
            <Badge count={unresolvedCount} size="small">
              <Button size="small" disabled={!sceneId} onClick={openAlertDrawer}>
                {t('viewer.alertCenter')}
              </Button>
            </Badge>
            <Button size="small" disabled={!sceneId} onClick={openInsight}>
              {selected
                ? t('viewer.insightWithEntity', { name: selected.name })
                : t('viewer.insightScene')}
            </Button>
            {streaming ? (
              <Button size="small" danger onClick={stopStream}>
                {t('viewer.stopLive')}
              </Button>
            ) : (
              <Button
                size="small"
                type="primary"
                ghost
                disabled={!sceneId}
                onClick={() => void startStream()}
              >
                {t('viewer.subscribeLive')}
              </Button>
            )}
          </Space>
          <Badge
            status={streaming ? 'processing' : 'default'}
            text={
              streaming
                ? t('viewer.liveStatus', { count: bindings.length })
                : t('viewer.notSubscribed')
            }
          />
          {selected && (
            <Popconfirm
              title={t('viewer.deleteSelectedConfirm')}
              onConfirm={() => void removeEntity(selected)}
            >
              <Button size="small" danger>
                {t('viewer.deleteSelected')}
              </Button>
            </Popconfirm>
          )}
        </Space>
        <Tree<EntityNode>
          style={{ marginTop: 12 }}
          treeData={tree}
          defaultExpandAll
          selectedKeys={selected ? [selected.id] : []}
          onSelect={(keys) => {
            const key = keys[0];
            if (!key) return;
            const found = flatEntities.find((item) => item.entity.id === key);
            if (found) setSelected(found.entity);
          }}
        />
      </div>
      <div className="twin-viewer-canvas">
        <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
        <div className="twin-viewer-hint">
          {loadingModel ? t('viewer.loadingModel') : t('viewer.canvasHint')}
        </div>
        {streaming && (
          <div className="twin-live-panel">
            <h4>{t('viewer.livePanelTitle')}</h4>
            {liveItems.length === 0 && (
              <div className="twin-live-off">{t('viewer.waitingData')}</div>
            )}
            {liveItems.map((item) => (
              <div key={item.bindingId} className="twin-live-item">
                <Badge status={item.online ? 'success' : 'error'} />
                <span className="twin-live-code">{item.entityCode}</span>
                {!item.online && (
                  <span className="twin-live-off">{t('viewer.deviceOffline')}</span>
                )}
                {Object.entries(item.values).map(([key, value]) => (
                  <span key={key} className="twin-live-value">
                    {key}={String(value)}{' '}
                  </span>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
      {/* 实体编辑抽屉 */}
      <Drawer
        title={selected ? t('viewer.editEntity') : t('viewer.createEntity')}
        width={440}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        extra={
          <Space>
            <Button onClick={() => setDrawerOpen(false)}>{t('common.cancel')}</Button>
            <Button type="primary" onClick={() => void submit()}>
              {t('common.save')}
            </Button>
          </Space>
        }
      >
        <Form<EntityFormValues> form={form} layout="vertical">
          <Form.Item
            name="entityCode"
            label={t('common.code')}
            rules={[
              { required: true, message: t('viewer.entityCodeRequired') },
              {
                pattern: /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/,
                message: t('viewer.entityCodePattern'),
              },
            ]}
            extra={selected ? t('common.codeLocked') : t('viewer.entityCodeExtra')}
          >
            <Input disabled={!!selected} placeholder="boiler-01" />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('common.name')}
            rules={[{ required: true, message: t('viewer.entityNameRequired') }]}
          >
            <Input placeholder={t('viewer.entityNamePlaceholder')} maxLength={128} />
          </Form.Item>
          <Form.Item name="parentId" label={t('viewer.parentNode')}>
            <Select
              allowClear
              placeholder={t('viewer.parentPlaceholder')}
              options={flatEntities
                .filter((item) => item.entity.id !== selected?.id)
                .map((item) => ({
                  value: item.entity.id,
                  label: `${'　'.repeat(item.depth)}${item.entity.name}`,
                }))}
            />
          </Form.Item>
          <Form.Item
            name="modelFileId"
            label={t('viewer.modelFileId')}
            extra={t('viewer.modelFileExtra')}
          >
            <Input style={{ width: '100%' }} placeholder={t('viewer.modelFilePlaceholder')} />
          </Form.Item>
          <Form.Item
            name="transformJson"
            label={t('viewer.transformLabel')}
            rules={[
              {
                validator: (_, value: string | undefined) => {
                  if (!value) return Promise.resolve();
                  try {
                    JSON.parse(value);
                    return Promise.resolve();
                  } catch {
                    return Promise.reject(new Error(tt('common.notJson')));
                  }
                },
              },
            ]}
            extra={t('viewer.transformExtra')}
          >
            <Input.TextArea rows={3} placeholder='{"position":[0,0,0]}' />
          </Form.Item>
          <Form.Item name="sortOrder" label={t('viewer.sortOrder')}>
            <InputNumber style={{ width: 160 }} precision={0} />
          </Form.Item>
        </Form>
      </Drawer>
      {/* 数据绑定抽屉 */}
      <Drawer
        title={t('viewer.bindingTitle')}
        width={520}
        open={bindingDrawerOpen}
        onClose={() => setBindingDrawerOpen(false)}
        extra={
          <Space>
            <Button onClick={() => setBindingDrawerOpen(false)}>{t('common.close')}</Button>
            <Button type="primary" onClick={() => void submitBinding()}>
              {editingBinding ? t('common.saveChanges') : t('viewer.createBinding')}
            </Button>
          </Space>
        }
      >
        <Form<BindingFormValues> form={bindingForm} layout="vertical">
          <Form.Item
            name="entityId"
            label={t('viewer.bindingEntity')}
            rules={[{ required: true, message: t('viewer.entityRequired') }]}
          >
            <Select
              placeholder={t('viewer.selectEntity')}
              options={flatEntities.map((item) => ({
                value: item.entity.id,
                label: t('viewer.entityTreeTitle', {
                  name: item.entity.name,
                  code: item.entity.entityCode,
                }),
              }))}
            />
          </Form.Item>
          <Form.Item
            name="sourceType"
            label={t('viewer.sourceType')}
            rules={[{ required: true }]}
          >
            <Select
              disabled={!!editingBinding}
              options={[
                { value: 'iot_device', label: t('viewer.sourceIot') },
                { value: 'internal_api', label: t('viewer.sourceApi') },
              ]}
            />
          </Form.Item>
          <Form.Item noStyle shouldUpdate={(prev, next) => prev.sourceType !== next.sourceType}>
            {({ getFieldValue }) =>
              getFieldValue('sourceType') === 'internal_api' ? (
                <Form.Item
                  name="apiPath"
                  label={t('viewer.apiPath')}
                  rules={[{ required: true, message: t('viewer.apiPathRequired') }]}
                  extra={t('viewer.apiPathExtra')}
                >
                  <Input placeholder="/iot/internal/device/state?deviceId=1" />
                </Form.Item>
              ) : (
                <Form.Item
                  name="deviceId"
                  label={t('viewer.iotDevice')}
                  rules={[{ required: true, message: t('viewer.deviceRequired') }]}
                >
                  <Select
                    showSearch
                    optionFilterProp="label"
                    placeholder={t('viewer.selectDevice')}
                    options={devices.map((device) => ({
                      value: device.id,
                      label: device.nickname
                        ? t('viewer.deviceOption', {
                            name: device.deviceName,
                            nickname: device.nickname,
                          })
                        : device.deviceName,
                    }))}
                  />
                </Form.Item>
              )
            }
          </Form.Item>
          <Form.Item
            name="propertyMap"
            label={t('viewer.propertyMap')}
            rules={[
              {
                validator: (_, value: string | undefined) => {
                  if (!value) return Promise.resolve();
                  try {
                    const parsed = JSON.parse(value) as unknown;
                    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
                      return Promise.reject(new Error(tt('viewer.propertyMapObject')));
                    }
                    return Promise.resolve();
                  } catch {
                    return Promise.reject(new Error(tt('common.notJson')));
                  }
                },
              },
            ]}
            extra={t('viewer.propertyMapExtra')}
          >
            <Input.TextArea
              rows={3}
              placeholder='{"temperature":{"stateKey":"color","thresholds":[50,80]}}'
            />
          </Form.Item>
          <Form.Item
            name="confirmSeconds"
            label={t('viewer.confirmSeconds')}
            extra={t('viewer.confirmSecondsExtra')}
          >
            <InputNumber style={{ width: 180 }} min={0} max={3600} precision={0} />
          </Form.Item>
          <Form.Item
            name="recoveryDelta"
            label={t('viewer.recoveryDelta')}
            extra={t('viewer.recoveryDeltaExtra')}
          >
            <InputNumber style={{ width: 180 }} min={0} precision={2} />
          </Form.Item>
          <Form.Item
            name="pollIntervalMs"
            label={t('viewer.pollInterval')}
            extra={t('viewer.pollIntervalExtra')}
          >
            <InputNumber
              style={{ width: 180 }}
              min={1000}
              max={3600000}
              step={1000}
              precision={0}
            />
          </Form.Item>
          <Form.Item name="enabled" label={t('common.enabled')} valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
        <div style={{ marginTop: 16 }}>
          <h4 style={{ marginBottom: 8 }}>{t('viewer.sceneBindings', { count: bindings.length })}</h4>
          {bindings.map((binding) => (
            <div key={binding.id} className="twin-live-item">
              <Badge status={binding.enabled === 1 ? 'success' : 'default'} />
              <span className="twin-live-code">{binding.entityName ?? binding.entityCode}</span>
              <span className="twin-live-value">
                {t('viewer.bindingMeta', {
                  source:
                    binding.sourceType === 'iot_device'
                      ? t('viewer.bindingSourceDevice')
                      : t('viewer.bindingSourceApi'),
                  key: binding.bindKey,
                  interval: binding.pollIntervalMs,
                })}
              </span>
              <Space size="small" style={{ float: 'right' }}>
                <Button size="small" type="link" onClick={() => openBindingEdit(binding)}>
                  {t('common.edit')}
                </Button>
                <Popconfirm
                  title={t('viewer.deleteBindingConfirm')}
                  onConfirm={() => void removeBinding(binding)}
                >
                  <Button size="small" type="link" danger>
                    {t('common.delete')}
                  </Button>
                </Popconfirm>
              </Space>
            </div>
          ))}
        </div>
      </Drawer>
      {/* 标注抽屉（M3） */}
      <Drawer
        title={t('viewer.markerTitle')}
        width={520}
        open={markerDrawerOpen}
        onClose={() => {
          setMarkerDrawerOpen(false);
          setPicking(false);
        }}
        extra={
          <Space>
            <Button onClick={() => setMarkerDrawerOpen(false)}>{t('common.close')}</Button>
            <Button type="primary" onClick={() => void submitMarker()}>
              {editingMarker ? t('common.saveChanges') : t('viewer.createMarker')}
            </Button>
          </Space>
        }
      >
        <Form<MarkerFormValues> form={markerForm} layout="vertical">
          <Form.Item name="markerType" label={t('viewer.markerType')} rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'label', label: t('viewer.markerLabelType') },
                { value: 'hotspot', label: t('viewer.markerHotspotType') },
                { value: 'alarm', label: t('viewer.markerAlarmType') },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="entityId"
            label={t('viewer.markerEntity')}
            extra={t('viewer.markerEntityExtra')}
          >
            <Select
              allowClear
              placeholder={t('viewer.markerSceneAnchor')}
              options={flatEntities.map((item) => ({
                value: item.entity.id,
                label: t('viewer.entityTreeTitle', {
                  name: item.entity.name,
                  code: item.entity.entityCode,
                }),
              }))}
            />
          </Form.Item>
          <Form.Item
            name="content"
            label={t('viewer.markerContent')}
            extra={t('viewer.markerContentExtra')}
          >
            <Input placeholder={t('viewer.markerContentPlaceholder')} maxLength={1024} />
          </Form.Item>
          <Form.Item
            name="positionJson"
            label={t('viewer.position')}
            rules={[
              {
                validator: (_, value: string | undefined) => {
                  if (!value) return Promise.resolve();
                  try {
                    const parsed = JSON.parse(value) as unknown;
                    const object = parsed as Record<string, unknown>;
                    if (
                      !parsed ||
                      typeof parsed !== 'object' ||
                      Array.isArray(parsed) ||
                      !Number.isFinite(Number(object.x)) ||
                      !Number.isFinite(Number(object.y)) ||
                      !Number.isFinite(Number(object.z))
                    ) {
                      return Promise.reject(new Error(tt('viewer.positionObject')));
                    }
                    return Promise.resolve();
                  } catch {
                    return Promise.reject(new Error(tt('common.notJson')));
                  }
                },
              },
            ]}
            extra={t('viewer.positionExtra')}
          >
            <Input.TextArea rows={2} placeholder='{"x":0,"y":2,"z":0}' />
            <Space size="small" style={{ marginTop: 6 }}>
              <Button
                size="small"
                type={picking ? 'primary' : 'default'}
                onClick={() => setPicking((v) => !v)}
              >
                {picking ? t('viewer.exitPicking') : t('viewer.pickCoords')}
              </Button>
              {picking && <Tag color="processing">{t('viewer.pickingTag')}</Tag>}
            </Space>
          </Form.Item>
          <Form.Item
            name="linkUrl"
            label={t('viewer.linkUrl')}
            extra={t('viewer.linkUrlExtra')}
          >
            <Input placeholder="https://… /iot/devices" />
          </Form.Item>
          <Form.Item name="enabled" label={t('common.enabled')} valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
        <div style={{ marginTop: 16 }}>
          <h4 style={{ marginBottom: 8 }}>{t('viewer.sceneMarkers', { count: markers.length })}</h4>
          {markers.map((marker) => (
            <div key={marker.id} className="twin-live-item">
              <Badge
                status={marker.enabled === 1 ? 'success' : 'default'}
                color={MARKER_COLORS[marker.markerType]}
              />
              <span className="twin-live-code">
                {marker.content ?? t(MARKER_LABELS[marker.markerType])}
              </span>
              <span className="twin-live-value">
                {t(MARKER_LABELS[marker.markerType])}
                {marker.entityName
                  ? ` · ${marker.entityName}`
                  : t('viewer.markerSceneLevel')}
              </span>
              <Space size="small" style={{ float: 'right' }}>
                <Button size="small" type="link" onClick={() => openMarkerEdit(marker)}>
                  {t('common.edit')}
                </Button>
                <Popconfirm
                  title={t('viewer.deleteMarkerConfirm')}
                  onConfirm={() => void removeMarker(marker)}
                >
                  <Button size="small" type="link" danger>
                    {t('common.delete')}
                  </Button>
                </Popconfirm>
              </Space>
            </div>
          ))}
        </div>
      </Drawer>

      {/* 告警中心抽屉（6.06 M2 + 6.07 M2）：实时帧插入 + 历史/未恢复/确认 */}
      <Drawer
        title={
          <Space>
            <span>{t('viewer.alertCenterTitle')}</span>
            <Badge count={unresolvedCount} size="small" color="red" />
          </Space>
        }
        width={480}
        open={alertDrawerOpen}
        onClose={() => setAlertDrawerOpen(false)}
        extra={<Button onClick={() => void loadAlerts(alertFilter)}>{t('common.refresh')}</Button>}
      >
        <Radio.Group
          value={alertFilter}
          optionType="button"
          buttonStyle="solid"
          style={{ marginBottom: 12 }}
          options={[
            { label: t('scene.unresolved'), value: 'unresolved' },
            { label: t('viewer.filterAll'), value: 'all' },
          ]}
          onChange={(event) => {
            const mode = event.target.value as 'unresolved' | 'all';
            setAlertFilter(mode);
            void loadAlerts(mode);
          }}
        />
        <List
          size="small"
          dataSource={alerts}
          locale={{ emptyText: t('viewer.alertsEmpty') }}
          renderItem={(item) => {
            const meta = ALERT_LEVEL_META[item.level] ?? ALERT_LEVEL_META.normal;
            const isLiveItem = item.id.startsWith('live-');
            return (
              <List.Item
                actions={
                  !item.acked && !isLiveItem
                    ? [
                        <Button
                          key="ack"
                          size="small"
                          type="link"
                          onClick={() => void ackAlert(item)}
                        >
                          {t('common.confirm')}
                        </Button>,
                      ]
                    : undefined
                }
              >
                <div style={{ width: '100%' }}>
                  <Space wrap size={4}>
                    <Tag color={meta.color}>{t(meta.labelKey)}</Tag>
                    {item.acked && <Tag color="blue">{t('common.acked')}</Tag>}
                    <span style={{ fontWeight: 600 }}>
                      {item.entityCode ?? item.entityId ?? '-'}
                    </span>
                    <span>.{item.stateKey}</span>
                    <span>= {item.value ?? '-'}</span>
                    {item.thresholds?.length ? (
                      <span className="twin-live-off">
                        {t('common.thresholdsShort')} [{item.thresholds.join(', ')}]
                      </span>
                    ) : null}
                  </Space>
                  <div className="twin-live-off">
                    {item.createTime ?? '-'}
                    {item.resolved
                      ? ` · ${t('viewer.resolvedAt', { time: item.resolveTime ?? '-' })}`
                      : t('viewer.unresolvedSuffix')}
                    {item.acked
                      ? item.ackBy
                        ? ` · ${t('scene.ackTime', { time: item.ackTime ?? '-', user: item.ackBy })}`
                        : ` · ${t('scene.ackTimeNoUser', { time: item.ackTime ?? '-' })}`
                      : ''}
                  </div>
                </div>
              </List.Item>
            );
          }}
        />
      </Drawer>

      <Modal
        title={
          selected
            ? t('viewer.insightTitle', { name: selected.name })
            : t('viewer.insightTitleScene')
        }
        open={insightOpen}
        onCancel={() => !insightStreaming && setInsightOpen(false)}
        width={640}
        footer={
          <Space>
            <Button disabled={insightStreaming} onClick={() => setInsightOpen(false)}>
              {t('common.close')}
            </Button>
            {insightStreaming ? (
              <Button danger onClick={stopInsight}>
                {t('viewer.stop')}
              </Button>
            ) : (
              <Button type="primary" onClick={() => void askInsight()}>
                {insightText ? t('viewer.runInsightAgain') : t('viewer.startInsight')}
              </Button>
            )}
          </Space>
        }
      >
        <Input
          placeholder={t('viewer.questionPlaceholder')}
          value={insightQuestion}
          maxLength={500}
          showCount
          disabled={insightStreaming}
          onChange={(e) => setInsightQuestion(e.target.value)}
          onPressEnter={() => void askInsight()}
        />
        {(insightText || insightMeta) && (
          <div style={{ marginTop: 12 }}>
            {insightMeta && (
              <Space size="small" wrap style={{ marginBottom: 8 }}>
                {insightMeta.degraded && <Tag color="warning">{t('viewer.degraded')}</Tag>}
                <Tag>{t('viewer.tokens', { count: insightMeta.tokens })}</Tag>
                <Tag>{(insightMeta.elapsedMillis / 1000).toFixed(1)}s</Tag>
                {insightMeta.citations && insightMeta.citations.length > 0 && (
                  <Tag color="blue">
                    {t('viewer.citations', { count: insightMeta.citations.length })}
                  </Tag>
                )}
              </Space>
            )}
            <div
              style={{
                whiteSpace: 'pre-wrap',
                maxHeight: 380,
                overflowY: 'auto',
                padding: 12,
                background: 'rgba(128,128,128,0.08)',
                borderRadius: 8,
                fontSize: 13,
                lineHeight: 1.7,
              }}
            >
              {insightText || ''}
              {insightStreaming && <span className="insight-caret">▍</span>}
            </div>
          </div>
        )}
        {!insightText && !insightStreaming && !insightMeta && (
          <div style={{ marginTop: 12, color: 'rgba(128,128,128,0.9)', fontSize: 12 }}>
            {t('viewer.insightNotice', {
              scope: selected ? t('viewer.insightScopeEntity') : t('viewer.insightScopeScene'),
            })}
          </div>
        )}
        {insightStreaming && !insightText && (
          <div style={{ marginTop: 12, color: 'rgba(128,128,128,0.9)', fontSize: 12 }}>
            {t('viewer.insightStreaming')}
          </div>
        )}
      </Modal>
    </div>
  );
}
