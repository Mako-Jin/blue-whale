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
    /* 生产中的工序留两件不良：报工记录的"不良明细"段要有东西可看，
       否则那张演示单永远只有一句空态，等于没做这个功能。 */
    const defect = taskStatus === 'IN_PROGRESS' ? Math.min(2, reported) : 0;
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
      qualifiedQuantity: reported - defect,
      defectQuantity: defect,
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
 * 演示缺陷码：屏风上的下拉选项、报工明细的名称快照共用这一份。
 *
 * <p>与后端 `mes_md_defect_code` 同结构（`code` / `name`），所以屏风里
 * `optionsValueKey: 'code'` 在演示模式与真接口下取到的是同一个值。</p>
 */
export const MOCK_DEFECT_CODES = [
  { code: 'DF-SAND', name: '砂眼' },
  { code: 'DF-SIZE', name: '尺寸超差' },
  { code: 'DF-BURR', name: '毛刺' },
];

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
    const qualified = Number(task.qualifiedQuantity ?? 0);
    const defect = Number(task.defectQuantity ?? 0);
    if (qualified + defect <= 0) continue;
    reportStore.push(
      reportRow(
        task,
        qualified,
        defect,
        '演示数据：随任务种下',
        /* 有不良就带一条明细，与任务上的不良总数对得上：
           种子里"不良 2 件但明细合计 0"是最容易被当成 bug 的假数据。 */
        defect > 0 ? [{ defectCode: 'DF-SAND', quantity: defect }] : [],
      ),
    );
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
 * @param defects 不良明细（合计须等于不良数量）
 */
