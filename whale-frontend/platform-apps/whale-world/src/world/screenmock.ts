// 演示数据：工单 → 工序任务 → 报工记录（仅 `?debug=1` 注入）。
//
// 为什么这三份数据要搬到渲染器外面：屏风上的动作会**改**它们——拆工序往任务表里
// 加行、报工往报工表里加行并累加任务产量。数据留在 `mountScreenPage` 的闭包里，
// 动作规格（`screenpages.ts`）就够不着它，只能退化成"点一下、弹一句已办理、
// 表格纹丝不动"；而那张表恰恰是"殿内能不能干活"唯一的证据。
//
// 抽成模块之后的关系是：动作改数据 → 渲染器重取当前页 → 表格跟着变。
// 真链路走接口，这段代码一行都不参与（`mocked` 为 false 时全部短路）。

/** 演示数据的一行：形状与后端 VO 对齐，类型上不装作知道字段 */
export type MockRow = Record<string, unknown>;

/**
 * 工单形状的演示数据：字段与 `MesWorkOrderVO` 对齐，状态覆盖整条状态机。
 *
 * <p>三分之一的单没有 ERP 生产订单：试制、返修单本来就没有，全填上会让人
 * 以为"没单号就开不了工"。</p>
 */
export function mockWorkOrders(): MockRow[] {
  const statuses = [
    'RECEIVED',
    'DISPATCHED',
    'IN_PROGRESS',
    'PAUSED',
    'COMPLETED',
    'CLOSED',
    'CANCELLED',
  ];
  const items = ['青铜锭', '主轴箱体', '液压阀组', '锚链节', '舱门铰件'];
  return Array.from({ length: 20 }, (_, index) => {
    const day = String((index % 20) + 1).padStart(2, '0');
    const item = items[index % items.length];
    return {
      id: 7000 + index,
      code: `WO-202612-${String(index + 1).padStart(4, '0')}`,
      name: `${item}·第 ${index + 1} 批`,
      status: statuses[index % statuses.length],
      erpOrderNo: index % 3 === 0 ? '' : `PP-202612-${String(index + 1).padStart(4, '0')}`,
      itemCode: `MT-${String(index + 1).padStart(4, '0')}`,
      itemName: item,
      plannedQuantity: 60 + index * 15,
      uom: '件',
      routingVersion: `V${(index % 3) + 1}`,
      priority: index % 5 === 1 ? 'URGENT' : 'NORMAL',
      plannedStart: `2026-12-${day}T08:00:00`,
      plannedEnd: `2026-12-${day}T18:00:00`,
      remark: '',
    };
  });
}

/** 工艺路线的三道工序：拆单（自动）与演示数据共用同一份，免得两边写岔 */
const OPERATIONS = [
  { seqNo: 1, code: 'OP10', name: '下料', center: 'WC-CUT' },
  { seqNo: 2, code: 'OP20', name: '机加工', center: 'WC-MACH' },
  { seqNo: 3, code: 'OP30', name: '装配', center: 'WC-ASSY' },
];

/**
 * 工单状态 → 首道工序的状态。
 *
 * <p>跟着工单走，不另编一套：工单"已接收"而它的工序"生产中"，这种自相矛盾的
 * 演示数据比没有数据更糟——评审的人第一眼就会去查状态机，而那不是要看的东西。</p>
 */
const FIRST_TASK_OF_ORDER: Record<string, string> = {
  RECEIVED: 'PLANNED',
  DISPATCHED: 'DISPATCHED',
  IN_PROGRESS: 'IN_PROGRESS',
  PAUSED: 'PAUSED',
  COMPLETED: 'COMPLETED',
  CLOSED: 'COMPLETED',
};

/** 任务表（惰性建一次，之后被动作就地改） */
let taskStore: MockRow[] | null = null;

/** 报工记录（同上） */
let reportStore: MockRow[] | null = null;

