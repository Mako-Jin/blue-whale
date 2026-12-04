/**
 * 全城屏风接线（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>31 块屏风：入城须知、数枢殿总控、皇城九殿、内城十二坊、外城九处，外加影戏院幕布、
 * 舆图司地面舆图与观星台浑天仪。每块屏风都挂一页真业务页（`mountScreenPage`），
 * 题头灯与标题由业务页状态回调驱动；位置来自布局数据现算，不手抄坐标。</p>
 *
 * <p><b>屏风坏了不该带崩整座城</b>：整段装配包在 try/catch 里，失败只打一行
 * `[screen] setup failed`，城还是能走能看的，只是没有界面。</p>
 */

import * as THREE from 'three';
import type { ScreenHandle, ScreenLayerHandle } from './screen';
import { mountScreenPage, type ScreenPageHandle } from './screenpage';
import {
  PURCHASE_ORDER_PAGE,
  STOCK_BATCH_PAGE,
  HUB_HALLS_PAGE,
  LOGIN_HISTORY_PAGE,
  PAY_ORDER_PAGE,
  FILE_ASSET_PAGE,
  JOB_INFO_PAGE,
  PROCESS_INSTANCE_PAGE,
  FORM_DEFINITION_PAGE,
  MESSAGE_RECORD_PAGE,
  AUDIT_LOG_PAGE,
  WORK_ORDER_PAGE,
  WORK_ORDER_TASK_PAGE,
  PRODUCTION_REPORT_PAGE,
  ATTENDANCE_DAILY_PAGE,
  CUSTOMER_PAGE,
  DEVICE_PAGE,
  COURSE_PAGE,
  PART_PAGE,
  PROJECT_PAGE,
  CONTRACT_PAGE,
  MEMBER_PAGE,
  SPACE_PAGE,
  ORDER_PAGE,
  SONG_PAGE,
  CONTENT_PAGE,
  THREAD_PAGE,
  MAIL_PAGE,
  IM_PAGE,
  MAP_FENCE_PAGE,
  TWIN_SCENE_PAGE,
  AGENT_CONVERSATION_PAGE,
  ASST_DEFINITION_PAGE,
  ARCHIVE_ITEM_PAGE,
} from './screenpages';
import { createStageScreen, type StageScreenHandle } from './stagescreen';
import {
  createMapGround,
  fetchFenceShapes,
  MAP_GROUND_D,
  MAP_GROUND_W,
  type MapGroundHandle,
} from './mapground';
import { createOrrery, fetchPublishedScene, fetchSceneMarkers, type OrreryHandle } from './orrery';
import { ct } from './city-terms';
import { PALACES } from './layout';

/** 装配所需的宿主能力：屏风层、场景、两份材质、取令牌与权限。 */
export interface CityScreensDeps {
  screens: ScreenLayerHandle;
  scene: THREE.Scene;
  mats: { stone: THREE.Material; wallDark: THREE.Material };
  /** 取当前令牌（调试令牌优先，其次基座注入）；无令牌时业务页走离线态 */
  getToken: () => string | null;
  getPermissions?: () => string[] | null;
}

/** 装配产物：屏风页分派 + 三个"晚到"句柄（幕布/地面舆图/浑天仪）。 */
export interface CityScreens {
  /** 屏风 id → 业务页句柄（不带 id 时落到户部，S4 老脚本依赖这个默认） */
  pageOf: (id?: string) => ScreenPageHandle | null;
  /** 释放幕布 / 地面舆图 / 浑天仪与它们的重试定时器（卸载时调用一次） */
  dispose: () => void;
  /** 由主循环/探针/dispose 读写，所以放在可变持有对象里 */
  state: {
    stageScreen: StageScreenHandle | null;
    yutuGround: MapGroundHandle | null;
    guanxingOrrery: OrreryHandle | null;
  };
}

/**
 * 坊的屏风落位：从布局数据现算，不手抄坐标。
 *
 * <p>内城坊的台基深 15.2 米（`(d + 9) × scale`），坊墙内缘只剩不到 2 米，
 * 屏风放不进台基里（CSS3D 不做深度测试，插进台基看着就是浮在半空）。
 * 所以沿殿的**正面法线**退到台基外、坊门内的那条地上，再沿切向偏一点避开台阶。</p>
 *
 * <p>两个偏移量是 S4 在户部实测出来的（落点 15.2 / 64.6，屏风底边投影确实踩在地面）。
 * 12 坊几何完全一致，公式套在 {@link PALACES} 上就能得到各自的落点；
 * 户部仍保留那组实测字面量（公式的来源），其余各坊一律用本函数，
 * 免得十二组坐标各写各的、改一处忘十一处。</p>
 *
 * @param nodeKey 坊的节点 key
 * @returns 屏风位置与朝向；找不到该坊时返回 null（宁可少一块屏，也不要摆错位置）
 */
export function districtScreenPose(
  nodeKey: string,
): { x: number; z: number; facing: number } | null {
  const palace = PALACES.find((item) => item.nodeKey === nodeKey);
  if (!palace) {
    return null;
  }
  // front 是正面法线（朝城内），lateral 是它的右法线；与 createPalace 的 yaw 同口径
  const frontX = Math.sin(palace.yaw);
  const frontZ = Math.cos(palace.yaw);
  const lateralX = Math.cos(palace.yaw);
  const lateralZ = -Math.sin(palace.yaw);
  return {
    x: palace.x + 9.67 * frontX + 2.04 * lateralX,
    z: palace.z + 9.67 * frontZ + 2.04 * lateralZ,
    facing: palace.yaw,
  };
}

/** 入城须知正文（挂载与语言切换共用一份，避免两处文案各改各的） */
function renderNoticeBody(body: HTMLElement): void {
  body.innerHTML = `
          <p style="margin:0 0 .5em">${ct('城中殿坊皆可查看。走近立屏，<b>点击</b>或按 <b>E</b> 入内。')}</p>
          <p style="margin:0;color:rgba(96,74,42,.85);font-size:.92em">
            ${ct('皇城九殿司中枢，内城十二坊理业务，外城九处备游观。')}
          </p>`;
}