function reportRow(
  task: MockRow,
  qualified: number,
  defect: number,
  remark: string,
  defects: MockRow[] = [],
): MockRow {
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
    defects,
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
 * @param defects 不良明细
 * @returns 是否记上了（任务不存在时为 false）
 */
export function pushMockReport(
  taskId: number,
  qualified: number,
  defect: number,
  remark: string,
  defects: MockRow[] = [],
): boolean {
  const task = mockTasks().find((item) => Number(item.id) === taskId);
  if (!task) return false;
  task.reportedQuantity = Number(task.reportedQuantity ?? 0) + qualified + defect;
  task.qualifiedQuantity = Number(task.qualifiedQuantity ?? 0) + qualified;
  task.defectQuantity = Number(task.defectQuantity ?? 0) + defect;
  mockReports().unshift(
    reportRow(
      task,
      qualified,
      defect,
      remark,
      /* 名称与后端一致：按缺陷编码在演示缺陷码里查一次快照，查不到退回编码 */
      defects.map((line) => {
        const code = String(line.defectCode ?? '');
        return {
          defectCode: code,
          defectName: MOCK_DEFECT_CODES.find((item) => item.code === code)?.name ?? code,
          quantity: Number(line.quantity ?? 0),
        };
      }),
    ),
  );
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

/** 库存流水（惰性建一次）：批次追溯读的就是它，收货时往里记一条入库 */
let movementStore: MockRow[] | null = null;

/** 流水主键发号器：与批次号段错开，免得两处 id 撞上看不出来 */
let movementSeq = 40000;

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
 * 库存流水（演示）：批次追溯读的就是这张表。
 *
 * <p>口径照抄后端 `BatchAppServiceImpl.trace`：按「物料 + 批次号」筛流水，
 * 再按方向分成入库、出库两向。批次可用数量 = 入库合计 − 出库合计——
 * 这三个数必须算得回来，否则屏风上"入库 120 / 出库 48 / 可用 72"只是三个
 * 各自独立的数字，对账的人第一眼就会算一遍。</p>
 *
 * @returns 流水行（同一份数组，收货往这里追加）
 */
export function mockMovements(): MockRow[] {
  if (movementStore) return movementStore;
  movementStore = [];
  for (const batch of mockBatches()) {
    const available = Number(batch.quantity ?? 0);
    /* 三分之一批次原封未动：刚到库还没动过的货就是这个账。
       每批都先出一半，"出库去向"看起来像必填项，也让"没有出库"没机会被看到。 */
    const issued = Number(batch.id) % 3 === 0 ? 0 : Math.round(available * 0.4);
    const made = String(batch.productionDate ?? '') || dayOffset(-30);
    addMockMovement({
      docNo: String(batch.sourceId ?? ''),
      sourceType: String(batch.sourceType ?? 'GOODS_RECEIPT'),
      direction: 'IN',
      itemId: batch.itemId,
      itemCode: String(batch.itemCode ?? ''),
      itemName: String(batch.itemName ?? ''),
      batchNo: String(batch.batchNo ?? ''),
      quantity: available + issued,
      occurredAt: `${made}T09:20:00`,
    });
    if (issued > 0) {
      addMockMovement({
        /* 领料单号与工单号段相近但不同：现场看单号就能分清这张是采购还是车间领的 */
        docNo: `MO-202612-${String((Number(batch.id) % 40) + 1).padStart(4, '0')}`,
        sourceType: 'PRODUCTION_ISSUE',
        direction: 'OUT',
        itemId: batch.itemId,
        itemCode: String(batch.itemCode ?? ''),
        itemName: String(batch.itemName ?? ''),
        batchNo: String(batch.batchNo ?? ''),
        quantity: issued,
        occurredAt: `${dayOffset(-4)}T14:05:00`,
      });
    }
  }
  return movementStore;
}

/** 往流水表里追加一条（演示用，不做幂等校验：真后端每次出入库本来就记一条） */
function addMockMovement(fields: {
  docNo: string;
  sourceType: string;
  direction: 'IN' | 'OUT';
  itemId: unknown;
  itemCode: string;
  itemName: string;
  batchNo: string;
  quantity: number;
  occurredAt: string;
}): void {
  movementSeq += 1;
  mockMovements().push({ id: movementSeq, ...fields, remark: '' });
}

/**
 * 批次追溯（演示）：`{batch, inbound, outbound}`，与 `/stock/batch/{id}/trace` 同形。
 *
 * @param row 批次行（列表行就够，追溯接口只多给两向流水）
 * @returns 摊平前的那层包装
 */
export function mockBatchTrace(row: MockRow): MockRow {
  const batchNo = String(row.batchNo ?? '');
  const itemCode = String(row.itemCode ?? '');
  const own = mockMovements().filter(
    (movement) =>
      String(movement.batchNo ?? '') === batchNo && String(movement.itemCode ?? '') === itemCode,
  );
  return {
    batch: { ...row },
    inbound: own.filter((movement) => movement.direction === 'IN'),
    outbound: own.filter((movement) => movement.direction === 'OUT'),
  };
}

/**
 * 批次领用去向（演示）：与 `/mes/v1/execution/material-issue/by-batch` 同形。
 *
 * <p>数据源就是上面那张出库流水：一条 `PRODUCTION_ISSUE` 出库对应一张领料单，
 * 领料单挂在某张工单的某道工序上。这样"出库去向"与"领用到工单"两段里的
 * 单号是同一个——两段对不上，追溯就是在演两份不同的戏。</p>
 *
 * @param row 批次行
 * @returns 领用去向（工单/工序/数量/时间）
 */
export function mockBatchIssues(row: MockRow): MockRow[] {
  const batchNo = String(row.batchNo ?? '');
  const itemCode = String(row.itemCode ?? '');
  return mockMovements()
    .filter(
      (movement) =>
        movement.direction === 'OUT' &&
        String(movement.batchNo ?? '') === batchNo &&
        String(movement.itemCode ?? '') === itemCode,
    )
    .map((movement, index) => {
      /* 单号里取模落回真实存在的六张在制工单：编一个 WO-9999 只会在
         "点开工单"这一步露馅 */
      const digits = Number(String(movement.docNo ?? '').replace(/\D/g, '')) || index;
      const seq = (digits % 6) + 1;
      return {
        issueNo: String(movement.docNo ?? ''),
        issueType: 'ISSUE',
        workOrderId: 7000 + seq - 1,
        workOrderCode: `WO-202612-${String(seq).padStart(4, '0')}`,
        workOrderName: '',
        taskNo: `TSK-202612-${String(6000 + index).slice(-4)}`,
        operationCode: ['OP10', 'OP20', 'OP30'][index % 3],
        itemCode,
        itemName: String(row.itemName ?? ''),
        quantity: movement.quantity,
        uom: '件',
        batchNo,
        issuedAt: movement.occurredAt,
      };
    });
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
  /* 先把握手建好：mockMovements 会给"当时已在库"的批次补流水，
     本次刚收进来的批次不该被补一遍——它的入库由下面那一条显式记。 */
  mockMovements();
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
    } else {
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
    /* 收货即一条入库流水：批次页点开这批料，得能看见"这批是这张收货单进来的"。
       少这一条，收完货详情里只剩一行字段和两段空表，追溯等于没做。 */
    addMockMovement({
      docNo,
      sourceType: 'GOODS_RECEIPT',
      direction: 'IN',
      itemId: source?.itemId ?? null,
      itemCode,
      itemName: String(source?.itemName ?? ''),
      batchNo,
      quantity,
      occurredAt: `${dayOffset(0)}T10:00:00`,
    });
  }
}

/* ------------------------------------------------------------------ *
 * 商城订单（市舶坊）
 * ------------------------------------------------------------------ */

/** 订单台账（惰性建一次）：取消/退款/完成就地改这一份，切页看得见 */
let orderStore: MockRow[] | null = null;

/** 商城订单：字段与 `OrderView` 对齐（行是 `items`，不是 `lines`） */
export function mockOrders(): MockRow[] {
  if (orderStore) return orderStore;
  const statuses = ['PENDING_PAYMENT', 'PAID', 'SHIPPED', 'COMPLETED', 'REFUNDING', 'CANCELLED'];
  const buyers = ['柳三娘', '周大郎', '沈九娘', '顾长史', '崔掌柜', '陆船主'];
  const goods = [
    { code: 'SKU-JUE-01', name: '青铜酒爵', price: 680 },
    { code: 'SKU-BO-02', name: '云锦披帛', price: 1280 },
    { code: 'SKU-CI-03', name: '越窑青瓷盏', price: 420 },
    { code: 'SKU-ZHI-04', name: '澄心堂纸', price: 260 },
    { code: 'SKU-MO-05', name: '徽墨', price: 180 },
    { code: 'SKU-SHAN-06', name: '缂丝团扇', price: 960 },
  ];
  orderStore = Array.from({ length: 18 }, (_, index) => {
    const status = statuses[index % statuses.length];
    const lineCount = (index % 3) + 1;
    const items = Array.from({ length: lineCount }, (_, lineIndex) => {
      const good = goods[(index + lineIndex) % goods.length];
      const quantity = (lineIndex % 3) + 1;
      return {
        id: index * 10 + lineIndex + 1,
        skuCode: good.code,
        spuName: good.name,
        quantity,
        unitPrice: good.price,
        amount: quantity * good.price,
      };
    });
    /* 单头金额与件数都由行算出来：编一个总数，明细一加就对不上，
       这种演示数据在评审时最容易被当成真 bug */
    const totalAmount = items.reduce((sum, item) => sum + Number(item.amount), 0);
    const totalQuantity = items.reduce((sum, item) => sum + Number(item.quantity), 0);
    const created = dayOffset(-(index % 12) - 1);
    return {
      id: 3100 + index,
      orderNo: `SO-202612-${String(index + 1).padStart(4, '0')}`,
      buyerName: buyers[index % buyers.length],
      status,
      totalAmount,
      totalQuantity,
      channelCode: index % 2 === 0 ? 'H5' : 'MINI',
      payTime: status === 'PENDING_PAYMENT' ? '' : `${created}T11:20:00`,
      shipTime: ['SHIPPED', 'COMPLETED'].includes(status) ? `${created}T16:40:00` : '',
      completeTime: status === 'COMPLETED' ? `${created}T20:05:00` : '',
      cancelTime: status === 'CANCELLED' ? `${created}T12:10:00` : '',
      createTime: `${created}T10:00:00`,
      remark: '',
      items,
    };
  });
  return orderStore;
}

/* ------------------------------------------------------------------ *
 * 合同台账（盟府）
 * ------------------------------------------------------------------ */

/** 合同台账（惰性建一次）：提交/撤回/生效/归档就地改这一份，切页看得见 */
let contractStore: MockRow[] | null = null;

/**
 * 合同：字段与 `ContractVO` 对齐，十一态各来一张。
 *
 * <p>三类分录都按状态给，不统一铺满：草稿没有审批流，撤回过的流是
 * `CANCELLED`，驳回过的那张有两个版本。演示数据若把所有单子都画成
 * "有版本、有流程"，评审时就看不出"状态机在管什么"。</p>
 */
export function mockContracts(): MockRow[] {
  if (contractStore) return contractStore;
  const plan: Array<{
    status: string;
    category: string;
    title: string;
    amount: number;
    version: number;
    versionStatus: string;
    flows: Array<{ status: string; daysAgo: number }>;
  }> = [
    {
      status: 'DRAFT',
      category: 'PURCHASE',
      title: '青铜锭年度框架采购',
      amount: 1280000,
      version: 1,
      versionStatus: 'DRAFT',
      flows: [],
    },
    {
      status: 'APPROVING',
      category: 'SALES',
      title: '云锦披帛供货合同',
      amount: 460000,
      version: 1,
      versionStatus: 'DRAFT',
      flows: [{ status: 'RUNNING', daysAgo: 1 }],
    },
    {
      status: 'APPROVED',
      category: 'SERVICE',
      title: '码头装卸劳务外包',
      amount: 320000,
      version: 2,
      versionStatus: 'EFFECTIVE',
      flows: [{ status: 'APPROVED', daysAgo: 6 }],
    },
    {
      status: 'REJECTED',
      category: 'PURCHASE',
      title: '越窑青瓷器具采购',
      amount: 88000,
      version: 2,
      versionStatus: 'DRAFT',
      flows: [{ status: 'REJECTED', daysAgo: 4 }],
    },
    {
      status: 'WITHDRAWN',
      category: 'LEASE',
      title: '东市仓房租赁',
      amount: 156000,
      version: 1,
      versionStatus: 'DRAFT',
      flows: [{ status: 'CANCELLED', daysAgo: 3 }],
    },
    {
      status: 'SIGNING',
      category: 'SALES',
      title: '缂丝团扇批量订单',
      amount: 264000,
      version: 1,
      versionStatus: 'EFFECTIVE',
      flows: [{ status: 'APPROVED', daysAgo: 9 }],
    },
    {
      status: 'SIGNED',
      category: 'PURCHASE',
      title: '澄心堂纸长期供应',
      amount: 94000,
      version: 1,
      versionStatus: 'EFFECTIVE',
      flows: [{ status: 'APPROVED', daysAgo: 12 }],
    },
    {
      status: 'EFFECTIVE',
      category: 'SALES',
      title: '官窑瓷器年度经销',
      amount: 1860000,
      version: 1,
      versionStatus: 'EFFECTIVE',
      flows: [{ status: 'APPROVED', daysAgo: 40 }],
    },
    {
      status: 'ARCHIVED',
      category: 'SERVICE',
      title: '城门修缮工程监理',
      amount: 72000,
      version: 1,
      versionStatus: 'EFFECTIVE',
      flows: [{ status: 'APPROVED', daysAgo: 210 }],
    },
    {
      status: 'TERMINATED',
      category: 'LEASE',
      title: '西市铺面租赁（提前终止）',
      amount: 120000,
      version: 1,
      versionStatus: 'EFFECTIVE',
      flows: [{ status: 'APPROVED', daysAgo: 150 }],
    },
    {
      status: 'VOID',
      category: 'OTHER',
      title: '旧版运输协议（作废）',
      amount: 36000,
      version: 2,
      versionStatus: 'SUPERSEDED',
      flows: [{ status: 'CANCELLED', daysAgo: 60 }],
    },
  ];
  const sellers = [
    '东海铜业',
    '云梦木行',
    '中原铁器',
    '江南丝坊',
    '西凉马场',
    '越窑窑场',
    '澄心纸坊',
    '缂丝作',
    '官窑督造司',
    '东市仓廪',
  ];
  contractStore = plan.map((item, index) => {
    const created = dayOffset(-(60 - index * 4));
    const expire = dayOffset(365 - index * 12);
    /* 相对方固定两位：甲方是自己（盟府），乙方按序号换。
       单写一个乙方会让"谁跟谁签"这件事在屏风上缺一半。 */
    const parties = [
      {
        id: index * 10 + 1,
        partyType: 'A',
        name: '蓝鲸商号',
        creditCode: '91330100MA2AB001X1',
        contact: '沈砚',
        phone: '0571-88010001',
        signerName: '沈砚',
      },
      {
        id: index * 10 + 2,
        partyType: 'B',
        name: sellers[index % sellers.length],
        creditCode: `91330100MA2AB${String(index + 10).padStart(4, '0')}X`,
        contact: ['柳三娘', '周大郎', '顾长史', '崔掌柜'][index % 4],
        phone: `0571-8801${String(index + 20).padStart(4, '0')}`,
        signerName: ['柳三娘', '周大郎', '顾长史', '崔掌柜'][index % 4],
      },
    ];
    const versions = Array.from({ length: item.version }, (_, versionIndex) => ({
      id: index * 10 + 3 + versionIndex,
      versionNo: versionIndex + 1,
      changeNote: versionIndex === 0 ? '初始版本' : '按驳回意见修订金额与付款条款',
      status:
        versionIndex < item.version - 1 ? 'SUPERSEDED' : item.versionStatus,
      createTime: `${dayOffset(-(58 - index * 4 - versionIndex * 2))}T09:30:00`,
    }));
    const flows = item.flows.map((flow, flowIndex) => ({
      id: index * 10 + 6 + flowIndex,
      processInstanceId: `PI-${20261200 + index * 10 + flowIndex}`,
      stage: 'APPROVAL',
      status: flow.status,
      createTime: `${dayOffset(-flow.daysAgo)}T10:15:00`,
      updateTime: `${dayOffset(-flow.daysAgo)}T16:40:00`,
    }));
    return {
      id: 4100 + index,
      code: `CT-2026-${String(index + 1).padStart(4, '0')}`,
      title: item.title,
      category: item.category,
      amount: item.amount,
      currency: 'CNY',
      status: item.status,
      currentVersion: item.version,
      effectiveDate: ['EFFECTIVE', 'ARCHIVED', 'TERMINATED'].includes(item.status)
        ? created
        : '',
      expireDate: expire,
      daysToExpire: Math.round(
        (new Date(`${expire}T00:00:00`).getTime() - Date.now()) / 86400000,
      ),
      remark: '',
      createTime: `${created}T09:30:00`,
      updateTime: `${created}T09:30:00`,
      parties,
      versions,
      flows,
    };
  });
  return contractStore;
}

/** 当前时刻，本地时区（`YYYY-MM-DDTHH:mm:00`）；与报工种子同一口径 */
function stampNow(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(
    now.getHours(),
  )}:${pad(now.getMinutes())}:00`;
}

/**
 * 合同动作的演示效果：提交起一条审批流，撤回把进行中的那条改成已取消。
 *
 * <p>只改状态不改流程，"提交审批"之后底下那段流程表仍是空的——评审时
 * 会当成"提交没起流程"。真链路的流程由后端写，这段只在 ?debug=1 下跑。</p>
 *
 * @param row    合同行（就地改）
 * @param status 流程要变成的状态：`RUNNING` 新起一条，其余改现有那条
 */
export function pushMockContractFlow(row: MockRow, status: string): void {
  const flows = Array.isArray(row.flows) ? (row.flows as MockRow[]) : [];
  const at = stampNow();
  if (status === 'RUNNING') {
    flows.unshift({
      id: 900000 + flows.length + 1,
      processInstanceId: `PI-MOCK-${String(flows.length + 1).padStart(4, '0')}`,
      stage: 'APPROVAL',
      status: 'RUNNING',
      createTime: at,
      updateTime: at,
    });
  } else {
    const running = flows.find((item) => item.status === 'RUNNING');
    if (running) {
      running.status = status;
      running.updateTime = at;
    } else if (flows.length === 0) {
      flows.unshift({
        id: 900000 + flows.length + 1,
        processInstanceId: `PI-MOCK-${String(flows.length + 1).padStart(4, '0')}`,
        stage: 'APPROVAL',
        status,
        createTime: at,
        updateTime: at,
      });
    }
  }
  row.flows = flows;
}
