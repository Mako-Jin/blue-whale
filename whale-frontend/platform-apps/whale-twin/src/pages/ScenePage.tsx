// 场景管理页：场景 CRUD（草稿→发布⇄停用）+ 发布快照（M3）+ 进入查看器入口
//
// 发布需填发布说明（可空），发布时后端把场景整包冻结进 twin_snapshot；
// 快照抽屉支持查看历史版本与回滚（场景须为草稿/停用态）。
// 实体编辑在 3D 查看器页完成（树形面板），本页只管场景元数据与生命周期。
//
// Wave 6.08 M2：工具栏挂「全局告警」角标（/twin/v1/alerts/summary，30s 轮询），
// 抽屉拉跨场景未恢复列表（/twin/v1/alerts/unresolved），条目带场景名可直接跳查看器，
// 也支持就地确认——不必先点进某个场景才知道平台在报警。

import { useCallback, useEffect, useMemo, useRef, useState, type UIEvent } from 'react';
import {
  App,
  Badge,
  Button,
  Checkbox,
  Drawer,
  Form,
  Input,
  List,
  Modal,
  Popconfirm,
  Radio,
  Select,
  Space,
  Spin,
  Switch,
  Table,
  Tag,
  Tooltip,
  TreeSelect,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import type { MessageKey } from '../i18n/messages';
import {
  alertApi,
  alertOverviewApi,
  notifyApi,
  sceneApi,
  snapshotApi,
  type AlertDispatchStatus,
  type SceneSaveRequest,
  type SceneVO,
  type SnapshotVO,
  type TwinAlertDispatchVO,
  type TwinAlertNotifySettingsRequest,
  type TwinAlertNotifySettingsVO,
  type TwinAlertSummaryVO,
  type TwinAlertVO,
  type TwinNotifyDeptVO,
  type TwinNotifyRecipientVO,
} from '../api/twin';

/** 状态 → 标签（颜色对齐 IoT 产品页口径）；标签只存词条键，渲染时现翻 */
const STATUS_TAG: Record<SceneVO['status'], { labelKey: MessageKey; color: string }> = {
  draft: { labelKey: 'scene.statusDraft', color: 'default' },
  published: { labelKey: 'scene.statusPublished', color: 'success' },
  disabled: { labelKey: 'scene.statusDisabled', color: 'warning' },
};

/** 告警级别 → 展示文案与配色（与查看器告警中心同口径：橙预警 / 红严重） */
const ALERT_LEVEL_META: Record<string, { color: string; labelKey: MessageKey }> = {
  critical: { color: 'red', labelKey: 'common.critical' },
  warn: { color: 'orange', labelKey: 'common.warn' },
  normal: { color: 'green', labelKey: 'common.normal' },
};

/** 总览列表一次拉取上限（与后端钳制值一致，超出时抽屉给「仅展示最近 N 条」提示） */
const OVERVIEW_LIMIT = 200;

/** 角标统计轮询间隔（无订阅时告警靠无头通道落库，前端只需低频对齐） */
const SUMMARY_POLL_MS = 30_000;

/** 选人下拉单页条数：首屏只拉一页，滚动到底再逐页追加（避免一次拉全量通讯录） */
const RECIPIENT_PAGE_SIZE = 20;

/** TreeSelect 节点（antd 用 title/value，后端给的是 name/id） */
interface DeptTreeNode {
  title: string;
  value: string;
  /** 懒加载：true = 叶子不显示展开箭头；false = 展开时触发 loadData */
  isLeaf?: boolean;
  children?: DeptTreeNode[];
}

/**
 * 部门树 → TreeSelect 数据。
 *
 * <p>全量模式（旧 departments）：children 有值就递归展开；懒加载模式
 * （departmentChildren）：后端只给一层 + hasChildren 标记，用 isLeaf 控制展开箭头，
 * 子节点等 antd 触发 loadData 时再挂上去。</p>
 *
 * @param nodes 后端部门节点（一层）
 * @returns TreeSelect 可消费的节点
 */
function toDeptTreeData(nodes: TwinNotifyDeptVO[]): DeptTreeNode[] {
  return nodes.map((node) => {
    const children =
      node.children && node.children.length > 0 ? toDeptTreeData(node.children) : undefined;
    return {
      title: node.name,
      value: node.id,
      children,
      isLeaf: node.hasChildren === undefined ? undefined : !node.hasChildren,
    };
  });
}

/** 把懒加载到的子节点挂到树上对应父节点（不可变更新，触发 TreeSelect 重渲染）。 */
function attachDeptChildren(
  nodes: TwinNotifyDeptVO[],
  parentId: string,
  children: TwinNotifyDeptVO[],
): TwinNotifyDeptVO[] {
  return nodes.map((node) => {
    if (node.id === parentId) {
      return { ...node, children };
    }
    if (node.children?.length) {
      return { ...node, children: attachDeptChildren(node.children, parentId, children) };
    }
    return node;
  });
}

interface Props {
  onOpenViewer: (sceneId: string) => void;
}

/** 表单值（antd Form 包装，字段与 SceneSaveRequest 对齐） */
interface SceneFormValues {
  code: string;
  name: string;
  description?: string;
  sceneConfig?: string;
}

export default function ScenePage({ onOpenViewer }: Props) {
  const { t } = useI18n();
  const { message } = App.useApp();
  const [rows, setRows] = useState<SceneVO[]>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState({ current: 1, size: 20, keyword: '' });
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<SceneVO | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form] = Form.useForm<SceneFormValues>();

  // ---- M3：发布说明 + 快照 ----
  const [publishTarget, setPublishTarget] = useState<SceneVO | null>(null);
  const [publishRemark, setPublishRemark] = useState('');
  const [snapshotScene, setSnapshotScene] = useState<SceneVO | null>(null);
  const [snapshots, setSnapshots] = useState<SnapshotVO[]>([]);
  const [snapshotDetail, setSnapshotDetail] = useState<SnapshotVO | null>(null);

  // ---- 6.08 M2：全局告警角标 + 跨场景总览抽屉 ----
  const [summary, setSummary] = useState<TwinAlertSummaryVO | null>(null);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [overviewRows, setOverviewRows] = useState<TwinAlertVO[]>([]);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewLevel, setOverviewLevel] = useState<'all' | 'critical' | 'warn'>('all');
  const [overviewUnackedOnly, setOverviewUnackedOnly] = useState(false);
  /** 抽屉的场景限定（从某一行角标点进来时只看该场景） */
  const [overviewScene, setOverviewScene] = useState<{ id: string; name: string } | null>(null);

  // ---- 6.10 M2：场景通知设置 + 投递记录 ----
  const [notifyScene, setNotifyScene] = useState<SceneVO | null>(null);
  const [notifySettings, setNotifySettings] = useState<TwinAlertNotifySettingsVO | null>(null);
  const [notifyLoading, setNotifyLoading] = useState(false);
  const [notifySaving, setNotifySaving] = useState(false);
  /** 本场景关闭 webhook / 站内信 / 恢复通知（后端 false = 关闭，null = 跟随全局） */
  const [webhookOff, setWebhookOff] = useState(false);
  const [inappOff, setInappOff] = useState(false);
  const [recoveryOff, setRecoveryOff] = useState(false);
  /** 场景级门槛：跟随全局 或 仅严重 */
  const [minLevelOverride, setMinLevelOverride] = useState<'follow' | 'critical'>('follow');
  /** 场景级静默窗口（HH:mm；空 = 跟随全局，只叠加不覆盖） */
  const [quietStart, setQuietStart] = useState('');
  const [quietEnd, setQuietEnd] = useState('');
  /** 接收人（6.11 M2：从 auth 通讯录选人，不再手填用户ID） */
  const [recipientIds, setRecipientIds] = useState<string[]>([]);
  const [recipientOptions, setRecipientOptions] = useState<TwinNotifyRecipientVO[]>([]);
  const [recipientLoading, setRecipientLoading] = useState(false);
  /** 6.12：按部门筛人（空 = 不限部门）+ 匹配总人数（用于提示「共 N 人」） */
  const [recipientDeptId, setRecipientDeptId] = useState<string | undefined>(undefined);
  const [recipientTotal, setRecipientTotal] = useState(0);
  /** 已加载到的页码 + 当前查询词/部门：滚动触底时按同一条件拉下一页 */
  const [recipientPage, setRecipientPage] = useState(1);
  const recipientQuery = useRef<{ keyword: string; deptId?: string }>({ keyword: '' });
  const [deptTree, setDeptTree] = useState<TwinNotifyDeptVO[]>([]);
  const [deptLoading, setDeptLoading] = useState(false);
  /** 选人搜索防抖句柄（每敲一个字就发请求会打爆 auth） */
  const recipientTimer = useRef<number | undefined>(undefined);
  const [dispatchRows, setDispatchRows] = useState<TwinAlertDispatchVO[]>([]);
  const [dispatchLoading, setDispatchLoading] = useState(false);
  const [dispatchStatus, setDispatchStatus] = useState<'all' | AlertDispatchStatus>('all');
  const [dispatchOpen, setDispatchOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await sceneApi.page({
        keyword: query.keyword || undefined,
        current: query.current,
        size: query.size,
      });
      setRows(page.records ?? []);
      setTotal(page.total ?? 0);
    } catch (error) {
      message.error(tt('runtime.sceneLoadFailed', { error: String(error) }));
    } finally {
      setLoading(false);
    }
  }, [message, query]);

  useEffect(() => {
    void load();
  }, [load]);

  /**
   * 静默重取当前页（不置 loading，轮询用）：失败保留上次数据。
   *
   * <p>行级告警角标随分页返回，告警恢复后角标需要跟着退，所以低频安静重取一次。</p>
   */
  const refreshQuiet = useCallback(async () => {
    try {
      const page = await sceneApi.page({
        keyword: query.keyword || undefined,
        current: query.current,
        size: query.size,
      });
      setRows(page.records ?? []);
      setTotal(page.total ?? 0);
    } catch {
      // 静默：角标刷新失败不影响当前列表
    }
  }, [query]);

  /**
   * 拉取平台级告警统计（角标数字）。
   *
   * @param silent 静默模式（轮询用；失败不改角标、不弹错误，避免后台刷屏）
   */
  const loadSummary = useCallback(
    async (silent = true) => {
      try {
        setSummary(await alertOverviewApi.summary());
      } catch (error) {
        if (!silent) {
          message.error(tt('runtime.summaryLoadFailed', { error: String(error) }));
        }
      }
    },
    [message],
  );

  // 角标：进页拉一次 + 低频轮询（告警由无头通道落库，不依赖是否有人开着查看器）
  // 行级角标随分页返回，轮询时静默重取一次列表，避免告警已恢复但角标还在
  useEffect(() => {
    void loadSummary();
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      void loadSummary();
      void refreshQuiet();
    }, SUMMARY_POLL_MS);
    return () => window.clearInterval(timer);
  }, [loadSummary, refreshQuiet]);

  /** 拉取跨场景未恢复列表（抽屉打开/刷新/确认后调用） */
  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    try {
      setOverviewRows(await alertOverviewApi.unresolved(OVERVIEW_LIMIT));
    } catch (error) {
      message.error(tt('runtime.overviewLoadFailed', { error: String(error) }));
    } finally {
      setOverviewLoading(false);
    }
  }, [message]);

  /**
   * 打开全局告警抽屉。
   *
   * @param scene 传入场景则只看该场景（行级角标点入），不传为全平台
   */
  const openOverview = (scene?: { id: string; name: string }) => {
    setOverviewScene(scene ?? null);
    setOverviewOpen(true);
    void loadOverview();
    void loadSummary();
  };

  /** 总览内就地确认：走场景维度确认接口（条目必带 sceneId） */
  const ackInOverview = async (item: TwinAlertVO) => {
    if (!item.sceneId) {
      message.warning(t('scene.ackMissingScene'));
      return;
    }
    try {
      await alertApi.ack(item.sceneId, item.id);
      message.success(t('runtime.alertAcked'));
      void loadOverview();
      void loadSummary();
      void refreshQuiet();
    } catch (error) {
      message.error(t('runtime.ackFailed', { error: String(error) }));
    }
  };

  /** 抽屉内本地过滤（场景 + 级别 + 未确认），不额外打接口 */
  const overviewView = useMemo(
    () =>
      overviewRows.filter(
        (item) =>
          (!overviewScene || item.sceneId === overviewScene.id) &&
          (overviewLevel === 'all' || item.level === overviewLevel) &&
          (!overviewUnackedOnly || !item.acked),
      ),
    [overviewRows, overviewScene, overviewLevel, overviewUnackedOnly],
  );

  /** 场景限定下有多少条告警没进本次加载（只在超出 200 条上限时非 0） */
  const overviewSceneMissing = useMemo(() => {
    if (!overviewScene) {
      return 0;
    }
    const row = rows.find((item) => item.id === overviewScene.id);
    if (!row) {
      return 0;
    }
    const loaded = overviewRows.filter((item) => item.sceneId === overviewScene.id).length;
    return Math.max((row.unresolvedAlerts ?? 0) - loaded, 0);
  }, [overviewScene, rows, overviewRows]);

  /**
   * 拉取接收人候选（远程搜索 + 滚动分页，失败静默：通讯录不可用时仍保留已选的人）。
   *
   * @param keyword 关键字（空 = 取前 20 人）
   * @param keep    需要保留显示的已选ID（旧配置里可能存在通讯录之外的人）
   * @param deptId  部门ID（可空 = 不限部门）
   * @param pageNo  页码（1 = 重置列表；>1 = 追加下一页）
   */
  const loadRecipients = useCallback(
    async (keyword: string, keep: string[] = [], deptId?: string, pageNo = 1) => {
      setRecipientLoading(true);
      try {
        const page = await notifyApi.recipients({
          keyword,
          deptId,
          current: pageNo,
          size: RECIPIENT_PAGE_SIZE,
        });
        setRecipientTotal(page.total);
        setRecipientPage(pageNo);
        setRecipientOptions((prev) => {
          // 第一页重置（换搜索词/换部门时旧结果不该残留）；后续页在已有选项上追加
          const merged = new Map<string, TwinNotifyRecipientVO>();
          const seed = pageNo <= 1 ? [] : prev;
          [...seed, ...page.records].forEach((item) => merged.set(item.id, item));
          keep.forEach((id) => {
            if (!merged.has(id)) {
              merged.set(id, { id, name: tt('scene.recipientFallbackName', { id }) });
            }
          });
          return [...merged.values()];
        });
      } catch {
        // 静默：选人只是辅助，拉不到就让用户看到已有的选项
      } finally {
        setRecipientLoading(false);
      }
    },
    [],
  );

  /**
   * 下拉滚动到底：按当前查询条件拉下一页。用 ref 里的查询条件而非闭包里的 state，
   * 避免防抖搜索还没写回 state 时触底拿到旧条件；已拉满或请求中则跳过。
   */
  const onRecipientPopupScroll = (e: UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    if (recipientLoading || recipientPage * RECIPIENT_PAGE_SIZE >= recipientTotal) return;
    if (target.scrollTop + target.clientHeight < target.scrollHeight - 20) return;
    const { keyword, deptId } = recipientQuery.current;
    void loadRecipients(keyword, recipientIds, deptId, recipientPage + 1);
  };

  /** 拉取部门树根节点（懒加载：展开时再逐层拉子节点；拉不到就保持为空，不影响按关键字搜） */
  const loadDepartments = useCallback(async () => {
    setDeptLoading(true);
    try {
      setDeptTree(await notifyApi.departmentChildren());
    } catch {
      // 静默：部门树只是筛选辅助
    } finally {
      setDeptLoading(false);
    }
  }, []);

  /**
   * TreeSelect 展开节点时按需拉直接子节点（antd loadData 契约）。
   *
   * @param node 被展开的节点（value = 部门ID）
   */
  const loadDeptChildren = useCallback(async (node: { value?: unknown }) => {
    if (node.value == null || node.value === '') return;
    const parentId = String(node.value);
    const children = await notifyApi.departmentChildren(parentId);
    setDeptTree((prev) => attachDeptChildren(prev, parentId, children));
  }, []);

  /**
   * 选人搜索（300ms 防抖）。
   *
   * @param keyword 输入的关键字
   */
  const searchRecipients = (keyword: string) => {
    if (recipientTimer.current) {
      window.clearTimeout(recipientTimer.current);
    }
    recipientTimer.current = window.setTimeout(() => {
      recipientQuery.current = { keyword, deptId: recipientDeptId };
      void loadRecipients(keyword, recipientIds, recipientDeptId, 1);
    }, 300);
  };

  /**
   * 切换部门筛选：清掉防抖中的搜索，立刻按新部门重拉第一页。
   *
   * @param deptId 部门ID（undefined = 不限部门）
   */
  const changeRecipientDept = (deptId?: string) => {
    if (recipientTimer.current) {
      window.clearTimeout(recipientTimer.current);
    }
    setRecipientDeptId(deptId);
    recipientQuery.current = { keyword: '', deptId };
    void loadRecipients('', recipientIds, deptId, 1);
  };

  /**
   * 打开场景通知设置抽屉（6.10 M2）：读回场景级配置并回填表单。
   *
   * @param scene 目标场景
   */
  const openNotify = async (scene: SceneVO) => {
    setNotifyScene(scene);
    setNotifySettings(null);
    setDispatchRows([]);
    setDispatchStatus('all');
    setNotifyLoading(true);
    try {
      const settings = await notifyApi.getSettings(scene.id);
      setNotifySettings(settings);
      setWebhookOff(settings.webhookEnabled === false);
      setInappOff(settings.inappEnabled === false);
      setRecoveryOff(settings.recoveryEnabled === false);
      setMinLevelOverride(settings.minLevel === 'critical' ? 'critical' : 'follow');
      setQuietStart(settings.quietStart ?? '');
      setQuietEnd(settings.quietEnd ?? '');
      setRecipientIds(settings.userIds);
      setRecipientDeptId(undefined);
      recipientQuery.current = { keyword: '' };
      void loadRecipients('', settings.userIds, undefined, 1);
      void loadDepartments();
    } catch (error) {
      message.error(t('runtime.notifyLoadFailed', { error: String(error) }));
    } finally {
      setNotifyLoading(false);
    }
  };

  /** 保存场景通知设置：null 表示清除该项、回到跟随全局 */
  const saveNotify = async () => {
    if (!notifyScene) {
      return;
    }
    const start = quietStart.trim();
    const end = quietEnd.trim();
    const timePattern = /^([01]?\d|2[0-3]):[0-5]\d$/;
    if (start || end) {
      if (!start || !end) {
        message.error(t('scene.quietBothRequired'));
        return;
      }
      if (!timePattern.test(start) || !timePattern.test(end)) {
        message.error(t('scene.quietFormat'));
        return;
      }
    }
    const body: TwinAlertNotifySettingsRequest = {
      webhookEnabled: webhookOff ? false : null,
      inappEnabled: inappOff ? false : null,
      recoveryEnabled: recoveryOff ? false : null,
      minLevel: minLevelOverride === 'critical' ? 'critical' : null,
      quietStart: start || null,
      quietEnd: end || null,
      userIds: recipientIds.length > 0 ? recipientIds.map((id) => Number(id)) : null,
    };
    setNotifySaving(true);
    try {
      setNotifySettings(await notifyApi.saveSettings(notifyScene.id, body));
      message.success(t('runtime.notifySaved'));
    } catch (error) {
      message.error(t('runtime.saveFailed', { error: String(error) }));
    } finally {
      setNotifySaving(false);
    }
  };

  /**
   * 拉取当前场景的投递记录。
   *
   * @param status 结果过滤（all = 全部）
   */
  const loadDispatches = useCallback(
    async (status: 'all' | AlertDispatchStatus) => {
      const sceneId = notifyScene?.id;
      if (!sceneId) {
        return;
      }
      setDispatchLoading(true);
      try {
        setDispatchRows(
          await notifyApi.dispatches(sceneId, {
            status: status === 'all' ? undefined : status,
            limit: 100,
          }),
        );
      } catch (error) {
        message.error(tt('runtime.dispatchLoadFailed', { error: String(error) }));
      } finally {
        setDispatchLoading(false);
      }
    },
    [message, notifyScene?.id],
  );

  /** 打开投递记录弹层（沿用当前抽屉里的场景） */
  const openDispatches = () => {
    setDispatchOpen(true);
    setDispatchStatus('all');
    void loadDispatches('all');
  };

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setDrawerOpen(true);
  };

  const openEdit = (scene: SceneVO) => {
    setEditing(scene);
    form.setFieldsValue({
      code: scene.code,
      name: scene.name,
      description: scene.description ?? undefined,
      sceneConfig: scene.sceneConfig ?? undefined,
    });
    setDrawerOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields();
    const body: SceneSaveRequest = {
      code: values.code.trim(),
      name: values.name.trim(),
      description: values.description?.trim() || undefined,
      sceneConfig: values.sceneConfig?.trim() || null,
    };
    try {
      if (editing) {
        await sceneApi.update(editing.id, body);
        message.success(t('runtime.sceneUpdated'));
      } else {
        await sceneApi.create(body);
        message.success(t('runtime.sceneCreated'));
      }
      setDrawerOpen(false);
      void load();
    } catch (error) {
      message.error(t('runtime.saveFailed', { error: String(error) }));
    }
  };

  const toggleStatus = async (scene: SceneVO) => {
    try {
      if (scene.status === 'published') {
        await sceneApi.disable(scene.id);
        message.success(t('runtime.sceneDisabled'));
        void load();
      } else {
        // 发布改走弹窗：支持填发布说明（后端冻结快照）
        setPublishTarget(scene);
        setPublishRemark('');
      }
    } catch (error) {
      message.error(t('runtime.actionFailed', { error: String(error) }));
    }
  };

  /** 确认发布（M3：发布说明随发布冻结进快照） */
  const confirmPublish = async () => {
    if (!publishTarget) return;
    try {
      await sceneApi.publish(publishTarget.id, { remark: publishRemark.trim() || undefined });
      message.success(t('runtime.scenePublished', { version: publishTarget.version }));
      setPublishTarget(null);
      setPublishRemark('');
      void load();
    } catch (error) {
      message.error(t('runtime.publishFailed', { error: String(error) }));
    }
  };

  /** 打开快照抽屉（M3） */
  const openSnapshots = async (scene: SceneVO) => {
    setSnapshotScene(scene);
    setSnapshots([]);
    try {
      setSnapshots(await snapshotApi.list(scene.id));
    } catch (error) {
      message.error(t('runtime.snapshotLoadFailed', { error: String(error) }));
    }
  };

  /** 回滚到指定快照（场景须为草稿/停用态，后端把守） */
  const rollback = async (snapshot: SnapshotVO) => {
    if (!snapshotScene) return;
    try {
      await snapshotApi.rollback(snapshotScene.id, snapshot.id);
      message.success(t('runtime.rolledBack', { version: snapshot.version }));
      setSnapshots(await snapshotApi.list(snapshotScene.id));
      void load();
    } catch (error) {
      message.error(t('runtime.rollbackFailed', { error: String(error) }));
    }
  };

  /** 查看快照整包 JSON（详情接口才携带） */
  const showSnapshotDetail = async (snapshot: SnapshotVO) => {
    if (!snapshotScene) return;
    try {
      setSnapshotDetail(await snapshotApi.get(snapshotScene.id, snapshot.id));
    } catch (error) {
      message.error(t('runtime.snapshotDetailFailed', { error: String(error) }));
    }
  };

  const remove = async (scene: SceneVO) => {
    try {
      await sceneApi.remove(scene.id);
      message.success(t('runtime.sceneDeleted'));
      void load();
    } catch (error) {
      message.error(t('runtime.deleteFailed', { error: String(error) }));
    }
  };

  const columns: ColumnsType<SceneVO> = [
    { title: t('common.code'), dataIndex: 'code', width: 160 },
    { title: t('common.name'), dataIndex: 'name', width: 180 },
    { title: t('common.description'), dataIndex: 'description', ellipsis: true },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 90,
      render: (status: SceneVO['status']) => {
        const tag = STATUS_TAG[status];
        return <Tag color={tag?.color ?? 'default'}>{tag ? t(tag.labelKey) : status}</Tag>;
      },
    },
    { title: t('common.version'), dataIndex: 'version', width: 70 },
    { title: t('scene.entityCount'), dataIndex: 'entityCount', width: 80 },
    {
      // 行级告警角标（6.09）：随分页一次带回，点开抽屉只看本场景
      title: t('scene.alerts'),
      key: 'alerts',
      width: 110,
      render: (_, scene) => {
        const unresolved = scene.unresolvedAlerts ?? 0;
        if (unresolved === 0) {
          return <span className="twin-live-off">—</span>;
        }
        const critical = scene.criticalAlerts ?? 0;
        const unacked = scene.unackedAlerts ?? 0;
        return (
          <Tooltip
            title={t('scene.alertsTooltip', { unresolved, critical, unacked })}
          >
            <Tag
              color={critical > 0 ? 'red' : 'orange'}
              style={{ cursor: 'pointer', marginInlineEnd: 0 }}
              onClick={() => openOverview({ id: scene.id, name: scene.name })}
            >
              {unresolved}
              {critical > 0 ? t('scene.alertTagCritical', { critical }) : ''}
            </Tag>
          </Tooltip>
        );
      },
    },
    { title: t('common.updateTime'), dataIndex: 'updateTime', width: 180 },
    {
      title: t('common.actions'),
      key: 'action',
      width: 370,
      render: (_, scene) => (
        <Space size="small">
          <Button size="small" type="link" onClick={() => onOpenViewer(scene.id)}>
            {t('common.view')}
          </Button>
          <Button
            size="small"
            type="link"
            disabled={scene.status === 'published'}
            onClick={() => openEdit(scene)}
          >
            {t('common.edit')}
          </Button>
          <Button size="small" type="link" onClick={() => void toggleStatus(scene)}>
            {scene.status === 'published' ? t('scene.disable') : t('scene.publish')}
          </Button>
          <Button size="small" type="link" onClick={() => void openSnapshots(scene)}>
            {t('scene.snapshots')}
          </Button>
          {/* 6.10 M2：通知设置与投递记录（运营配置，已发布场景也可改） */}
          <Button size="small" type="link" onClick={() => void openNotify(scene)}>
            {t('scene.notify')}
          </Button>
          <Popconfirm title={t('scene.deleteConfirm')} onConfirm={() => void remove(scene)}>
            <Button size="small" type="link" danger>
              {t('common.delete')}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  /** 投递记录列（结果/通道用标签，失败原因直接可读） */
  const dispatchColumns: ColumnsType<TwinAlertDispatchVO> = [
    { title: t('common.time'), dataIndex: 'createTime', width: 170 },
    {
      title: t('common.channel'),
      dataIndex: 'channel',
      width: 90,
      render: (channel: TwinAlertDispatchVO['channel']) => (
        <Tag color={channel === 'INAPP' ? 'blue' : 'geekblue'}>
          {channel === 'INAPP' ? t('common.inapp') : 'Webhook'}
        </Tag>
      ),
    },
    {
      title: t('common.result'),
      dataIndex: 'status',
      width: 90,
      render: (status: TwinAlertDispatchVO['status']) => {
        const meta =
          status === 'SUCCESS'
            ? { color: 'green', label: t('common.success') }
            : status === 'FAILED'
              ? { color: 'red', label: t('common.failed') }
              : { color: 'default', label: t('common.skipped') };
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: t('common.level'),
      dataIndex: 'level',
      width: 80,
      render: (level: string | null) => {
        const meta = ALERT_LEVEL_META[level ?? ''];
        return <Tag color={meta?.color ?? 'default'}>{meta ? t(meta.labelKey) : (level ?? '-')}</Tag>;
      },
    },
    { title: t('common.stateKey'), dataIndex: 'stateKey', width: 140, ellipsis: true },
    { title: t('common.target'), dataIndex: 'target', ellipsis: true },
    {
      title: t('common.failureReason'),
      dataIndex: 'errorMsg',
      ellipsis: true,
      render: (text: string | null) => text ?? '—',
    },
  ];

  return (
    <div>
      <Space style={{ marginBottom: 12 }} wrap>
        <Input.Search
          placeholder={t('scene.searchPlaceholder')}
          allowClear
          style={{ width: 260 }}
          onSearch={(keyword) => setQuery((prev) => ({ ...prev, keyword, current: 1 }))}
        />
        <Button type="primary" onClick={openCreate}>
          {t('scene.create')}
        </Button>
        {/* 全局告警角标（6.08 M2）：数字来自平台级统计，点开跨场景总览 */}
        <Tooltip
          title={
            summary
              ? t('scene.summaryTooltip', {
                  unresolved: summary.unresolved,
                  critical: summary.critical,
                  warn: summary.warn,
                  unacked: summary.unacked,
                })
              : t('scene.summaryLoading')
          }
        >
          <Badge
            count={summary?.unresolved ?? 0}
            size="small"
            offset={[2, -2]}
            color={summary && summary.critical > 0 ? 'red' : 'orange'}
          >
            <Button danger={!!summary && summary.critical > 0} onClick={() => openOverview()}>
              {t('scene.globalAlerts')}
            </Button>
          </Badge>
        </Tooltip>
        {summary && summary.unresolved > 0 && (
          <span className="twin-live-off">
            {t('scene.summaryLine', {
              critical: summary.critical,
              warn: summary.warn,
              unacked: summary.unacked,
            })}
          </span>
        )}
      </Space>
      <Table<SceneVO>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{
          current: query.current,
          pageSize: query.size,
          total,
          showSizeChanger: true,
          onChange: (current, size) => setQuery((prev) => ({ ...prev, current, size })),
        }}
      />
      <Drawer
        title={editing ? t('scene.editTitle') : t('scene.createTitle')}
        width={480}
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
        <Form<SceneFormValues> form={form} layout="vertical">
          <Form.Item
            name="code"
            label={t('common.code')}
            rules={[
              { required: true, message: t('scene.codeRequired') },
              {
                pattern: /^[a-z][a-z0-9-]{1,63}$/,
                message: t('scene.codePattern'),
              },
            ]}
            extra={editing ? t('common.codeLocked') : t('scene.codeExtra')}
          >
            <Input disabled={!!editing} placeholder="plant-demo" />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('common.name')}
            rules={[{ required: true, message: t('scene.nameRequired') }]}
          >
            <Input placeholder={t('scene.namePlaceholder')} maxLength={128} />
          </Form.Item>
          <Form.Item name="description" label={t('common.description')}>
            <Input.TextArea rows={2} maxLength={512} />
          </Form.Item>
          <Form.Item
            name="sceneConfig"
            label={t('scene.configLabel')}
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
            extra={t('scene.configExtra')}
          >
            <Input.TextArea rows={4} placeholder='{"backgroundColor":"#1a2b3c"}' />
          </Form.Item>
        </Form>
      </Drawer>
      {/* 发布确认弹窗（M3：发布说明冻结进快照） */}
      <Modal
        title={
          publishTarget
            ? t('scene.publishTitleFor', {
                name: publishTarget.name,
                version: publishTarget.version,
              })
            : t('scene.publishTitle')
        }
        open={!!publishTarget}
        onOk={() => void confirmPublish()}
        okText={t('scene.publish')}
        onCancel={() => setPublishTarget(null)}
        destroyOnHidden
      >
        <Input.TextArea
          rows={3}
          maxLength={256}
          placeholder={t('scene.publishRemarkPlaceholder')}
          value={publishRemark}
          onChange={(event) => setPublishRemark(event.target.value)}
        />
        <p style={{ marginTop: 8, color: '#999', marginBottom: 0 }}>
          {t('scene.publishNotice')}
        </p>
      </Modal>
      {/* 快照抽屉（M3） */}
      <Drawer
        title={
          snapshotScene
            ? t('scene.snapshotsTitleFor', { name: snapshotScene.name })
            : t('scene.snapshotsTitle')
        }
        width={560}
        open={!!snapshotScene}
        onClose={() => setSnapshotScene(null)}
      >
        {snapshots.length === 0 && (
          <div style={{ color: '#999' }}>{t('scene.snapshotsEmpty')}</div>
        )}
        {snapshots.map((snapshot) => (
          <div key={snapshot.id} className="twin-live-item" style={{ marginBottom: 8 }}>
            <Tag color="blue">v{snapshot.version}</Tag>
            <span className="twin-live-code">{snapshot.remark || t('scene.remarkEmpty')}</span>
            <span className="twin-live-value">{snapshot.publishTime ?? ''}</span>
            <Space size="small" style={{ float: 'right' }}>
              <Button size="small" type="link" onClick={() => void showSnapshotDetail(snapshot)}>
                {t('common.view')}
              </Button>
              <Popconfirm
                title={t('scene.rollbackConfirm', { version: snapshot.version })}
                description={t('scene.rollbackDescription')}
                onConfirm={() => void rollback(snapshot)}
              >
                <Button size="small" type="link" disabled={snapshotScene?.status === 'published'}>
                  {t('scene.rollback')}
                </Button>
              </Popconfirm>
            </Space>
          </div>
        ))}
        {snapshotScene?.status === 'published' && (
          <p style={{ color: '#faad14' }}>{t('scene.publishedHint')}</p>
        )}
      </Drawer>
      {/* 快照整包 JSON 预览 */}
      <Modal
        title={
          snapshotDetail
            ? t('scene.snapshotDetailTitleFor', { version: snapshotDetail.version })
            : t('scene.snapshotDetailTitle')
        }
        open={!!snapshotDetail}
        footer={null}
        onCancel={() => setSnapshotDetail(null)}
        width={720}
      >
        <pre
          style={{
            maxHeight: 420,
            overflow: 'auto',
            background: '#0f1a24',
            color: '#9fd8cf',
            padding: 12,
            borderRadius: 6,
            fontSize: 12,
          }}
        >
          {snapshotDetail?.snapshotJson
            ? JSON.stringify(JSON.parse(snapshotDetail.snapshotJson), null, 2)
            : ''}
        </pre>
      </Modal>
      {/* 全局告警总览抽屉（6.08 M2）：跨场景未恢复列表，可就地确认或跳查看器 */}
      <Drawer
        title={
          <Space>
            <span>{t('scene.overviewTitle')}</span>
            {summary && (
              <Tag color={summary.critical > 0 ? 'red' : 'orange'}>{summary.unresolved}</Tag>
            )}
          </Space>
        }
        width={560}
        open={overviewOpen}
        onClose={() => setOverviewOpen(false)}
        extra={
          <Button
            loading={overviewLoading}
            onClick={() => {
              void loadOverview();
              void loadSummary(false);
            }}
          >
            {t('common.refresh')}
          </Button>
        }
      >
        <Space size={16} style={{ marginBottom: 12 }} wrap>
          <span>
            {t('scene.unresolved')} <strong>{summary?.unresolved ?? 0}</strong>
          </span>
          <span style={{ color: '#e74c3c' }}>
            {t('common.critical')} {summary?.critical ?? 0}
          </span>
          <span style={{ color: '#fa8c16' }}>
            {t('common.warn')} {summary?.warn ?? 0}
          </span>
          <span>
            {t('scene.unacked')} {summary?.unacked ?? 0}
          </span>
        </Space>
        {overviewScene && (
          <div style={{ marginBottom: 8 }}>
            <Tag color="geekblue" closable onClose={() => setOverviewScene(null)}>
              {t('scene.onlyScene', { name: overviewScene.name })}
            </Tag>
          </div>
        )}
        <Space style={{ marginBottom: 12 }} wrap>
          <Radio.Group
            size="small"
            value={overviewLevel}
            optionType="button"
            buttonStyle="solid"
            options={[
              { label: t('common.all'), value: 'all' },
              { label: t('common.critical'), value: 'critical' },
              { label: t('common.warn'), value: 'warn' },
            ]}
            onChange={(event) =>
              setOverviewLevel(event.target.value as 'all' | 'critical' | 'warn')
            }
          />
          <Checkbox
            checked={overviewUnackedOnly}
            onChange={(event) => setOverviewUnackedOnly(event.target.checked)}
          >
            {t('scene.unackedOnly')}
          </Checkbox>
        </Space>
        <List
          size="small"
          loading={overviewLoading}
          dataSource={overviewView}
          locale={{ emptyText: t('scene.overviewEmpty') }}
          renderItem={(item) => {
            const meta = ALERT_LEVEL_META[item.level] ?? ALERT_LEVEL_META.normal;
            return (
              <List.Item
                actions={[
                  ...(item.acked
                    ? []
                    : [
                        <Button
                          key="ack"
                          size="small"
                          type="link"
                          onClick={() => void ackInOverview(item)}
                        >
                          {t('common.confirm')}
                        </Button>,
                      ]),
                  ...(item.sceneId
                    ? [
                        <Button
                          key="open"
                          size="small"
                          type="link"
                          onClick={() => {
                            const target = item.sceneId;
                            if (target) {
                              setOverviewOpen(false);
                              onOpenViewer(target);
                            }
                          }}
                        >
                          {t('common.view')}
                        </Button>,
                      ]
                    : []),
                ]}
              >
                <div style={{ width: '100%' }}>
                  <Space wrap size={4}>
                    <Tag color={meta.color}>{t(meta.labelKey)}</Tag>
                    {item.acked && <Tag color="blue">{t('common.acked')}</Tag>}
                    <Tag color="geekblue">
                      {item.sceneName ?? item.sceneCode ?? t('common.unknownScene')}
                    </Tag>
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
                    {item.acked
                      ? item.ackBy
                        ? ` · ${t('scene.ackTime', { time: item.ackTime ?? '-', user: item.ackBy })}`
                        : ` · ${t('scene.ackTimeNoUser', { time: item.ackTime ?? '-' })}`
                      : ` · ${t('scene.awaitingAck')}`}
                  </div>
                </div>
              </List.Item>
            );
          }}
        />
        {overviewRows.length >= OVERVIEW_LIMIT && (
          <p style={{ color: '#faad14', marginTop: 12, marginBottom: 0 }}>
            {t('scene.overviewLimited', { limit: OVERVIEW_LIMIT })}
          </p>
        )}
        {overviewSceneMissing > 0 && (
          <p style={{ color: '#faad14', marginTop: 12, marginBottom: 0 }}>
            {t('scene.overviewMissing', { count: overviewSceneMissing })}
          </p>
        )}
      </Drawer>

      {/* 6.10 M2：场景级通知设置（通道开关 / 门槛 / 接收人） */}
      <Drawer
        title={
          notifyScene ? t('scene.notifyTitleFor', { name: notifyScene.name }) : t('scene.notifyTitle')
        }
        width={460}
        open={!!notifyScene}
        onClose={() => setNotifyScene(null)}
        extra={
          <Space>
            <Button onClick={openDispatches}>{t('scene.dispatches')}</Button>
            <Button type="primary" loading={notifySaving} onClick={() => void saveNotify()}>
              {t('common.save')}
            </Button>
          </Space>
        }
      >
        {notifyLoading || !notifySettings ? (
          <Spin />
        ) : (
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            <div className="twin-live-off">
              {t('scene.globalScope', {
                webhook: notifySettings.globalWebhookReady
                  ? t('scene.scopeConfigured')
                  : t('scene.scopeNotConfigured'),
                inapp: notifySettings.globalInappEnabled
                  ? t('scene.scopeOn')
                  : t('scene.scopeOff'),
                minLevel:
                  notifySettings.globalMinLevel === 'critical'
                    ? t('scene.scopeCriticalOnly')
                    : t('scene.scopeWarnAndAbove'),
                recovery: notifySettings.globalRecoveryEnabled
                  ? t('scene.scopeOn')
                  : t('scene.scopeClosed'),
                quiet:
                  notifySettings.globalQuietStart && notifySettings.globalQuietEnd
                    ? `${notifySettings.globalQuietStart}–${notifySettings.globalQuietEnd}`
                    : t('scene.scopeQuietDisabled'),
              })}
              <br />
              {t('scene.scopeHint')}
            </div>
            <div>
              <div style={{ marginBottom: 8 }}>{t('scene.webhookOffLabel')}</div>
              <Space>
                <Switch checked={webhookOff} onChange={setWebhookOff} />
                <Tag color={notifySettings.effectiveWebhookEnabled ? 'green' : 'default'}>
                  {notifySettings.effectiveWebhookEnabled
                    ? t('scene.willSend')
                    : t('scene.willNotSend')}
                </Tag>
              </Space>
            </div>
            <div>
              <div style={{ marginBottom: 8 }}>{t('scene.inappOffLabel')}</div>
              <Space>
                <Switch checked={inappOff} onChange={setInappOff} />
                <Tag color={notifySettings.effectiveInappEnabled ? 'green' : 'default'}>
                  {notifySettings.effectiveInappEnabled
                    ? t('scene.willSend')
                    : t('scene.willNotSend')}
                </Tag>
              </Space>
            </div>
            <div>
              <div style={{ marginBottom: 8 }}>{t('scene.minLevelLabel')}</div>
              <Radio.Group
                value={minLevelOverride}
                onChange={(event) => setMinLevelOverride(event.target.value)}
              >
                <Radio value="follow">{t('scene.followGlobal')}</Radio>
                <Radio value="critical">{t('scene.scopeCriticalOnly')}</Radio>
              </Radio.Group>
              <div className="twin-live-off" style={{ marginTop: 4 }}>
                {t('scene.effective', {
                  value:
                    notifySettings.effectiveMinLevel === 'critical'
                      ? t('scene.scopeCriticalOnly')
                      : t('scene.scopeWarnAndAbove'),
                })}
              </div>
            </div>
            <div>
              <div style={{ marginBottom: 8 }}>{t('scene.recipients')}</div>
              <TreeSelect
                style={{ width: '100%', marginBottom: 8 }}
                placeholder={t('scene.deptPlaceholder')}
                value={recipientDeptId}
                onChange={changeRecipientDept}
                treeData={toDeptTreeData(deptTree)}
                loadData={loadDeptChildren}
                loading={deptLoading}
                allowClear
                showSearch
                treeNodeFilterProp="title"
                treeDefaultExpandAll={false}
              />
              <Select
                mode="multiple"
                style={{ width: '100%' }}
                placeholder={t('scene.recipientPlaceholder')}
                value={recipientIds}
                loading={recipientLoading}
                showSearch
                filterOption={false}
                onSearch={searchRecipients}
                onPopupScroll={onRecipientPopupScroll}
                onChange={(value: string[]) => setRecipientIds(value)}
                options={recipientOptions.map((item) => ({
                  value: item.id,
                  label: item.deptName
                    ? t('scene.recipientOption', { name: item.name, dept: item.deptName })
                    : item.name,
                }))}
              />
              <div className="twin-live-off" style={{ marginTop: 4 }}>
                {notifySettings.fallbackToCreator
                  ? t('scene.fallbackCreator')
                  : t('scene.recipientCount', { count: notifySettings.userIds.length })}
                {recipientTotal > 0 ? t('scene.recipientMatched', { total: recipientTotal }) : ''}
              </div>
            </div>
            <div>
              <div style={{ marginBottom: 8 }}>{t('scene.recoveryOffLabel')}</div>
              <Space>
                <Switch checked={recoveryOff} onChange={setRecoveryOff} />
                <Tag color={notifySettings.effectiveRecoveryEnabled ? 'green' : 'default'}>
                  {notifySettings.effectiveRecoveryEnabled
                    ? t('scene.recoveryOn')
                    : t('scene.recoveryMuted')}
                </Tag>
              </Space>
              <div className="twin-live-off" style={{ marginTop: 4 }}>
                {t('scene.recoveryHint')}
              </div>
            </div>
            <div>
              <div style={{ marginBottom: 8 }}>{t('scene.quietLabel')}</div>
              <Space>
                <Input
                  value={quietStart}
                  onChange={(event) => setQuietStart(event.target.value)}
                  placeholder="22:00"
                  style={{ width: 110 }}
                  allowClear
                />
                <span>{t('scene.quietTo')}</span>
                <Input
                  value={quietEnd}
                  onChange={(event) => setQuietEnd(event.target.value)}
                  placeholder="08:00"
                  style={{ width: 110 }}
                  allowClear
                />
                {notifySettings.quietNow && <Tag color="blue">{t('scene.quietNow')}</Tag>}
              </Space>
              <div className="twin-live-off" style={{ marginTop: 4 }}>
                {t('scene.quietHint', {
                  tail: notifySettings.quietCriticalBypass
                    ? t('scene.quietCriticalBypass')
                    : t('scene.quietBlocksCritical'),
                })}
              </div>
            </div>
          </Space>
        )}
      </Drawer>

      {/* 6.10 M2：投递记录（twin_alert_dispatch 场景维度） */}
      <Modal
        title={
          notifyScene
            ? t('scene.dispatchTitleFor', { name: notifyScene.name })
            : t('scene.dispatchTitle')
        }
        open={dispatchOpen}
        width={920}
        footer={null}
        onCancel={() => setDispatchOpen(false)}
      >
        <Space style={{ marginBottom: 12 }}>
          <Select<'all' | AlertDispatchStatus>
            value={dispatchStatus}
            style={{ width: 160 }}
            onChange={(value) => {
              setDispatchStatus(value);
              void loadDispatches(value);
            }}
            options={[
              { value: 'all', label: t('common.allResults') },
              { value: 'SUCCESS', label: t('common.success') },
              { value: 'FAILED', label: t('common.failed') },
              { value: 'SKIPPED', label: t('common.skipped') },
            ]}
          />
          <Button onClick={() => void loadDispatches(dispatchStatus)}>{t('common.refresh')}</Button>
          <span className="twin-live-off">{t('scene.dispatchLimit')}</span>
        </Space>
        <Table<TwinAlertDispatchVO>
          rowKey="id"
          size="small"
          loading={dispatchLoading}
          columns={dispatchColumns}
          dataSource={dispatchRows}
          pagination={{ pageSize: 10, showSizeChanger: false }}
        />
      </Modal>
    </div>
  );
}