/** 装配全城屏风。失败只记一行日志，返回空分派（城照常能走）。 */
export function setupCityScreens(deps: CityScreensDeps): CityScreens {
  const { screens, scene, mats, getToken, getPermissions } = deps;
  const state: CityScreens['state'] = { stageScreen: null, yutuGround: null, guanxingOrrery: null };

  /** 户部屏风与其业务页句柄：题头灯与标题由业务页回调驱动，调试探针也要用 */
  let hubuScreen: ScreenHandle | null = null;
  let hubuPage: ScreenPageHandle | null = null;

  /** 数枢殿总控屏与它的业务页句柄（同上） */
  let shushuScreen: ScreenHandle | null = null;
  let shushuPage: ScreenPageHandle | null = null;

  /** 枢密殿（S5/T5.2）屏风与其业务页句柄（同上） */
  let shumiScreen: ScreenHandle | null = null;
  let shumiPage: ScreenPageHandle | null = null;

  /** 度支殿（S5/T5.3）屏风与其业务页句柄（同上） */
  let duzhiScreen: ScreenHandle | null = null;
  let duzhiPage: ScreenPageHandle | null = null;

  /** 藏书殿（S5/T5.4）屏风与其业务页句柄（同上） */
  let cangshuScreen: ScreenHandle | null = null;
  let cangshuPage: ScreenPageHandle | null = null;

  /** 时辰殿（S5/T5.5）屏风与其业务页句柄（同上） */
  let shichenScreen: ScreenHandle | null = null;
  let shichenPage: ScreenPageHandle | null = null;

  /** 政事殿（S5/T5.6）屏风与其业务页句柄（同上） */
  let zhengshiScreen: ScreenHandle | null = null;
  let zhengshiPage: ScreenPageHandle | null = null;

  /** 考功殿（S5/T5.7）屏风与其业务页句柄（同上） */
  let kaogongScreen: ScreenHandle | null = null;
  let kaogongPage: ScreenPageHandle | null = null;

  /** 通政殿（S5/T5.8）屏风与其业务页句柄（同上） */
  let tongzhengScreen: ScreenHandle | null = null;
  let tongzhengPage: ScreenPageHandle | null = null;

  /** 起居殿（S5/T5.9）屏风与其业务页句柄（同上） */
  let qijuScreen: ScreenHandle | null = null;
  let qijuPage: ScreenPageHandle | null = null;

  /** 工部坊（S6/T6.4）屏风与其业务页句柄（同上） */
  let gongbuScreen: ScreenHandle | null = null;
  let gongbuPage: ScreenPageHandle | null = null;

  /** 吏部坊（S6/T6.7）屏风与其业务页句柄（同上） */
  let libuScreen: ScreenHandle | null = null;
  let libuPage: ScreenPageHandle | null = null;

  /** 礼部坊（S6/T6.10）屏风与其业务页句柄：节点 key 是 `libu-ritual-hall`，
      与吏部的 `libu-hall` 只差一词——布局里两坊同高对称（z=±19.67），
      变量名必须能区分，否则半年后没人看得出哪块屏是哪个坊的 */
  let libuRitualScreen: ScreenHandle | null = null;
  let libuRitualPage: ScreenPageHandle | null = null;

  /** 兵部坊（S6/T6.13）屏风与其业务页句柄（同上） */
  let bingbuScreen: ScreenHandle | null = null;
  let bingbuPage: ScreenPageHandle | null = null;

  /** 杏坛坊（S6/T6.16）屏风与其业务页句柄（同上） */
  let xingtanScreen: ScreenHandle | null = null;
  let xingtanPage: ScreenPageHandle | null = null;

  /** 将作坊（S6/T6.19）屏风与其业务页句柄（同上） */
  let jiangzuoScreen: ScreenHandle | null = null;
  let jiangzuoPage: ScreenPageHandle | null = null;

  /** 营造坊（S6/T6.22）屏风与其业务页句柄（同上） */
  let yingzaoScreen: ScreenHandle | null = null;
  let yingzaoPage: ScreenPageHandle | null = null;

  /** 盟府（S6/T6.25）屏风与其业务页句柄（同上） */
  let mengfuScreen: ScreenHandle | null = null;
  let mengfuPage: ScreenPageHandle | null = null;

  /** 宣抚坊（S6/T6.28）屏风与其业务页句柄（同上） */
  let xuanfuScreen: ScreenHandle | null = null;
  let xuanfuPage: ScreenPageHandle | null = null;

  /** 翰林院（S6/T6.31）屏风与其业务页句柄（同上） */
  let hanlinScreen: ScreenHandle | null = null;
  let hanlinPage: ScreenPageHandle | null = null;

  /** 市舶司（S6/T6.34）屏风与其业务页句柄（同上） */
  let shiboScreen: ScreenHandle | null = null;
  let shiboPage: ScreenPageHandle | null = null;

  /** 乐坊（S7/T7.1）屏风与其业务页句柄（同上） */
  let yuefangScreen: ScreenHandle | null = null;
  let yuefangPage: ScreenPageHandle | null = null;

  /** 影戏院（S7/T7.2）屏风与其业务页句柄（同上） */
  let yingxiScreen: ScreenHandle | null = null;
  let yingxiPage: ScreenPageHandle | null = null;

  /** 影戏院幕布（视频纹理，S7/T7.2）：主循环每帧喂一次距离，走远即停 */

  /** 清议堂（S7/T7.3）屏风与其业务页句柄（同上） */
  let qingyiScreen: ScreenHandle | null = null;
  let qingyiPage: ScreenPageHandle | null = null;

  /** 邮驿（S7/T7.4）屏风与其业务页句柄（同上） */
  let youyiScreen: ScreenHandle | null = null;
  let youyiPage: ScreenPageHandle | null = null;
  let chuanxinScreen: ScreenHandle | null = null;
  let chuanxinPage: ScreenPageHandle | null = null;

  /** 舆图司（S7/T7.6）屏风与其业务页句柄（同上） */
  let yutuScreen: ScreenHandle | null = null;
  let yutuPage: ScreenPageHandle | null = null;

  /** 舆图司殿前的地面舆图（围栏按真实经纬度缩绘）与它的重试计时器 */
  let yutuGroundTimer: number | null = null;

  /* 观星台（S7/T7.7）：屏风 + 台前的浑天仪（3D 场景嵌入） */
  let guanxingScreen: ScreenHandle | null = null;
  let guanxingPage: ScreenPageHandle | null = null;
  let guanxingTimer: number | null = null;

  /* 智囊院（S7/T7.8）：一院两司共用一块屏（问策会话 + 谋士名册两页） */
  let zhinangScreen: ScreenHandle | null = null;
  let zhinangPage: ScreenPageHandle | null = null;

  /* 文库（S7/T7.9）：外城九处的收官一处 */
  let wenkuScreen: ScreenHandle | null = null;
  let wenkuPage: ScreenPageHandle | null = null;

    try {
      screens.add({
        id: 'notice',
        position: [-7.6, 0.85, 63],
        facing: 0,
        size: 'small',
        title: '入城须知',
        subtitle: 'NOTICE',
        tone: 'good',
        mount: renderNoticeBody,
        // 正文是静态说明文字：切语言时就地重写，不让玩家关掉重开
        relabelBody: renderNoticeBody,
      });

      /* 数枢殿总控屏（S5/T5.1）：屏风里是真业务页 —— 概览与表格都来自
       /monitor/overview 的同一次聚合，各殿状态是服务端判定的，不是前端猜的。

       这一块原来（S2）是写死数据的排版演示：五行假服务名足以钉住样式，
       但它验证不了任何真链路。S5 把它换成总控页，顺便给"进屏风"这条路径
       再找一个真实入口 —— 数枢殿就在出生点正前方，玩家第一眼看到的就是它。 */
      shushuScreen = screens.add({
        id: 'shushu',
        position: [7.6, 1.55, 63],
        facing: 0,
        // 总控是张四列表 + 6 行分页，中屏（680×420）排不下；与户部台账同档大屏
        size: 'large',
        title: '数枢殿 · 总控',
        subtitle: 'HUB / OVERVIEW',
        tone: 'idle',
        mount: (body) => {
          shushuPage = mountScreenPage(body, {
            nodeKey: 'shushu-hall',
            overviewPath: '/monitor/overview',
            pages: [HUB_HALLS_PAGE],
            getToken: () => getToken(),
            getPermissions: getPermissions,
            onTone: (tone) => shushuScreen?.setTone(tone),
            onTitle: (title, subtitle) => {
              shushuScreen?.setTitle(
                title ? `${title} · 总控` : '数枢殿 · 总控',
                subtitle ?? 'HUB / OVERVIEW',
              );
            },
          });
          return () => {
            shushuPage?.dispose();
            shushuPage = null;
          };
        },
      });

      /* 户部（ERP）屏风页（S4 / T4.5）：屏风里是一个真业务页 ——
       KPI 与图表来自 /erp/overview，列表与详情来自采购订单自己的接口。
       立在户部殿前（19.67, 73.41）偏北 4 米，正对来路，玩家从御道走过来就看见。

       为什么不复用数枢殿那块中屏：那块是 S2 的排版演示（写死数据），
       这块要证明的是"真接口 + 列表 + 详情"。两者用途不同，S5 才统一按布局生成。 */
      /* 位置按台基反算：户部台基深 (7+9)×0.95 = 15.2 米、顶面高 2.47 米，
       屏风若按殿心偏移会插进台基里（CSS3D 不做深度测试，看上去就是浮在半空）。
       所以沿殿的正面法线（yaw -165°）退到台基之外的地面上，离台阶也留出 2 米。 */
      hubuScreen = screens.add({
        id: 'hubu-erp',
        position: [15.2, 1.55, 64.6],
        facing: -2.88,
        size: 'large',
        title: '户部 · 采购与库存',
        subtitle: 'ERP / PURCHASE & STOCK',
        tone: 'idle',
        mount: (body) => {
          hubuPage = mountScreenPage(body, {
            nodeKey: 'hubu-hall',
            overviewPath: '/erp/overview',
            overviewPermission: 'sys:erp:bi:cockpit:list',
            /* 两页一条链：收货时填的批次，在库存批次页上要能查到。标签顺序即
               概览 `links` 顺序（采购订单 → 库存批次）。 */
            pages: [PURCHASE_ORDER_PAGE, STOCK_BATCH_PAGE],
            getToken: () => getToken(),
            getPermissions: getPermissions,
            // 题头灯跟业务页状态走：概览陈旧/失败时不该还亮绿灯
            onTone: (tone) => hubuScreen?.setTone(tone),
            onTitle: (title, subtitle) => {
              hubuScreen?.setTitle(
                title ? `${title} · 采购与库存` : '户部 · 采购与库存',
                subtitle ?? 'ERP / PURCHASE & STOCK',
              );
            },
          });
          return () => {
            hubuPage?.dispose();
            hubuPage = null;
          };
        },
      });

      /* 工部坊（S6/T6.4）：生产工单 —— 今天哪几张单在跑、跑到哪一步、计划量多少。

       **坊的屏风落位与前十二殿不同**：皇城殿的屏风立在台基上（殿前有空地），
       而内城坊的台基深 15.2 米、坊墙内缘只剩不到 2 米，屏风放不进台基里，
       只能像户部那样落在**台基外、坊门内**那一条地上。

       这套落点是 S4 在户部实测出来的（屏风底边投影 563px vs 地面投影 556px，
       确实踩在地上），所以这里**不手抄第二组坐标**，而是按同一套公式从
       {@link PALACES} 现算：沿殿的正面法线退 9.67 米，再沿切向偏 2.04 米避开台阶。
       户部那组数保留原地（它是公式的实测来源，改它就得重做一次投影校验）；
       后续十一坊都套公式，各坊的落点不会再各写各的。 */
      const gongbuPose = districtScreenPose('gongbu-hall');
      if (gongbuPose) {
        gongbuScreen = screens.add({
          id: 'gongbu',
          position: [gongbuPose.x, 1.55, gongbuPose.z],
          facing: gongbuPose.facing,
          size: 'large',
          title: '工部坊 · 生产执行',
          subtitle: 'MES / WORK ORDER',
          tone: 'idle',
          mount: (body) => {
            gongbuPage = mountScreenPage(body, {
              nodeKey: 'gongbu-hall',
              overviewPath: '/mes/overview',
              overviewPermission: 'sys:mes:dashboard:view',
              /* 三页一条链：工单 → 工序任务 → 报工记录。
                 只挂工单页时，屏风上能"把单推到已完工"，却看不见是哪道工序
                 做的、做了多少——那不是干活，那是改状态。 */
              pages: [WORK_ORDER_PAGE, WORK_ORDER_TASK_PAGE, PRODUCTION_REPORT_PAGE],
              getToken: () => getToken(),
              getPermissions: getPermissions,
              // 题头灯跟业务页状态走：概览陈旧/失败时不该还亮绿灯
              onTone: (tone) => gongbuScreen?.setTone(tone),
              onTitle: (title, subtitle) => {
                gongbuScreen?.setTitle(
                  title ? `${title} · 生产执行` : '工部坊 · 生产执行',
                  subtitle ?? 'MES / WORK ORDER',
                );
              },
            });
            return () => {
              gongbuPage?.dispose();
              gongbuPage = null;
            };
          },
        });
      }

      /* 吏部坊（S6/T6.7）：考勤日报 —— 今天谁没来、谁迟到了、这个月异常多少人次。

       落位与工部坊同一套公式（`districtScreenPose`），这里不再重复解释：
       内城坊的台基放不下屏风，只能落在台基外、坊门内那条地上。 */
      const libuPose = districtScreenPose('libu-hall');
      if (libuPose) {
        libuScreen = screens.add({
          id: 'libu',
          position: [libuPose.x, 1.55, libuPose.z],
          facing: libuPose.facing,
          size: 'large',
          title: '吏部坊 · 考勤日报',
          subtitle: 'OA / ATTENDANCE',
          tone: 'idle',
          mount: (body) => {
            libuPage = mountScreenPage(body, {
              nodeKey: 'libu-hall',
              overviewPath: '/oa/overview',
              overviewPermission: 'sys:oa:attendance:daily:list',
              pages: [ATTENDANCE_DAILY_PAGE],
              getToken: () => getToken(),
              getPermissions: getPermissions,
              // 题头灯跟业务页状态走：概览陈旧/失败时不该还亮绿灯
              onTone: (tone) => libuScreen?.setTone(tone),
              onTitle: (title, subtitle) => {
                libuScreen?.setTitle(
                  title ? `${title} · 考勤日报` : '吏部坊 · 考勤日报',
                  subtitle ?? 'OA / ATTENDANCE',
                );
              },
            });
            return () => {
              libuPage?.dispose();
              libuPage = null;
            };
          },
        });
      }

      /* 礼部坊（S6/T6.10）：客户台账 + 销售看板 —— 本月卖了多少、离目标还差多少、
       管道里压着多少、哪些商机过期没关。

       落位同样是 `districtScreenPose`：礼部与吏部在布局里是对称的两坊
       （z = -19.67 / +19.67，yaw ±75° / -105°），公式套上各自的 yaw
       就给出两块互不重叠的屏位，不需要再手工调坐标。 */
      const libuRitualPose = districtScreenPose('libu-ritual-hall');
      if (libuRitualPose) {
        libuRitualScreen = screens.add({
          id: 'libu-ritual',
          position: [libuRitualPose.x, 1.55, libuRitualPose.z],
          facing: libuRitualPose.facing,
          size: 'large',
          title: '礼部坊 · 客户台账',
          subtitle: 'CRM / CUSTOMER',
          tone: 'idle',
          mount: (body) => {
            libuRitualPage = mountScreenPage(body, {
              nodeKey: 'libu-ritual-hall',
              overviewPath: '/crm/overview',
              overviewPermission: 'sys:crm:analytics:dashboard',
              pages: [CUSTOMER_PAGE],
              getToken: () => getToken(),
              getPermissions: getPermissions,
              // 题头灯跟业务页状态走：概览陈旧/失败（含 CRM 分析门禁关闭）时不该还亮绿灯
              onTone: (tone) => libuRitualScreen?.setTone(tone),
              onTitle: (title, subtitle) => {
                libuRitualScreen?.setTitle(
                  title ? `${title} · 客户台账` : '礼部坊 · 客户台账',
                  subtitle ?? 'CRM / CUSTOMER',
                );
              },
            });
            return () => {
              libuRitualPage?.dispose();
              libuRitualPage = null;
            };
          },
        });
      }

      /* 兵部坊（S6/T6.13）：设备台账 + 兵部概览 —— 有多少哨探、几个在岗、
       近一天收上来多少条消息、有没有指令发出去就没了下文。

       落位同样套 `districtScreenPose`：兵部在布局里是东南角（x/z = 53.74/-53.74，
       yaw -45°），公式按它自己的正面法线算，不需要手调坐标。 */
      const bingbuPose = districtScreenPose('bingbu-hall');
      if (bingbuPose) {
        bingbuScreen = screens.add({
          id: 'bingbu',
          position: [bingbuPose.x, 1.55, bingbuPose.z],
          facing: bingbuPose.facing,
          size: 'large',
          title: '兵部坊 · 设备台账',
          subtitle: 'IOT / DEVICE',
          tone: 'idle',
          mount: (body) => {
            bingbuPage = mountScreenPage(body, {
              nodeKey: 'bingbu-hall',
              overviewPath: '/iot/overview',
              overviewPermission: 'sys:iot:device',
              pages: [DEVICE_PAGE],
              getToken: () => getToken(),
              getPermissions: getPermissions,
              // 题头灯跟业务页状态走：概览陈旧/失败（服务未起、无凭据）时不该还亮绿灯
              onTone: (tone) => bingbuScreen?.setTone(tone),
              onTitle: (title, subtitle) => {
                bingbuScreen?.setTitle(
                  title ? `${title} · 设备台账` : '兵部坊 · 设备台账',
                  subtitle ?? 'IOT / DEVICE',
                );
              },
            });
            return () => {
              bingbuPage?.dispose();
              bingbuPage = null;
            };
          },
        });
      }

      /* 杏坛坊（S6/T6.16）：课程目录 + 学习看板 —— 这一城的人有没有在长本事。

       布局里杏坛在西南角（x/z = -19.67/-73.41，yaw 15°），是十二坊里最靠南的一座；
       `districtScreenPose` 按它自己的正面法线算落点，不需要手调坐标。

       屏风上半部是四张牌（在册学员 / 学习覆盖 / 学习完成 / 考试通过），
       下半部是课程目录。两者出自同一个看板：覆盖率低的时候先看"课够不够"，
       再看"是不是没人学"——这张表回答的是前半句。 */
      const xingtanPose = districtScreenPose('xingtan-hall');
      if (xingtanPose) {
        xingtanScreen = screens.add({
          id: 'xingtan',
          position: [xingtanPose.x, 1.55, xingtanPose.z],
          facing: xingtanPose.facing,
          size: 'large',
          title: '杏坛坊 · 课程目录',
          subtitle: 'LMS / COURSE',
          tone: 'idle',
          mount: (body) => {
            xingtanPage = mountScreenPage(body, {
              nodeKey: 'xingtan-hall',
              overviewPath: '/lms/overview',
              overviewPermission: 'sys:lms:analytics:view',
              pages: [COURSE_PAGE],
              getToken: () => getToken(),
              getPermissions: getPermissions,
              // 题头灯跟业务页状态走：概览陈旧/失败（服务未起、无凭据）时不该还亮绿灯
              onTone: (tone) => xingtanScreen?.setTone(tone),
              onTitle: (title, subtitle) => {
                xingtanScreen?.setTitle(
                  title ? `${title} · 课程目录` : '杏坛坊 · 课程目录',
                  subtitle ?? 'LMS / COURSE',
                );
              },
            });
            return () => {
              xingtanPage?.dispose();
              xingtanPage = null;
            };
          },
        });
      }

      /* 将作坊（S6/T6.19）：物料台账 + 四本账 —— 这一城要造什么、图纸上改到第几版。

       布局里将作监在西侧（x/z = -73.41/-19.67），与东岸的市舶隔城相望；
       `districtScreenPose` 按它自己的正面法线算落点，不需要手调坐标。

       屏风上半部是四张牌（在册物料 / 生效 BOM / 未关闭变更 / 图纸文档），
       下半部是物料台账。四本账里只有物料是"造一台机器前要先看的东西"——
       BOM 与变更在 2D 里才有发布与审批按钮，城里点进去也只能看。 */
      const jiangzuoPose = districtScreenPose('jiangzuo-bureau');
      if (jiangzuoPose) {
        jiangzuoScreen = screens.add({
          id: 'jiangzuo',
          position: [jiangzuoPose.x, 1.55, jiangzuoPose.z],
          facing: jiangzuoPose.facing,
          size: 'large',
          title: '将作坊 · 物料台账',
          subtitle: 'PDM / PART',
          tone: 'idle',
          mount: (body) => {
            jiangzuoPage = mountScreenPage(body, {
              nodeKey: 'jiangzuo-bureau',
              overviewPath: '/pdm/overview',
              overviewPermission: 'sys:pdm:part:list',
              pages: [PART_PAGE],
              getToken: () => getToken(),
              getPermissions: getPermissions,
              // 题头灯跟业务页状态走：概览陈旧/失败（服务未起、无凭据）时不该还亮绿灯
              onTone: (tone) => jiangzuoScreen?.setTone(tone),
              onTitle: (title, subtitle) => {
                jiangzuoScreen?.setTitle(
                  title ? `${title} · 物料台账` : '将作坊 · 物料台账',
                  subtitle ?? 'PDM / PART',
                );
              },
            });
            return () => {
              jiangzuoPage?.dispose();
              jiangzuoPage = null;
            };
          },
        });
      }

      /* 营造坊（S6/T6.22）：项目台账 + 三本账 —— 工程推进到哪了、有多少活没人干。

       布局里营造司在坊区与将作相邻（都是"造东西"的口径，一里一外：
       将作管器物图册，营造管工程节奏）；`districtScreenPose` 按它自己的
       正面法线算落点，不需要手调坐标。

       屏风上半部是四张牌（在建项目 / 活跃迭代 / 未完成工作项 / 逾期未完成），
       下半部是项目台账。工作项不单摆一页：后端的工作项分页强制按项目过滤，
       租户级的工作项清单在 2D 后台也不存在，硬凑只会误导。 */
      const yingzaoPose = districtScreenPose('yingzao-bureau');
      if (yingzaoPose) {
        yingzaoScreen = screens.add({
          id: 'yingzao',
          position: [yingzaoPose.x, 1.55, yingzaoPose.z],
          facing: yingzaoPose.facing,
          size: 'large',
          title: '营造坊 · 项目台账',
          subtitle: 'PM / PROJECT',
          tone: 'idle',
          mount: (body) => {
            yingzaoPage = mountScreenPage(body, {
              nodeKey: 'yingzao-bureau',
              overviewPath: '/pm/overview',
              overviewPermission: 'sys:pm:project:list',
              pages: [PROJECT_PAGE],
              getToken: () => getToken(),
              getPermissions: getPermissions,
              // 题头灯跟业务页状态走：概览陈旧/失败（服务未起、无凭据）时不该还亮绿灯
              onTone: (tone) => yingzaoScreen?.setTone(tone),
              onTitle: (title, subtitle) => {
                yingzaoScreen?.setTitle(
                  title ? `${title} · 项目台账` : '营造坊 · 项目台账',
                  subtitle ?? 'PM / PROJECT',
                );
              },
            });
            return () => {
              yingzaoPage?.dispose();
              yingzaoPage = null;
            };
          },
        });
      }

      /* 盟府（S6/T6.25）：合同台账 + 契约三本账 —— 纸面上的承诺：金额、状态、到期。

       布局里盟府在内城西北角（将作的对面、营造的邻坊）；`districtScreenPose`
       按它自己的正面法线算落点，不需要手调坐标。

       屏风上半部是四张牌（生效中 / 在途 / 本月到期 / 已过期仍生效），
       中部是生效合同金额柱图，下半部是合同台账。印章与签署任务不单摆页：
       印章授权是管理操作不是台账，签署任务挂在具体合同下，租户级清单不存在。 */
      const mengfuPose = districtScreenPose('mengfu-hall');
      if (mengfuPose) {
        mengfuScreen = screens.add({
          id: 'mengfu',
          position: [mengfuPose.x, 1.55, mengfuPose.z],
          facing: mengfuPose.facing,
          size: 'large',
          title: '盟府 · 合同台账',
          subtitle: 'CONTRACT / 契约',
          tone: 'idle',
          mount: (body) => {
            mengfuPage = mountScreenPage(body, {
              nodeKey: 'mengfu-hall',
              overviewPath: '/contract/overview',
              overviewPermission: 'sys:contract:list',
              pages: [CONTRACT_PAGE],
              getToken: () => getToken(),
              getPermissions: getPermissions,
              // 题头灯跟业务页状态走：概览陈旧/失败（服务未起、无凭据）时不该还亮绿灯
              onTone: (tone) => mengfuScreen?.setTone(tone),
              onTitle: (title, subtitle) => {
                mengfuScreen?.setTitle(
                  title ? `${title} · 合同台账` : '盟府 · 合同台账',
                  subtitle ?? 'CONTRACT / 契约',
                );
              },
            });
            return () => {
              mengfuPage?.dispose();
              mengfuPage = null;
            };
          },
        });
      }

      /* 宣抚坊（S6/T6.28）：党员台账 + 党务四张牌 —— 组织生活正不正常。

       布局里宣抚院在城南侧（z=+73.41，盟府的邻坊）；`districtScreenPose`
       按它自己的正面法线算落点，不需要手调坐标。

       屏风上半部是四张牌（在册党员 / 党费收缴 / 三会一课 / 组织生活参会），
       中部是党员年龄结构柱图，下半部是党员台账。支部与工会不单摆页：
       支部是组织结构不是台账，工会的账在联建（union）另算，混进来口径就乱了。 */
      const xuanfuPose = districtScreenPose('xuanfu-court');
      if (xuanfuPose) {
        xuanfuScreen = screens.add({
          id: 'xuanfu',
          position: [xuanfuPose.x, 1.55, xuanfuPose.z],
          facing: xuanfuPose.facing,
          size: 'large',
          title: '宣抚坊 · 党员台账',
          subtitle: 'PARTY / 党务',
          tone: 'idle',
          mount: (body) => {
            xuanfuPage = mountScreenPage(body, {
              nodeKey: 'xuanfu-court',
              overviewPath: '/party/overview',
              overviewPermission: 'sys:party:metric:list',
              pages: [MEMBER_PAGE],
              getToken: () => getToken(),
              getPermissions: getPermissions,
              // 题头灯跟业务页状态走：概览陈旧/失败（服务未起、无凭据）时不该还亮绿灯
              onTone: (tone) => xuanfuScreen?.setTone(tone),
              onTitle: (title, subtitle) => {
                xuanfuScreen?.setTitle(
                  title ? `${title} · 党员台账` : '宣抚坊 · 党员台账',
                  subtitle ?? 'PARTY / 党务',
                );
              },
            });
            return () => {
              xuanfuPage?.dispose();
              xuanfuPage = null;
            };
          },
        });
      }

      /* 翰林院（S6/T6.31）：空间台账 + 文书四本账 —— 写出来的东西走到了哪一步。

       布局里翰林院在城北侧（z=-73.41，杏坛的对坊）；`districtScreenPose`
       按它自己的正面法线算落点，不需要手调坐标。

       屏风上半部是四张牌（文档空间 / 文稿页面 / 待发布审批 / 回收站），
       中部是文稿状态分布柱图，下半部是空间台账。页面树与回收站不单摆页：
       页面按空间树形组织、没有租户级清单，回收站在 2D 里也按空间进，
       硬凑一张跨空间大表只会误导。 */
      const hanlinPose = districtScreenPose('hanlin-academy');
      if (hanlinPose) {
        hanlinScreen = screens.add({
          id: 'hanlin',
          position: [hanlinPose.x, 1.55, hanlinPose.z],
          facing: hanlinPose.facing,
          size: 'large',
          title: '翰林院 · 空间台账',
          subtitle: 'DOC / 文档知识',
          tone: 'idle',
          mount: (body) => {
            hanlinPage = mountScreenPage(body, {
              nodeKey: 'hanlin-academy',
              overviewPath: '/doc/overview',
              overviewPermission: 'sys:doc:space:list',
              pages: [SPACE_PAGE],
              getToken: () => getToken(),
              getPermissions: getPermissions,
              // 题头灯跟业务页状态走：概览陈旧/失败（服务未起、无凭据）时不该还亮绿灯
              onTone: (tone) => hanlinScreen?.setTone(tone),
              onTitle: (title, subtitle) => {
                hanlinScreen?.setTitle(
                  title ? `${title} · 空间台账` : '翰林院 · 空间台账',
                  subtitle ?? 'DOC / 文档知识',
                );
              },
            });
            return () => {
              hanlinPage?.dispose();
              hanlinPage = null;
            };
          },
        });
      }

      /* 市舶司（S6/T6.34，内城十二坊收官）：订单台账 + 通商四本账 —— 生意卡在哪一节。

       布局里市舶司在西北角（x/z = -53.74/-53.74，旋转 45°），`districtScreenPose`
       按它自己的正面法线算落点，不需要手调坐标。

       屏风上半部是四张牌（在售商品 / 待发货订单 / 待处理售后 / 零库存 SKU），
       中部是订单七态分布柱图，下半部是订单台账。售后与库存不单摆页：
       2D 里都从订单和商品进，硬凑只会把入口铺满。 */
      const shiboPose = districtScreenPose('shibosi-hall');
      if (shiboPose) {
        shiboScreen = screens.add({
          id: 'shibo',
          position: [shiboPose.x, 1.55, shiboPose.z],
          facing: shiboPose.facing,
          size: 'large',
          title: '市舶司 · 订单台账',
          subtitle: 'MALL / 商城交易',
          tone: 'idle',
          mount: (body) => {
            shiboPage = mountScreenPage(body, {
              nodeKey: 'shibosi-hall',
              overviewPath: '/mall/overview',
              overviewPermission: 'sys:mall:order:list',
              pages: [ORDER_PAGE],
              getToken: () => getToken(),
              getPermissions: getPermissions,
              // 题头灯跟业务页状态走：概览陈旧/失败（服务未起、无凭据）时不该还亮绿灯
              onTone: (tone) => shiboScreen?.setTone(tone),
              onTitle: (title, subtitle) => {
                shiboScreen?.setTitle(
                  title ? `${title} · 订单台账` : '市舶司 · 订单台账',
                  subtitle ?? 'MALL / 商城交易',
                );
              },
            });
            return () => {
              shiboPage?.dispose();
              shiboPage = null;
            };
          },
        });
      }

      /* 乐坊（S7/T7.1，外城九处第一处）：歌曲台账 + 曲库三本账 —— 内容卡在哪一节。

       布局里乐坊在东南外城（x/z = 39.73/85.20，旋转 -155°），`districtScreenPose`
       按它自己的正面法线算落点，不需要手调坐标。坊域落点仍用内城同一套
       几何公式——乐坊的"坊"字先落到坊墙上，外城其余八处接入时逐坊加注册块。

       屏风上半部是四张牌（已上架歌曲 / 待审评论 / 待复核申诉 / 版权待复核），
       中部是歌曲三态分布柱图，下半部是歌曲台账。评论与申诉不单摆页：
       2D 里都从歌曲进，硬凑只会把入口铺满。 */
      const yuefangPose = districtScreenPose('yuefang-stage');
      if (yuefangPose) {
        yuefangScreen = screens.add({
          id: 'yuefang',
          position: [yuefangPose.x, 1.55, yuefangPose.z],
          facing: yuefangPose.facing,
          size: 'large',
          title: '乐坊 · 歌曲台账',
          subtitle: 'MUSIC / 曲库运营',
          tone: 'idle',
          mount: (body) => {
            yuefangPage = mountScreenPage(body, {
              nodeKey: 'yuefang-stage',
              overviewPath: '/music/overview',
              overviewPermission: 'sys:music:song:list',
              pages: [SONG_PAGE],
              getToken: () => getToken(),
              getPermissions: getPermissions,
              // 题头灯跟业务页状态走：概览陈旧/失败（服务未起、无凭据）时不该还亮绿灯
              onTone: (tone) => yuefangScreen?.setTone(tone),
              onTitle: (title, subtitle) => {
                yuefangScreen?.setTitle(
                  title ? `${title} · 歌曲台账` : '乐坊 · 歌曲台账',
                  subtitle ?? 'MUSIC / 曲库运营',
                );
              },
            });
            return () => {
              yuefangPage?.dispose();
              yuefangPage = null;
            };
          },
        });
      }

      /* 影戏院（S7/T7.2，外城九处第二处）：内容台账 + 内容流水线账。

       布局里影戏院在正东偏北的外城（x/z = 85.19/39.72，旋转 -115°），
       `districtScreenPose` 按它自己的正面法线算落点，与乐坊同一套公式——
       外城每接一处不必手调坐标。

       屏风上半部是四张牌（已发布内容 / 待审内容 / 待审评论 / 授权将到期），
       中部是内容四态分布柱图，下半部是内容台账。评论审核不单摆页：
       2D 里都从内容进，硬凑只会把入口铺满。

       除屏风之外，这一坊还有**幕布**（视频纹理）：立在建筑侧前方，
       避开屏风落点（屏风在正面法线 9.67 米 + 切向 2.04 米）。
       幕布放正面 6.5 米、向另一侧偏 6 米，两者互不遮挡，玩家走到坊门口
       第一眼看到的是在放的画。 */
      const yingxiPose = districtScreenPose('yingxi-stage');
      if (yingxiPose) {
        yingxiScreen = screens.add({
          id: 'yingxi',
          position: [yingxiPose.x, 1.55, yingxiPose.z],
          facing: yingxiPose.facing,
          size: 'large',
          title: '影戏院 · 内容台账',
          subtitle: 'VIDEO / 内容运营',
          tone: 'idle',
          mount: (body) => {
            yingxiPage = mountScreenPage(body, {
              nodeKey: 'yingxi-stage',
              overviewPath: '/video/overview',
              overviewPermission: 'sys:video:content:list',
              pages: [CONTENT_PAGE],
              getToken: () => getToken(),
              getPermissions: getPermissions,
              // 题头灯跟业务页状态走：概览陈旧/失败（服务未起、无凭据）时不该还亮绿灯
              onTone: (tone) => yingxiScreen?.setTone(tone),
              onTitle: (title, subtitle) => {
                yingxiScreen?.setTitle(
                  title ? `${title} · 内容台账` : '影戏院 · 内容台账',
                  subtitle ?? 'VIDEO / 内容运营',
                );
              },
            });
            return () => {
              yingxiPage?.dispose();
              yingxiPage = null;
            };
          },
        });
      }

      /* 幕布（视频纹理）：立在建筑侧前方 8.5 米、偏向另一侧 6.5 米。
         位置从 PALACES 的 pos/yaw 现算，与屏风同一套 front/lateral 口径。
         8.5 米是为了让开台基（半深 6.0 米）与屏风（正面 9.67 米 / 切向 +2.04 米）：
         幕布在切向另一侧 6.5 米，两者相距 8.6 米，互不遮挡。
         走远即停的重绘节流交给 stagescreen 自己，这里只负责建与挂。 */
      const yingxiPalace = PALACES.find((item) => item.nodeKey === 'yingxi-stage');
      if (yingxiPalace) {
        const frontX = Math.sin(yingxiPalace.yaw);
        const frontZ = Math.cos(yingxiPalace.yaw);
        const sideX = Math.cos(yingxiPalace.yaw);
        const sideZ = -Math.sin(yingxiPalace.yaw);
        const stage = createStageScreen(6.4, 3.6);
        stage.group.position.set(
          yingxiPalace.x + 8.5 * frontX - 6.5 * sideX,
          0.02,
          yingxiPalace.z + 8.5 * frontZ - 6.5 * sideZ,
        );
        stage.group.rotation.y = yingxiPalace.yaw;
        scene.add(stage.group);
        state.stageScreen = stage;
      }

      /* 清议堂（S7/T7.3，外城九处第三处）：帖子列表 + 议事秩序账。

       布局里清议堂在正东偏北的外城（x/z = 90.80/-24.33，旋转 -75°），
       与影戏院同一套正面法线落点公式——外城每接一处不必手调坐标。

       屏风上半部是四张牌（在议帖子 / 待审帖子 / 待受理举报 / 待理申诉），
       中部是帖子五态分布柱图，下半部是帖子列表。后三张牌是本屏的语气：
       作者等着放行、被冒犯的人等一个说法、被驳回的作者等复核。
       审核队列与举报工单不单摆页——它们是治理动作的落点，从概览入口进去办；
       屏风上硬凑三页只会把入口铺满。 */
      const qingyiPose = districtScreenPose('qingyi-stage');
      if (qingyiPose) {
        qingyiScreen = screens.add({
          id: 'qingyi',
          position: [qingyiPose.x, 1.55, qingyiPose.z],
          facing: qingyiPose.facing,
          size: 'large',
          title: '清议堂 · 帖子列表',
          subtitle: 'FORUM / 议事与秩序',
          tone: 'idle',
          mount: (body) => {
            qingyiPage = mountScreenPage(body, {
              nodeKey: 'qingyi-stage',
              overviewPath: '/forum/overview',
              overviewPermission: 'sys:forum:manage:list',
              pages: [THREAD_PAGE],
              getToken: () => getToken(),
              getPermissions: getPermissions,
              // 题头灯跟业务页状态走：概览陈旧/失败（服务未起、无凭据）时不该还亮绿灯
              onTone: (tone) => qingyiScreen?.setTone(tone),
              onTitle: (title, subtitle) => {
                qingyiScreen?.setTitle(
                  title ? `${title} · 帖子列表` : '清议堂 · 帖子列表',
                  subtitle ?? 'FORUM / 议事与秩序',
                );
              },
            });
            return () => {
              qingyiPage?.dispose();
              qingyiPage = null;
            };
          },
        });
      }

      /* 邮驿（S7/T7.4，外城九处第四处）：邮件列表 + 驿路账。

       布局里邮驿在东北外城（x/z = 53.92/-77.00，旋转 -35°），与前三坊同一套
       正面法线落点公式——外城每接一处不必手调坐标。

       屏风上半部是四张牌（在册邮箱 / 同步超时 / 配额吃紧 / 近七日退信），
       中部是账号同步四态柱图，下半部是邮件列表。后三张牌是本屏的语气：
       信进不来（同步超时）、信快存不住（配额吃紧）、信出不去（退信）。
       账号管理与退信回执不单摆页——两者都是低频运维动作，从概览入口进去办；
       屏风上硬凑三页只会把入口铺满。 */
      const youyiPose = districtScreenPose('youyi-stage');
      if (youyiPose) {
        youyiScreen = screens.add({
          id: 'youyi',
          position: [youyiPose.x, 1.55, youyiPose.z],
          facing: youyiPose.facing,
          size: 'large',
          title: '邮驿 · 邮件列表',
          subtitle: 'MAIL / 驿站传书',
          tone: 'idle',
          mount: (body) => {
            youyiPage = mountScreenPage(body, {
              nodeKey: 'youyi-stage',
              overviewPath: '/mail/overview',
              overviewPermission: 'sys:mail:account:list',
              pages: [MAIL_PAGE],
              getToken: () => getToken(),
              getPermissions: getPermissions,
              // 题头灯跟业务页状态走：概览陈旧/失败（服务未起、无凭据）时不该还亮绿灯
              onTone: (tone) => youyiScreen?.setTone(tone),
              onTitle: (title, subtitle) => {
                youyiScreen?.setTitle(
                  title ? `${title} · 邮件列表` : '邮驿 · 邮件列表',
                  subtitle ?? 'MAIL / 驿站传书',
                );
              },
            });
            return () => {
              youyiPage?.dispose();
              youyiPage = null;
            };
          },
        });
      }

      /* 传信司（S7/T7.5，外城九处第五处）：会话列表 + 驿路账。

       布局里传信司在西北外城（x/z = -47.00/-81.41，旋转 +30°），与邮驿关于
       中轴南北对称——同一套正面法线落点公式，θ 取 210°（离 180° 北门轴线 30°、
       离 195° 的兴檀坊与 225° 的市舶司各 7.3 米）。

       屏风上半部是四张牌（会话总数 / 今日消息 / 静默会话 / 待确认），中部是
       近七日消息量柱图，下半部是会话列表。这一屏的主图刻意不是"会话按类型分布"：
       会话数是存量，三个月没人说话它也不变；逐日消息量掉到 0 的那一刻，
       会话数一点都不会动。待确认是机器人的写操作在等人点头——不数出来，
       它只会安静地停在那里。

       贴脸模式（T2.11 静室）在这里是主要用法的前提：会话列表要一行一行读，
       站在屏风前 3 米看大屏比在远处看一块小屏清楚得多。 */
      const chuanxinPose = districtScreenPose('chuanxin-stage');
      if (chuanxinPose) {
        chuanxinScreen = screens.add({
          id: 'chuanxin',
          position: [chuanxinPose.x, 1.55, chuanxinPose.z],
          facing: chuanxinPose.facing,
          size: 'large',
          title: '传信司 · 会话列表',
          subtitle: 'IM / 即时传信',
          tone: 'idle',
          mount: (body) => {
            chuanxinPage = mountScreenPage(body, {
              nodeKey: 'chuanxin-stage',
              overviewPath: '/im/overview',
              overviewPermission: 'sys:im:chat',
              pages: [IM_PAGE],
              getToken: () => getToken(),
              getPermissions: getPermissions,
              // 题头灯跟业务页状态走：概览陈旧/失败（服务未起、无凭据）时不该还亮绿灯
              onTone: (tone) => chuanxinScreen?.setTone(tone),
              onTitle: (title, subtitle) => {
                chuanxinScreen?.setTitle(
                  title ? `${title} · 会话列表` : '传信司 · 会话列表',
                  subtitle ?? 'IM / 即时传信',
                );
              },
            });
            return () => {
              chuanxinPage?.dispose();
              chuanxinPage = null;
            };
          },
        });
      }

      /* 舆图司（S7/T7.6，外城九处第六处）：围栏台账 + 殿前的地面舆图。

       选址在正西偏南的外城（x/z = -81.41/-47.0，θ=240°、rotationDeg=60），
       与清议堂（105°）关于东西中轴大致对称。θ 取 240 是排出来的：外城环上
       225° / 255° 两坊的屏风落点会落进坊墙（屏风立在别人院里），而 240° 恰在
       两坊之间的空档，离将作监的坊墙足迹还有 9 米；本殿的碰撞盒 halfZ 仍是 5.0，
       屏风落点才不会被圈进台基。

       屏风上排的是围栏台账（人划的边界，划错了打卡与配送一起错且没有声音），
       屏风前的地面上另铺一张舆图：围栏按真实经纬度缩绘，圆形是圈、多边形是
       闭合折线、停用的画虚线。两块看的是同一份数据的两面——表能读名字与状态，
       图能看出"谁圈住了谁"。 */
      const yutuPose = districtScreenPose('yutu-stage');
      if (yutuPose) {
        yutuScreen = screens.add({
          id: 'yutu',
          position: [yutuPose.x, 1.55, yutuPose.z],
          facing: yutuPose.facing,
          size: 'large',
          title: '舆图司 · 围栏台账',
          subtitle: 'MAP / 舆图与疆界',
          tone: 'idle',
          mount: (body) => {
            yutuPage = mountScreenPage(body, {
              nodeKey: 'yutu-stage',
              overviewPath: '/map/overview',
              overviewPermission: 'sys:map:provider:view',
              pages: [MAP_FENCE_PAGE],
              getToken: () => getToken(),
              getPermissions: getPermissions,
              // 题头灯跟业务页状态走：概览陈旧/失败（服务未起、无凭据）时不该还亮绿灯
              onTone: (tone) => yutuScreen?.setTone(tone),
              onTitle: (title, subtitle) => {
                yutuScreen?.setTitle(
                  title ? `${title} · 围栏台账` : '舆图司 · 围栏台账',
                  subtitle ?? 'MAP / 舆图与疆界',
                );
              },
            });
            return () => {
              yutuPage?.dispose();
              yutuPage = null;
            };
          },
        });
      }

      /* 地面舆图：铺在殿前净空里（台基含台阶到前 7.3 米、传送门环在 14 米，
         取 10.5 米为中心，8×5.6 正好落在 7.7~13.3 米之间）。
         取数失败不抛：地面改写一张带说明的空图，探针里写明是哪一档失败。 */
      const yutuPalace = PALACES.find((item) => item.nodeKey === 'yutu-stage');
      if (yutuPalace) {
        const yutuFrontX = Math.sin(yutuPalace.yaw);
        const yutuFrontZ = Math.cos(yutuPalace.yaw);
        const ground = createMapGround(MAP_GROUND_W, MAP_GROUND_D);
        const groundGroup = new THREE.Group();
        groundGroup.add(ground.mesh);
        groundGroup.position.set(
          yutuPalace.x + 10.5 * yutuFrontX,
          0,
          yutuPalace.z + 10.5 * yutuFrontZ,
        );
        groundGroup.rotation.y = yutuPalace.yaw;
        scene.add(groundGroup);
        state.yutuGround = ground;
        void loadYutuGround(0);
      }

      /**
       * 取围栏并画到地面舆图上。
       *
       * <p><b>失败留重试。</b>"先进城逛一圈再登录"是常态：首屏那一次取数多半是
       * 401。所以 401/超时都只写一张带说明的空图，再隔 4 秒重试，最多三次；
       * 403（真没凭据）不重试——权限不会自己长出来，反复问只是浪费请求。
       * 重试走计时器而不是循环等待：主循环一帧都不能卡。</p>
       *
       * @param attempt 第几次尝试（0 起）
       */
      function loadYutuGround(attempt: number): void {
        const handle = state.yutuGround;
        if (!handle) {
          return;
        }
        void fetchFenceShapes({
          token: getToken(),
          permission: 'sys:map:fence:query',
          permissions: typeof getPermissions === 'function' ? getPermissions : undefined,
          listPath: '/map/v1/fence/page',
        }).then((result) => {
          /* 期间退出过城或换了句柄：这次结果作废，别往已销毁的纹理上画 */
          if (!state.yutuGround || state.yutuGround !== handle) {
            return;
          }
          if (result.ok) {
            handle.setFences(result.fences);
            return;
          }
          handle.setMode(result.status === 403 ? 'denied' : 'error', result.error);
          if (result.status !== 403 && attempt < 2) {
            yutuGroundTimer = window.setTimeout(() => {
              yutuGroundTimer = null;
              loadYutuGround(attempt + 1);
            }, 4000);
          }
        });
      }

      /* 观星台（S7/T7.7，外城九处第七处）：场景台账 + 台前的浑天仪。

       选址在正西外城（x/z = -94.00/0.00，θ=270°、rotationDeg=90）：外城环上
       255°（将作监）与 285°（营造局）两坊之间的空档，与舆图司（240°）同一套
       落点公式，屏风离两坊墙各 6 米开外。

       本坊的特殊项是"3D 场景嵌入"：台前立一座浑天仪，把已发布场景里的星标按
       positionJson 等比缩进球体——红的告警、青的热点、金的标签，天心随告警
       变色。屏风上排的是场景台账（谁在响、哪座没发布），浑天仪演的是"场景长
       什么样"：表能读出状态，盘能看出告警聚在哪一侧。 */
      const guanxingPose = districtScreenPose('guanxing-stage');
      if (guanxingPose) {
        guanxingScreen = screens.add({
          id: 'guanxing',
          position: [guanxingPose.x, 1.55, guanxingPose.z],
          facing: guanxingPose.facing,
          size: 'large',
          title: '观星台 · 场景台账',
          subtitle: 'TWIN / 星象与孪生',
          tone: 'idle',
          mount: (body) => {
            guanxingPage = mountScreenPage(body, {
              nodeKey: 'guanxing-stage',
              overviewPath: '/twin/overview',
              overviewPermission: 'sys:twin:scene',
              pages: [TWIN_SCENE_PAGE],
              getToken: () => getToken(),
              getPermissions: getPermissions,
              // 题头灯跟业务页状态走：概览陈旧/失败（服务未起、无凭据）时不该还亮绿灯
              onTone: (tone) => guanxingScreen?.setTone(tone),
              onTitle: (title, subtitle) => {
                guanxingScreen?.setTitle(
                  title ? `${title} · 场景台账` : '观星台 · 场景台账',
                  subtitle ?? 'TWIN / 星象与孪生',
                );
              },
            });
            return () => {
              guanxingPage?.dispose();
              guanxingPage = null;
            };
          },
        });
      }

      /* 浑天仪：立在殿心前 10.0 米、偏北 1.6 米——屏风在偏南 2.04 米，
         两者分列中轴两侧，谁都不挡谁。台基含台阶到 7.4 米、传送门环在 14 米，
         半径 1.7 的底座落在 8.3~11.7 米之间；离将作监/营造局的坊墙足迹各 1.8 米。
         取数失败不抛：空盘照转，探针里写明是哪一档失败。 */
      const guanxingPalace = PALACES.find((item) => item.nodeKey === 'guanxing-stage');
      if (guanxingPalace) {
        const guanxingFrontX = Math.sin(guanxingPalace.yaw);
        const guanxingFrontZ = Math.cos(guanxingPalace.yaw);
        const guanxingSideX = Math.cos(guanxingPalace.yaw);
        const guanxingSideZ = -Math.sin(guanxingPalace.yaw);
        const orrery = createOrrery();
        /* 环路铺在 y=0.06（中轴御道 0.07），基座再抬 1cm 免得与铺装闪烁 */
        orrery.group.position.set(
          guanxingPalace.x + 10.0 * guanxingFrontX - 1.6 * guanxingSideX,
          0.07,
          guanxingPalace.z + 10.0 * guanxingFrontZ - 1.6 * guanxingSideZ,
        );
        scene.add(orrery.group);
        state.guanxingOrrery = orrery;
        void loadGuanxingOrrery(0);
      }

      /**
       * 取已发布场景与它的星标，画到浑天仪上。
       *
       * <p><b>两步串行。</b>星标接口必须带 sceneId，所以先取场景列表（只取一条、
       * 只要已发布），再取那一座的星标。"先进城逛一圈再登录"是常态：首屏那一次
       * 多半是 401，所以 401/超时都只空盘并隔 4 秒重试，最多三次；403（真没凭据）
       * 不重试——权限不会自己长出来。重试走计时器而不是循环等待，主循环一帧都不能卡。</p>
       *
       * @param attempt 第几次尝试（0 起）
       */
      function loadGuanxingOrrery(attempt: number): void {
        const handle = state.guanxingOrrery;
        if (!handle) {
          return;
        }
        const token = getToken();
        const permissions =
          typeof getPermissions === 'function' ? getPermissions : undefined;
        const scheduleRetry = (status: number): void => {
          if (status === 403 || attempt >= 2) {
            return;
          }
          guanxingTimer = window.setTimeout(() => {
            guanxingTimer = null;
            loadGuanxingOrrery(attempt + 1);
          }, 4000);
        };
        void fetchPublishedScene({
          token,
          permission: 'sys:twin:scene',
          permissions,
          listPath: '/twin/v1/scenes/page',
        }).then((result) => {
          /* 期间退出过城或换了句柄：这次结果作废，别往已销毁的仪器上画 */
          if (!state.guanxingOrrery || state.guanxingOrrery !== handle) {
            return;
          }
          if (!result.ok) {
            handle.setMode(result.status === 403 ? 'denied' : 'error', result.error);
            scheduleRetry(result.status);
            return;
          }
          const sceneRef = result.scene;
          if (!sceneRef) {
            handle.setMode('empty', '还没有已发布的场景');
            return;
          }
          void fetchSceneMarkers(sceneRef.id, { token }).then((markers) => {
            if (!state.guanxingOrrery || state.guanxingOrrery !== handle) {
              return;
            }
            if (!markers.ok) {
              /* 场景名丢了比空盘更可惜，但"星标取不到"本身就是这一档的结论：
                 盘上不画半张图，探针里写明原因。 */
              handle.setMode(
                markers.status === 403 ? 'denied' : 'error',
                `星标未取到：${markers.error}`,
              );
              scheduleRetry(markers.status);
              return;
            }
            handle.setScene(sceneRef, markers.markers);
          });
        });
      }

      /* 智囊院（S7/T7.8，外城九处第八处）：一院两司共用一块屏。

       选址在西偏南外城（x/z = -81.41/47.00，θ=300°、rotationDeg=120），与观星台
       （270°）关于"营造局—蒙福殿"这条 30° 空档对称：两坊落点公式一致，屏风离
       相邻两坊的坊墙足迹各 1.8~2.7 米。θ 取 300 是排出来的——外城环上 285°/315°
       都是内城殿、0° 是南门轴线，300° 恰好是唯一还剩 30° 空档的位置。

       智囊院是 agent（问策）与 assistant（谋士）两司共用的院。城内只有一座殿、
       一块屏，所以屏上挂两页：主页是问策会话（点开即整段对话流水），次页是谋士
       名册（由 agent 概览的第二个入口下发，权限码是助手侧自己的）。两块屏并排
       立在台阶两侧会宽过台基（一块大屏就 5 米宽），所以一屏两页是这一处的定法。 */
      const zhinangPose = districtScreenPose('zhinang-stage');
      if (zhinangPose) {
        zhinangScreen = screens.add({
          id: 'zhinang',
          position: [zhinangPose.x, 1.55, zhinangPose.z],
          facing: zhinangPose.facing,
          size: 'large',
          title: '智囊院 · 问策会话',
          subtitle: 'AGENT / 问策与谋士',
          tone: 'idle',
          mount: (body) => {
            zhinangPage = mountScreenPage(body, {
              nodeKey: 'zhinang-stage',
              overviewPath: '/agent/overview',
              overviewPermission: 'sys:agent:chat',
              pages: [AGENT_CONVERSATION_PAGE, ASST_DEFINITION_PAGE],
              getToken: () => getToken(),
              getPermissions: getPermissions,
              // 题头灯跟业务页状态走：概览陈旧/失败（服务未起、无凭据）时不该还亮绿灯
              onTone: (tone) => zhinangScreen?.setTone(tone),
              onTitle: (title, subtitle) => {
                zhinangScreen?.setTitle(
                  title ? `${title} · 问策会话` : '智囊院 · 问策会话',
                  subtitle ?? 'AGENT / 问策与谋士',
                );
              },
            });
            return () => {
              zhinangPage?.dispose();
              zhinangPage = null;
            };
          },
        });
      }

      /* 文库（S7/T7.9，外城九处第九处·收官）：归档与销毁。

       选址在南偏西外城（x/z = -47.00/81.41，θ=330°、rotationDeg=150），是智囊院
       （300°）的下一位，与乐坊（30°）关于南门轴线（x=0）镜像：落点公式与既有
       各坊一致，屏风离相邻坊墙足迹与智囊院同款。外城环上至此九处排满，0°/90°
       /120°/180° 剩下的空档都在门轴线或贴内城殿的位置，S7 到此收官。

       文库只有一张真实账（条目台账）：单入口与观星台同一理由。详情是
       {item, files, sourceStatus} 三层嵌套对象——条目字段用 a.b 嵌套键读，
       附件数组用 lineSource: 'files' 画成"原件与附件"小节。 */
      const wenkuPose = districtScreenPose('wenku-stage');
      if (wenkuPose) {
        wenkuScreen = screens.add({
          id: 'wenku',
          position: [wenkuPose.x, 1.55, wenkuPose.z],
          facing: wenkuPose.facing,
          size: 'large',
          title: '文库 · 归档台账',
          subtitle: 'ARCHIVE / 归档与销毁',
          tone: 'idle',
          mount: (body) => {
            wenkuPage = mountScreenPage(body, {
              nodeKey: 'wenku-stage',
              overviewPath: '/archive/overview',
              overviewPermission: 'sys:archive:item:list',
              pages: [ARCHIVE_ITEM_PAGE],
              getToken: () => getToken(),
              getPermissions: getPermissions,
              // 题头灯跟业务页状态走：概览陈旧/失败（服务未起、无凭据）时不该还亮绿灯
              onTone: (tone) => wenkuScreen?.setTone(tone),
              onTitle: (title, subtitle) => {
                wenkuScreen?.setTitle(
                  title ? `${title} · 归档台账` : '文库 · 归档台账',
                  subtitle ?? 'ARCHIVE / 归档与销毁',
                );
              },
            });
            return () => {
              wenkuPage?.dispose();
              wenkuPage = null;
            };
          },
        });
      }

      /* 枢密殿（AUTH）屏风页（S5 / T5.2）：屏风里是登录历史 ——
       谁、什么时候、用什么方式登录，失败了多少次。

       **皇城屏风的摆法**（T5.3 起统一）：立在**本殿台基上、殿门前**，
       而不是台基外的缝隙里。皇城九殿 14 米一档、台基深 10.8 米，殿与殿之间
       只剩 3.2 米——屏风放在缝隙里既会贴到隔壁台基侧面，第三人称相机也被
       台基夹到贴脸（实测相机落到 0.5 米、埋进鲸鱼）。放在台基上则有三件事同时成立：
       ① 屏风脚下是实体台基，不会看起来浮在暗处；
       ② 玩家站在台基边缘抬头就能读屏；
       ③ 视线从殿门进来正对屏面，不会被两侧殿墙切掉。

       **y 只能从台基顶面往上算**：`createPalace` 里台基高 `2.6 × scale`，
       皇城 `scale = 0.72` → 台基顶面 1.87 米。而 `ScreenSpec.position` 是屏风
       **中心**（`screen.ts` 里 `transformOrigin: 50% 50%`），大屏高 3.1 米，
       故中心 = 1.87 + 1.55 ≈ 3.42 米。早前取 2.55 是把它当底边估的，结果屏风
       下半截插进实心台基里——台基不透明，插进去的底边看不见，远看就成了
       "屏风浮在台基前"。
       z 取殿心 +4.5：台基前沿在 +5.4，留 0.9 米石面垫脚；殿身前沿 +2.16、
       檐柱 +2.7，也不会顶到柱子。

       规格仍用大屏：屏风页按 620px 高排版（KPI + 图表 + 6 行表格），中屏只有
       420px 高，装不下就会变成内部滚动——屏风上再套一层滚动是最难用的组合。 */
      shumiScreen = screens.add({
        id: 'shumi',
        position: [-20.5, 3.42, -16.5],
        facing: 0,
        size: 'large',
        title: '枢密殿 · 登录历史',
        subtitle: 'AUTH / LOGIN',
        tone: 'idle',
        mount: (body) => {
          shumiPage = mountScreenPage(body, {
            nodeKey: 'shumi-hall',
            overviewPath: '/auth/overview',
            overviewPermission: 'sys:login:history:list',
            pages: [LOGIN_HISTORY_PAGE],
            getToken: () => getToken(),
            getPermissions: getPermissions,
            onTone: (tone) => shumiScreen?.setTone(tone),
            onTitle: (title, subtitle) => {
              shumiScreen?.setTitle(
                title ? `${title} · 登录历史` : '枢密殿 · 登录历史',
                subtitle ?? 'AUTH / LOGIN',
              );
            },
          });
          return () => {
            shumiPage?.dispose();
            shumiPage = null;
          };
        },
      });

      /* 度支殿（PAY）屏风页（S5 / T5.3）：屏风里是支付单台账 ——
       今天收进来多少钱、哪几笔还挂着没付、退了多少。

       位置同枢密殿：本殿台基上、殿门前（殿心 z = -7，屏风 z = -2.5，
       台基顶面 1.87 米 → 屏风中心 3.42 米，见上面那段摆法说明）。
       与枢密殿那块（z = -16.5）同列相距 14 米，各在自己台基上，互不遮挡。 */
      duzhiScreen = screens.add({
        id: 'duzhi',
        position: [-20.5, 3.42, -2.5],
        facing: 0,
        size: 'large',
        title: '度支殿 · 支付单',
        subtitle: 'PAY / SETTLEMENT',
        tone: 'idle',
        mount: (body) => {
          duzhiPage = mountScreenPage(body, {
            nodeKey: 'duzhi-hall',
            overviewPath: '/pay/overview',
            overviewPermission: 'sys:pay:list',
            pages: [PAY_ORDER_PAGE],
            getToken: () => getToken(),
            getPermissions: getPermissions,
            // 题头灯跟业务页状态走：概览陈旧/失败时不该还亮绿灯
            onTone: (tone) => duzhiScreen?.setTone(tone),
            onTitle: (title, subtitle) => {
              duzhiScreen?.setTitle(
                title ? `${title} · 支付单` : '度支殿 · 支付单',
                subtitle ?? 'PAY / SETTLEMENT',
              );
            },
          });
          return () => {
            duzhiPage?.dispose();
            duzhiPage = null;
          };
        },
      });

      /* 藏书殿（FILE）屏风页（S5 / T5.4）：屏风里是文件台账 ——
       一共多少份、占了多少盘、最近传了什么、回收站里还堆着什么。

       位置同前两殿：本殿台基上、殿门前（藏书殿殿心 z = +7，屏风 z = +11.5，
       台基顶面 1.87 米 → 屏风中心 3.42 米）。 */
      cangshuScreen = screens.add({
        id: 'cangshu',
        position: [-20.5, 3.42, 11.5],
        facing: 0,
        size: 'large',
        title: '藏书殿 · 文件台账',
        subtitle: 'FILE / STORAGE',
        tone: 'idle',
        mount: (body) => {
          cangshuPage = mountScreenPage(body, {
            nodeKey: 'cangshu-hall',
            overviewPath: '/file/overview',
            overviewPermission: 'sys:file:list',
            pages: [FILE_ASSET_PAGE],
            getToken: () => getToken(),
            getPermissions: getPermissions,
            // 题头灯跟业务页状态走：概览陈旧/失败时不该还亮绿灯
            onTone: (tone) => cangshuScreen?.setTone(tone),
            onTitle: (title, subtitle) => {
              cangshuScreen?.setTitle(
                title ? `${title} · 文件台账` : '藏书殿 · 文件台账',
                subtitle ?? 'FILE / STORAGE',
              );
            },
          });
          return () => {
            cangshuPage?.dispose();
            cangshuPage = null;
          };
        },
      });

      /* 时辰殿（JOB）屏风页（S5 / T5.5）：屏风里是定时任务台账 ——
       哪些任务在跑、按什么计划跑、今天失败了几次。

       位置同前几殿：本殿台基上、殿门前（时辰殿殿心 z = +21，屏风 z = +25.5，
       台基顶面 1.87 米 → 屏风中心 3.42 米）。 */
      shichenScreen = screens.add({
        id: 'shichen',
        position: [-20.5, 3.42, 25.5],
        facing: 0,
        size: 'large',
        title: '时辰殿 · 定时任务',
        subtitle: 'JOB / SCHEDULER',
        tone: 'idle',
        mount: (body) => {
          shichenPage = mountScreenPage(body, {
            nodeKey: 'shichen-hall',
            overviewPath: '/job/overview',
            overviewPermission: 'sys:job:list',
            pages: [JOB_INFO_PAGE],
            getToken: () => getToken(),
            getPermissions: getPermissions,
            // 题头灯跟业务页状态走：概览陈旧/失败时不该还亮绿灯
            onTone: (tone) => shichenScreen?.setTone(tone),
            onTitle: (title, subtitle) => {
              shichenScreen?.setTitle(
                title ? `${title} · 定时任务` : '时辰殿 · 定时任务',
                subtitle ?? 'JOB / SCHEDULER',
              );
            },
          });
          return () => {
            shichenPage?.dispose();
            shichenPage = null;
          };
        },
      });

      /* 政事殿（WORKFLOW）屏风页（S5 / T5.6）：屏风里是流程实例台账 ——
       哪些奏折在途、今天批了几件、卡在谁那里。

       位置同前几殿：本殿台基上、殿门前。**注意政事殿在东列**（x = +20.5、
       殿心 z = -21），与西列枢密殿（x = -20.5、同 z）东西对称，所以屏风也镜像到
       东侧（x = +20.5、z = -16.5），而不是继续沿西列往南排。
       台基顶面 1.87 米 → 屏风中心 3.42 米（摆法说明见枢密殿那段）。 */
      zhengshiScreen = screens.add({
        id: 'zhengshi',
        position: [20.5, 3.42, -16.5],
        facing: 0,
        size: 'large',
        title: '政事殿 · 流程实例',
        subtitle: 'WORKFLOW / APPROVAL',
        tone: 'idle',
        mount: (body) => {
          zhengshiPage = mountScreenPage(body, {
            nodeKey: 'zhengshi-hall',
            overviewPath: '/workflow/overview',
            overviewPermission: 'sys:workflow:instance:list',
            pages: [PROCESS_INSTANCE_PAGE],
            getToken: () => getToken(),
            getPermissions: getPermissions,
            // 题头灯跟业务页状态走：概览陈旧/失败时不该还亮绿灯
            onTone: (tone) => zhengshiScreen?.setTone(tone),
            onTitle: (title, subtitle) => {
              zhengshiScreen?.setTitle(
                title ? `${title} · 流程实例` : '政事殿 · 流程实例',
                subtitle ?? 'WORKFLOW / APPROVAL',
              );
            },
          });
          return () => {
            zhengshiPage?.dispose();
            zhengshiPage = null;
          };
        },
      });

      /* 考功殿（FORM）屏风页（S5 / T5.7）：屏风里是表单定义台账 ——
       有哪些表在收数、哪张表刚改过、这张表有哪几个字段。

       位置同前几殿：本殿台基上、殿门前。考功殿在**东列第二进**（x = +20.5、
       殿心 z = -7），紧挨政事殿南侧，所以屏风 z = -2.5（殿心 + 4.5）。
       台基顶面 1.87 米 → 屏风中心 3.42 米（摆法说明见枢密殿那段）。 */
      kaogongScreen = screens.add({
        id: 'kaogong',
        position: [20.5, 3.42, -2.5],
        facing: 0,
        size: 'large',
        title: '考功殿 · 表单定义',
        subtitle: 'FORM / LEDGER',
        tone: 'idle',
        mount: (body) => {
          kaogongPage = mountScreenPage(body, {
            nodeKey: 'kaogong-hall',
            overviewPath: '/form/overview',
            overviewPermission: 'sys:form:list',
            pages: [FORM_DEFINITION_PAGE],
            getToken: () => getToken(),
            getPermissions: getPermissions,
            // 题头灯跟业务页状态走：概览陈旧/失败时不该还亮绿灯
            onTone: (tone) => kaogongScreen?.setTone(tone),
            onTitle: (title, subtitle) => {
              kaogongScreen?.setTitle(
                title ? `${title} · 表单定义` : '考功殿 · 表单定义',
                subtitle ?? 'FORM / LEDGER',
              );
            },
          });
          return () => {
            kaogongPage?.dispose();
            kaogongPage = null;
          };
        },
      });

      /* 通政殿（S5/T5.8）：今天送出多少封信、送得到吗、有没有卡在半路、有没有被退回。
       通政司管"上行下达"，所以这一屏看的是**消息是否真的到了人手里**：
       积压未发（收下了没送出）与退信（地址失效）是两件不同的坏事。

       位置同前几殿：本殿台基上、殿门前。通政殿在**东列第三进**（x = +20.5、
       殿心 z = 7），紧挨考功殿南侧，所以屏风 z = 11.5（殿心 + 4.5）。
       台基顶面 1.87 米 → 屏风中心 3.42 米（摆法说明见枢密殿那段）。 */
      tongzhengScreen = screens.add({
        id: 'tongzheng',
        position: [20.5, 3.42, 11.5],
        facing: 0,
        size: 'large',
        title: '通政殿 · 消息记录',
        subtitle: 'MESSAGE / DESPATCH',
        tone: 'idle',
        mount: (body) => {
          tongzhengPage = mountScreenPage(body, {
            nodeKey: 'tongzheng-hall',
            overviewPath: '/message/overview',
            overviewPermission: 'sys:message:record:list',
            pages: [MESSAGE_RECORD_PAGE],
            getToken: () => getToken(),
            getPermissions: getPermissions,
            // 题头灯跟业务页状态走：概览陈旧/失败时不该还亮绿灯
            onTone: (tone) => tongzhengScreen?.setTone(tone),
            onTitle: (title, subtitle) => {
              tongzhengScreen?.setTitle(
                title ? `${title} · 消息记录` : '通政殿 · 消息记录',
                subtitle ?? 'MESSAGE / DESPATCH',
              );
            },
          });
          return () => {
            tongzhengPage?.dispose();
            tongzhengPage = null;
          };
        },
      });

      /* 起居殿（S5/T5.9）：审计留痕是否在正常工作。比起"抓到一次违规"，这一屏更怕
       "该记的那段是空白"——摄入断流、归档停摆都不报错，等查账才发现没证据。
       位置同前几殿：东列第四进（x = +20.5、殿心 z = 21），屏风 z = 25.5（殿心 + 4.5），
       台基顶面 1.87 米 → 屏风中心 3.42 米（摆法说明见枢密殿那段）。 */
      qijuScreen = screens.add({
        id: 'qiju',
        position: [20.5, 3.42, 25.5],
        facing: 0,
        size: 'large',
        title: '起居殿 · 审计日志',
        subtitle: 'AUDIT / RECORD',
        tone: 'idle',
        mount: (body) => {
          qijuPage = mountScreenPage(body, {
            nodeKey: 'qiju-hall',
            overviewPath: '/audit/overview',
            overviewPermission: 'sys:audit:log:list',
            pages: [AUDIT_LOG_PAGE],
            getToken: () => getToken(),
            getPermissions: getPermissions,
            // 题头灯跟业务页状态走：概览陈旧/失败时不该还亮绿灯
            onTone: (tone) => qijuScreen?.setTone(tone),
            onTitle: (title, subtitle) => {
              qijuScreen?.setTitle(
                title ? `${title} · 审计日志` : '起居殿 · 审计日志',
                subtitle ?? 'AUDIT / RECORD',
              );
            },
          });
          return () => {
            qijuPage?.dispose();
            qijuPage = null;
          };
        },
      });

      /* 遮挡演示：御道边一根拴马桩，挂进遮挡层。
       从出生点看过去，桩子应该切掉屏风的一角——这是 S0 T0.3 在真实场景、真实
       几何、真实光照下的复核。只有这一根进遮挡层，遮挡 pass 的开销可以忽略。 */
      const post = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 2.4, 10), mats.stone);
      shaft.position.y = 1.2;
      shaft.castShadow = true;
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.22, 0.86), mats.wallDark);
      base.position.y = 0.11;
      base.castShadow = true;
      base.receiveShadow = true;
      post.add(shaft, base);
      /* 位置是按"从近处正对时刚好切到屏风左边框"定的：
       相机在玩家 +Z 侧时，桩子在 x=-8.5 的水平角约 7.7°，略小于屏风左缘的 8.1°，
       于是它只压住纸面最左一小条——够证明遮挡生效，又不挡住正文。 */
      post.position.set(-8.5, 0, 63.9);
      scene.add(post);
      screens.setOccluders([post]);
    } catch (err) {
      /* 屏风坏了不该带崩整座城：城还是能走能看的，只是没有界面 */
      console.error('[screen] setup failed', err);
    }
  /** 屏风 id → 业务页句柄（不带 id 时落到户部） */
  const pageOf = (id?: string): ScreenPageHandle | null => {
    switch (id) {
      case 'shushu':
        return shushuPage;
      case 'shumi':
        return shumiPage;
      case 'duzhi':
        return duzhiPage;
      case 'cangshu':
        return cangshuPage;
      case 'shichen':
        return shichenPage;
      case 'zhengshi':
        return zhengshiPage;
      case 'kaogong':
        return kaogongPage;
      case 'tongzheng':
        return tongzhengPage;
      case 'qiju':
        return qijuPage;
      case 'gongbu':
        return gongbuPage;
      case 'libu':
        return libuPage;
      case 'libu-ritual':
        return libuRitualPage;
      case 'bingbu':
        return bingbuPage;
      case 'xingtan':
        return xingtanPage;
      case 'jiangzuo':
        return jiangzuoPage;
      case 'yingzao':
        return yingzaoPage;
      case 'mengfu':
        return mengfuPage;
      case 'xuanfu':
        return xuanfuPage;
      case 'hanlin':
        return hanlinPage;
      case 'shibo':
        return shiboPage;
      case 'yuefang':
        return yuefangPage;
      case 'yingxi':
        return yingxiPage;
      case 'qingyi':
        return qingyiPage;
      case 'youyi':
        return youyiPage;
      case 'chuanxin':
        return chuanxinPage;
      case 'yutu':
        return yutuPage;
      case 'guanxing':
        return guanxingPage;
      case 'zhinang':
        return zhinangPage;
      case 'wenku':
        return wenkuPage;
      default:
        return hubuPage;
    }
  };

  /* 幕布 / 地面舆图 / 浑天仪连同它们的重试定时器一起收。
     幕布的 MediaStream 与 <video> 不在场景图里，scene.traverse 回收不到——漏了
     就是 qiankun 卸载后还在放、还在解码；舆图与浑天仪要先停重试再销毁，
     否则回调会往已销毁的画布/材质上写。 */
  const dispose = (): void => {
    state.stageScreen?.dispose();
    state.stageScreen = null;
    if (yutuGroundTimer !== null) {
      window.clearTimeout(yutuGroundTimer);
      yutuGroundTimer = null;
    }
    state.yutuGround?.dispose();
    state.yutuGround = null;
    if (guanxingTimer !== null) {
      window.clearTimeout(guanxingTimer);
      guanxingTimer = null;
    }
    state.guanxingOrrery?.dispose();
    state.guanxingOrrery = null;
  };

  return { pageOf, state, dispose };
}