/** 任务主键发号器：与种子数据不撞号 */
let taskSeq = 6000;

/** 报工单号发号器 */
let reportSeq = 500;

/**
 * 工序任务：前六张工单各三道工序，其余留空。
 *
 * <p>不全铺满是有意的：真实车间也是"派下去的单才有工序"，二十张单全有工序，
 * 一屏六行永远翻不到后面几种状态。</p>
 *
 * @returns 任务行（同一份数组，动作改的就是它）
 */
export function mockTasks(): MockRow[] {
  if (taskStore) return taskStore;
  taskStore = [];
  for (const order of mockWorkOrders()) {
    /* 已取消的单没有工序，未拆的单也没有——正好留给「拆工序」那颗按钮演示 */
    if (Number(order.id) >= 7000 + 6) continue;
    const status = FIRST_TASK_OF_ORDER[String(order.status ?? '')];
    if (!status) continue;
    appendTasks(order, status);
  }
  return taskStore;
}

/**
 * 给一张工单补三道工序（拆工序动作的本地效果）。
 *
 * @param order 工单行
 * @param status 首道工序的状态，缺省待派工
 */
function appendTasks(order: MockRow, status = 'PLANNED'): void {
  if (!taskStore) return;
  const planned = Number(order.plannedQuantity ?? 0);
  const perTask = Math.max(1, Math.round(planned / OPERATIONS.length));
  for (const [index, operation] of OPERATIONS.entries()) {
    /* 只有首道工序跟着给定状态走，后面两道一律待派工：
       前道没干完就"生产中"，看着像数据错了。 */
    const taskStatus = index === 0 ? status : 'PLANNED';
    const dispatched = taskStatus === 'PLANNED' ? 0 : perTask;
    const reported =
      taskStatus === 'COMPLETED'
        ? perTask
        : taskStatus === 'IN_PROGRESS' || taskStatus === 'PAUSED'
          ? Math.floor(perTask / 2)
          : 0;
    taskStore.push({
      id: taskSeq,
      taskNo: `TSK-202612-${String(taskSeq).slice(-4)}`,
      workOrderId: order.id,
      workOrderCode: order.code,
      seqNo: operation.seqNo,
      operationCode: operation.code,
      operationName: operation.name,
      workCenterCode: operation.center,
      plannedQuantity: perTask,
      dispatchedQuantity: dispatched,
      reportedQuantity: reported,
      qualifiedQuantity: reported,
      defectQuantity: 0,
      completedQuantity: taskStatus === 'COMPLETED' ? perTask : 0,
      scrappedQuantity: 0,
      status: taskStatus,
      priority: order.priority,
      plannedStart: order.plannedStart,
      plannedEnd: order.plannedEnd,
      remark: '',
    });
    taskSeq += 1;
  }
}

/**
 * 拆工序（演示）：给这张工单补工序，已经拆过的再加一遍会把产量记到两条任务上，
 * 所以这里与后端同一条规矩——拆过就不再拆。
 *
 * @param order 工单行
 */
export function pushMockTasks(order: MockRow): void {
  mockTasks();
  if (!taskStore) return;
  const exists = taskStore.some((task) => Number(task.workOrderId) === Number(order.id));
  if (exists) return;
  appendTasks(order);
}

/**
 * 报工记录列表。
 *
 * @returns 报工行（同一份数组）
 */
export function mockReports(): MockRow[] {
  if (reportStore) return reportStore;
  reportStore = [];
  /* 种子只给"已报过工"的任务各一条：任务表上累计报工 0 的任务却在报工记录里
     有单，是演示数据最容易被当成真 bug 的地方。 */
  for (const task of mockTasks()) {
    const quantity = Number(task.reportedQuantity ?? 0);
    if (quantity <= 0) continue;
    reportStore.push(reportRow(task, quantity, 0, '演示数据：随任务种下'));
  }
  return reportStore;
}

/**
 * 拼一条报工记录。
 *
 * @param task 任务行
 * @param qualified 合格数量
 * @param defect 不良数量
 * @param remark 备注
 */
function reportRow(task: MockRow, qualified: number, defect: number, remark: string): MockRow {
  reportSeq += 1;
  const today = new Date();
  const stamp = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate(),
  ).padStart(
    2,
    '0',
  )}T${String(today.getHours()).padStart(2, '0')}:${String(today.getMinutes()).padStart(2, '0')}:00`;
  return {
    id: reportSeq,
    reportNo: `RPT-202612-${String(reportSeq).padStart(4, '0')}`,
    taskId: task.id,
    taskNo: task.taskNo,
    workOrderId: task.workOrderId,
    workOrderCode: task.workOrderCode,
    operationCode: task.operationCode,
    stationCode: '',
    reportQuantity: qualified + defect,
    qualifiedQuantity: qualified,
    defectQuantity: defect,
    status: 'SUBMITTED',
    reporter: '',
    reportedAt: stamp,
    remark,
  };
}

/**
 * 报工（演示）：累加任务产量并记一条报工记录。
 *
 * <p>累加规则与后端 `accumulateReport` 一致：报工、合格、不良三个数各自加。
 * 完工数量不动——它只在任务完工时按累计合格数一次性落，提前动会让"完工 100
 * 而合格 60"这种行出现在屏风上。</p>
 *
 * @param taskId 任务 ID
 * @param qualified 合格数量
 * @param defect 不良数量
 * @param remark 备注
 * @returns 是否记上了（任务不存在时为 false）
 */
export function pushMockReport(
  taskId: number,
  qualified: number,
  defect: number,
  remark: string,
): boolean {
  const task = mockTasks().find((item) => Number(item.id) === taskId);
  if (!task) return false;
  task.reportedQuantity = Number(task.reportedQuantity ?? 0) + qualified + defect;
  task.qualifiedQuantity = Number(task.qualifiedQuantity ?? 0) + qualified;
  task.defectQuantity = Number(task.defectQuantity ?? 0) + defect;
  mockReports().unshift(reportRow(task, qualified, defect, remark));
  return true;
}

/**
 * 任务完工（演示）：完工数量按累计合格数落，与后端 `complete()` 同口径。
 *
 * @param taskId 任务 ID
 */
export function pushMockComplete(taskId: number): void {
  const task = mockTasks().find((item) => Number(item.id) === taskId);
  if (!task) return;
  task.completedQuantity = Number(task.qualifiedQuantity ?? 0);
}

/**
 * 任务派工（演示）：已派工数量按计划量落。
 *
 * @param taskId 任务 ID
 */
export function pushMockDispatch(taskId: number): void {
  const task = mockTasks().find((item) => Number(item.id) === taskId);
  if (!task) return;
  task.dispatchedQuantity = Number(task.plannedQuantity ?? 0);
}

/* ------------------------------------------------------------------ *
 * 库存批次（采购收货填的那三列）
 * ------------------------------------------------------------------ */

/** 批次台账（惰性建一次）：收货时填的批次往这里加，批次页读的就是它 */
let batchStore: MockRow[] | null = null;

/** 入库单号发号器：每收一次货一张入库单，一张单下挂多行批次 */
let receiptSeq = 300;

/** 批次里的物料与采购分录同名同码：两边不一致，演示数据一眼就是假的 */
const BATCH_ITEMS = [
  { code: 'MT-0001', name: '青铜锭' },
  { code: 'MT-0002', name: '主轴箱体' },
  { code: 'MT-0003', name: '液压阀组' },
  { code: 'MT-0004', name: '锚链节' },
  { code: 'MT-0005', name: '舱门铰件' },
];

/**
 * 日期偏移成 `YYYY-MM-DD`。
 *
 * <p>本地时区算，不用 `toISOString()`——那个按 UTC 走，东八区早上八点前会
 * 把日期算成昨天，演示数据的效期会莫名其妙差一天。</p>
 *
 * @param days 相对今天的天数（可为负）
 */
function dayOffset(days: number): string {
  const date = new Date(Date.now() + days * 86400000);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

/**
 * 库存批次列表。
 *
 * <p><b>为什么种子里要有一条已过期的批次。</b>效期这一列如果全是"半年后"，
 * 它看起来就只是个装饰；真实仓库里总有压了半年的旧料，而这一列的全部意义
 * 就是让人看见那一行。</p>
 *
 * @returns 批次行（同一份数组）
 */
export function mockBatches(): MockRow[] {
  if (batchStore) return batchStore;
  batchStore = [];
  /* 生产日期 → 效期跨度各不相同：同一批料不该长得像复制出来的 */
  const seeds = [
    { made: -20, days: 365, quantity: 120 },
    { made: -45, days: 240, quantity: 80 },
    { made: -120, days: 180, quantity: 36 },
    { made: -200, days: 365, quantity: 240 },
    { made: -300, days: 300, quantity: 18 },
    { made: -400, days: 365, quantity: 12 },
    { made: -15, days: 90, quantity: 60 },
    { made: -60, days: 720, quantity: 150 },
  ];
  seeds.forEach((seed, index) => {
    const item = BATCH_ITEMS[index % BATCH_ITEMS.length]!;
    batchStore!.push({
      id: 9000 + index,
      batchNo: `B${String(index + 1).padStart(2, '0')}-${dayOffset(seed.made).slice(2, 7).replace('-', '')}`,
      itemId: index + 1,
      itemCode: item.code,
      itemName: item.name,
      productionDate: dayOffset(seed.made),
      expiryDate: dayOffset(seed.made + seed.days),
      quantity: seed.quantity,
      sourceType: 'GOODS_RECEIPT',
      sourceId: `GR-202612-${String(281 + index).padStart(4, '0')}`,
      remark: '',
    });
  });
  return batchStore;
}

/**
 * 收货登记批次（演示）：与后端 `receive()` 同口径。
 *
 * <p>两条规矩照抄后端：批次按「物料 + 批次号」唯一，同一批次再次收货只加数量、
 * 不覆盖已登记的日期（效期以第一次登记为准）；没填批次号的行不登记——空串在
 * 后端会被判成"批次号不能为空"，所以这里也按"空即不分批"处理。</p>
 *
 * @param order 收货的采购订单行
 * @param lines 本次收货的分录（含 batchNo / productionDate / expiryDate）
 */
export function pushMockBatches(order: MockRow, lines: MockRow[]): void {
  const store = mockBatches();
  receiptSeq += 1;
  const docNo = `GR-202612-${String(receiptSeq).padStart(4, '0')}`;
  const orderLines = Array.isArray(order.lines) ? (order.lines as MockRow[]) : [];
  for (const line of lines) {
    const batchNo = String(line.batchNo ?? '').trim();
    if (!batchNo) continue;
    const source = orderLines.find((item) => Number(item.lineNo) === Number(line.lineNo));
    const itemCode = String(source?.itemCode ?? '');
    const quantity = Number(line.quantity ?? 0);
    const existing = store.find(
      (batch) => batch.batchNo === batchNo && batch.itemCode === itemCode,
    );
    if (existing) {
      existing.quantity = Number(existing.quantity ?? 0) + quantity;
      continue;
    }
    store.unshift({
      id: 9000 + store.length + 100,
      batchNo,
      itemId: source?.itemId ?? null,
      itemCode,
      itemName: String(source?.itemName ?? ''),
      productionDate: String(line.productionDate ?? ''),
      expiryDate: String(line.expiryDate ?? ''),
      quantity,
      sourceType: 'GOODS_RECEIPT',
      sourceId: docNo,
      remark: '',
    });
  }
}
