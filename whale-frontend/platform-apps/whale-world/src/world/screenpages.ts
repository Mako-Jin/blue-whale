/**
 * 屏风页配置（S4 / T4.5）：一殿一页，页里"有哪些列表、列表长什么样"全在这里。
 *
 * <p>和 {@link halls} 的分工一样：这里是数据，渲染在 `screenpage.ts`。加一张列表 =
 * 在 `SCREEN_PAGES` 里加一条，不改渲染器；接口路径、权限码、列口径都跟着后端走，
 * 前端只负责"把这些字段排成表"。</p>
 *
 * <p><b>口径不猜。</b>金额一律 `money`、日期一律 `date`、状态一律 `status`（走
 * {@link PurchaseStatusMap} 转中文与灯色）。S3 的教训是"前端猜百分比"，
 * 屏风页不重复这个错误：猜不出来就按原文显示，宁可不漂亮，也不要显示错的数。</p>
 */
import {
  mockBatchIssues,
  pushMockComplete,
  pushMockContractFlow,
  pushMockDispatch,
  pushMockReport,
  pushMockTasks,
} from './screenmock';
/**
 * 本地今天的 `YYYY-MM-DD`。
 *
 * <p>**不能用 `toISOString()`**：它按 UTC 走，东八区零点到八点之间取到的是昨天。
 * 收货日期与效期判断都靠这一天，错一天就是把货记到前一天、把没过期的批次标红。</p>
 */
function localToday(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}
/** 列排版口径：与 overview 契约的 format 同构，另加 date / datetime / status / size 几种表格专用口径 */
export type ColumnFormat =
  | 'text'
  | 'count'
  | 'money'
  | 'percent'
  | 'date'
  | 'datetime'
  | 'status'
  /* 字节数 → "1.2 MB"：文件大小不能套 money（会显示成 ¥1.2），也不能套 count
     （1234567 个字节没人读得出来是 1.2MB） */
  | 'size';
/** 一列 */
export interface ScreenColumn {
  /** 取值字段名（后端 JSON 的 key）；支持 `a.b` 取嵌套字段（IM 的 lastMessage.content） */
  key: string;
  /** 表头 */
  label: string;
  /** 列宽，例如 `18%`；缺省按内容分配 */
  width?: string;
  /** 右对齐（数字列） */
  align?: 'left' | 'right';
  /** 排版口径 */
  format?: ColumnFormat;
  /**
   * 空值显示的文字，缺省 `—`。
   *
   * <p>单聊会话的标题为空是<b>平台约定</b>（2D 里显示"未命名会话"），不是数据缺失；
   * 一列 `—` 会让人以为接口没返回。这个字段让口径跟着列走，而不是让渲染器猜。</p>
   */
  emptyText?: string;
  /**
   * 列级状态字典；缺省用页面级 {@link ScreenListPageSpec#statusMap}。
   *
   * <p><b>为什么需要列级覆盖</b>：实例与任务的状态码是同一套数字、含义却不同
   * （实例 0 = 运行中，任务 0 = 待办）。只有页面级字典时，详情里的审批链会按实例的
   * 字典翻译任务行——"待办"会被显示成"运行中"，而且不报错。同一张表里混着两种
   * 状态空间时（流程实例 + 它的审批链），必须能逐列指定。</p>
   */
  statusMap?: Record<string, ScreenStatusStyle>;
  /**
   * 单元格语气（只对非 status 列生效）：返回 null 表示这行这列没什么好说的。
   *
   * <p><b>为什么需要这一档。</b>有些"有问题"不是状态码：批次的效期是一个日子，
   * 过期了它依然是合法的 `2026-10-30`，表格里跟好行长得一模一样。台账页的
   * 全部价值就是"一眼看出哪一行该先处理"，所以让列自己按行判语气——
   * 只标事实（早于今天），不发明"临期 30 天"这种阈值。</p>
   */
  tone?: (row: Record<string, unknown>) => 'good' | 'warn' | 'bad' | null;
}
/** 状态码 → 中文 + 灯色 */
export interface ScreenStatusStyle {
  label: string;
  tone: 'good' | 'warn' | 'bad' | 'flat';
}
/**
 * 表单控件种类。
 *
 * <p>`select` 的选项要么写死（币种这类枚举），要么由 {@link ScreenFieldSpec#optionsPath}
 * 远程取（供应商、仓库这类主数据）。不给自由文本：主键填错只会在提交后报一句
 * "供应商不存在"，而屏风上没有第二个地方能让他改对。</p>
 *
 * <p>`datetime` 走 `input[type=datetime-local]`，值形如 `2026-12-04T09:00`，
 * 正好是后端 `LocalDateTime` 能吃下的格式。写成 `date` 会得到 `2026-12-04`，
 * 后端反序列化直接 400——这是"填了也提交不了"里最容易被当成网络问题的一种。</p>
 */
export type ScreenFieldKind = 'text' | 'number' | 'date' | 'datetime' | 'select' | 'textarea';

/** 新建表单里的一个字段 */
export interface ScreenFieldSpec {
  /** 提交时的字段名，与后端命令对象对齐 */
  key: string;
  label: string;
  /** 控件种类，缺省 `text` */
  kind?: ScreenFieldKind;
  /** 必填：空值就地标红，不发请求 */
  required?: boolean;
  placeholder?: string;
  /** 字段下方的一句说明（写"为什么"而不是重复标签） */
  hint?: string;
  /** 数字下限（数量/单价不能为负） */
  min?: number;
  /**
   * 下限不满足时的整句说明，例如「本次收货需大于 0」。
   *
   * <p>缺省会退成「请填写 X」——对一个填了 0 的格子说"请填写"，人只会以为
   * 自己没填进去。下限是业务规则（收货必须为正），就得说业务话。</p>
   */
  minText?: string;
  /** 数字步进 */
  step?: string;
  /**
   * 文本域行数，缺省 2（仅 `kind: 'textarea'` 有效）。
   *
   * <p>字段多的表单（工单 11 项）里，一个 2 行的备注框会把最后一行挤出屏风；
   * 备注本来也常是一句话，压到 1 行就能整张表单落在纸面之内。</p>
   */
  rows?: number;
  /** 静态选项（kind=select 时用） */
  options?: { value: string; label: string }[];
  /**
   * 远程选项接口：GET 一页主数据后按 valueKey/labelKey 取值。
   *
   * <p>只在表单打开时取一次，失败就退化成空下拉并给一句提示——主数据取不到
   * 时整张表单不该打不开，玩家至少还能看到"新建"这件事存在。</p>
   */
  optionsPath?: string;
  /** 远程选项的取值字段，缺省 `id` */
  optionsValueKey?: string;
  /** 远程选项的显示字段，缺省 `name` */
  optionsLabelKey?: string;
  /** 默认值 */
  value?: string;
  /** 占半栏（两列栅格）；不填占整行 */
  half?: boolean;
}

/** 分录块里的一个字段 */
export interface ScreenLineFieldSpec {
  key: string;
  label: string;
  /**
   * 控件种类：文本 / 数字 / 日期 / 下拉。
   *
   * <p>下拉是后加的：报工的不良明细要选「缺陷编码」，让人手打编码，
   * 后端只会在提交后回一句"缺陷编码不存在"——而那时表单已经关了。
   * 分录里也只放下拉，不放开长文本（textarea 在表格行里会把行高撑成两倍）。</p>
   */
  kind?: 'text' | 'number' | 'date' | 'select';
  required?: boolean;
  /** 列宽，例如 `22%` */
  width?: string;
  align?: 'left' | 'right';
  /** 默认值（新加一行时填什么） */
  value?: string;
  /** 数字下限；不收 0 的量（收货数量）要显式配 0.0001 */
  min?: number;
  /** 下限不满足时的整句说明，见 {@link ScreenFieldSpec#minText} */
  minText?: string;
  /** 下拉选项的接口路径（主数据），与 {@link ScreenFieldSpec#optionsPath} 同语义 */
  optionsPath?: string;
  /**
   * 静态下拉选项（码值固定的那种，例如相对方角色 A/B/OTHER）。
   *
   * <p>与 `optionsPath` 二选一：码值是枚举就写死，是主数据才去取。给枚举配
   * 一个不存在的接口，下拉会只剩"主数据取不到"，人连甲方都选不了。</p>
   */
  options?: Array<{ value: string; label: string }>;
  /** 远程选项的取值字段，缺省 `id` */
  optionsValueKey?: string;
  /** 远程选项的显示字段，缺省 `name` */
  optionsLabelKey?: string;
  /**
   * 只读：值照常显示、照常提交，但不允许改。
   *
   * <p>动作表单（收货、报工）里的行号、物料编码是<b>单据带过来的</b>，不是让人填的。
   * 做成可编辑输入框，等于允许他把第 3 行的量记到第 4 行上——后端只认行号，
   * 记错了不会报错，只会把账记错。</p>
   */
  readOnly?: boolean;
  /**
   * 是否随分录提交，缺省 true。
   *
   * <p>收货表里"物料 / 待收"是给人看的参照列，命令体里没有这两个字段。
   * 靠后端忽略未知字段也能过，但那就把契约松紧交给框架配置了——哪天有人
   * 打开 `FAIL_ON_UNKNOWN_PROPERTIES`，收货会在生产上突然 400。</p>
   */
  submit?: boolean;
}

/** 新建单据的表单规格；动作表单（收货这类按单据填的）复用同一套渲染 */
export interface ScreenFormSpec {
  /** 面板标题，例如「新建采购订单」 */
  title: string;
  /**
   * 提交路径（POST JSON）。
   *
   * <p>动作表单的路径带单据 id（`/purchase-order/12/receive`），所以既要能写死
   * 字符串，也要能按当前单据现算——开单是前者，收货是后者。</p>
   */
  path: string | ((row: Record<string, unknown>, values?: Record<string, unknown>) => string);
  /**
   * 保存方法，缺省 `POST`。
   *
   * <p>新建是 POST 到集合（`/contract/v1`），改草稿是 PUT 到单条
   * （`/contract/v1/{id}`）——后端把这两件事分开，前端不能拿 POST 顶：
   * 打到集合上会多开一张单，打到单条上没有 PUT 之外的语义。</p>
   */
  method?: 'POST' | 'PUT';
  /** 提交要求的权限码；缺它就不显示「新建」按钮 */
  permission?: string;
  /** 主表字段 */
  fields: ScreenFieldSpec[];
  /**
   * 打开时按当前单据预填主表字段（动作表单用）。
   *
   * <p>收货日期默认今天、来源单号带出来——这些值人不该手打，打错一次就是
   * 一笔记在别的日期的库存。</p>
   */
  seed?: (row: Record<string, unknown>) => Record<string, unknown>;
  /**
   * 可重复分录块。
   *
   * <p>采购订单、收货单这类单据的 `lines` 是 `@NotEmpty` 的，不能只交主表；
   * 而"一张单几行"事前不知道，所以必须能增删。不配就是普通单表表单。</p>
   */
  lines?: {
    label: string;
    /**
     * 行数组在命令体里的字段名，缺省 `lines`。
     *
     * <p>采购单叫 `lines`，合同叫 `parties`——都是"一对多"，只是契约里的名字
     * 不同。写死 `lines` 的话，合同交上去后端只会看到一堆未知字段，
     * 而报错是"相对方不能为空"，人对着屏风上填好的三个乙方无从改起。</p>
     */
    key?: string;
    /** 最少行数，缺省 1（0 允许时不配 lines 更省事） */
    min?: number;
    /** 最多行数，缺省 20：屏风上再多人也不会填，超过只是把小表撑成滚轮 */
    max?: number;
    fields: ScreenLineFieldSpec[];
    /**
     * 按当前单据生成分录行（动作表单用）。
     *
     * <p>收货只收"还有未收量的行"：把已收满的行也列出来并预填 0，人一按提交
     * 后端就报"收货数量必须大于 0"，而他并不知道该删哪一行。</p>
     */
    seed?: (row: Record<string, unknown>) => Record<string, unknown>[];
    /** 行由单据决定、不能增删（收货、报工）；缺省可增删 */
    fixed?: boolean;
  };
  /** 提交按钮文字，缺省「提交」 */
  submitLabel?: string;
  /** 成功提示，缺省「已提交」 */
  doneText?: string;
  /**
   * 提交前的跨字段校验：返回一句人话就拦下，返回 null 才发请求。
   *
   * <p>单字段的必填/下限由 {@link ScreenFieldSpec} 管，管不了"两个数加起来"——
   * 报工要求「合格 + 不良 = 报工数量」，两个格子各自都合法、合起来却不合法。
   * 这种规则交给后端拒绝也行，但拒绝的时机是"填完一整张表之后"，而屏风上
   * 没有第二个地方能让他看到自己刚填了什么。</p>
   */
  validate?: (values: Record<string, unknown>) => string | null;
  /**
   * 把表单值改写成真正的命令体。
   *
   * <p>报工的命令体要 `taskId`（来自单据）与 `reportQuantity`（= 合格 + 不良）。
   * 让人手填"报工数量"这一格，等于给他一次把两个数写岔的机会；由表单在提交时
   * 相加，岔不了。所以命令体不能只是"字段键值对"，必须允许按单据与值现算。</p>
   */
  body?: (row: Record<string, unknown>, values: Record<string, unknown>) => Record<string, unknown>;
}

/**
 * 详情页上的一行动作（审核、取消、收货……）。
 *
 * <p><b>为什么动作要带 `when`。</b>草稿单露一个"取消"是合理的，已收货单露
 * "审核"就是错的——后端会拒，玩家会以为是屏风坏了。按状态决定"出不出现"，
 * 比出现后置灰更省一次往返，也省一句解释。</p>
 */
export interface ScreenActionSpec {
  key: string;
  label: string;
  /** 按钮色调：good 通过 / bad 取消 / warn 需要留意 / flat 普通 */
  tone?: 'good' | 'warn' | 'bad' | 'flat';
  /** 要求的权限码；缺它这个按钮不出现 */
  permission?: string;
  /**
   * 请求路径（POST，无体）；配了 `form` 的动作不填，路径由表单现算。
   *
   * <p>第二参数是表单值（有表单时）：商城取消/退款把原因放在 <b>query</b> 上
   * （`?reason=…`），不是请求体——路径不拿到它，原因就只能丢掉。</p>
   */
  path?: (row: Record<string, unknown>, values?: Record<string, unknown>) => string;
  /**
   * HTTP 方法，缺省 `POST`。
   *
   * <p>采购订单有 `/{id}/approve`、`/{id}/cancel` 这种动作端点，POST 到路径即可；
   * MES 工单没有——它的状态是 `PUT /work-order/{id}` 里随整单一起换的字段；
   * 合同草稿的删除是 `DELETE /contract/v1/{id}`。三种后端风格都要接得住，
   * 否则"能开单不能派工""能起草不能删"就成了半截功能。</p>
   */
  method?: 'POST' | 'PUT' | 'DELETE';
  /**
   * 请求体：按当前单据现算。
   *
   * <p>整单保存类接口要求把 `code / name / ...` 一起交回来——只发一个
   * `{status:'DISPATCHED'}` 会被 `@NotBlank` 拒掉，而且报的是"工单编码不能为空"，
   * 人会以为是工单数据坏了。所以这里由列表行拼整单，只改要改的那个字段。</p>
   */
  body?: (row: Record<string, unknown>) => Record<string, unknown>;
  /**
   * 需要先填一张单再提交（收货、报工）。
   *
   * <p>配了它，点这颗按钮打开的是表单而不是直接发请求：`path` 改用表单里的
   * {@link ScreenFormSpec#path}，提交成功后回到这张单据。不收量、不填批次的
   * 动作（审核、取消）不配，点一下就办完。</p>
   */
  form?: ScreenFormSpec;
  /** 只在该行满足条件时出现；缺省恒出现 */
  when?: (row: Record<string, unknown>) => boolean;
  /** 二次确认文案；缺省不确认（只给不可撤销的动作配） */
  confirm?: string;
  /** 成功提示，缺省「已办理」 */
  doneText?: string;
  /**
   * 成功后该行应变成的状态码。
   *
   * <p>只用于演示数据与"立刻重绘"：真链路的下一状态以后端返回为准，
   * 我们不去猜状态机。</p>
   */
  nextStatus?: string;
  /**
   * 演示数据下这颗按钮的真实效果（仅 `?debug=1` 用）。
   *
   * <p>无后端时动作只剩一句"已办理"，屏风上什么都不变——报工填了 100 件、
   * 累计报工还是 0，截图评审时看不出这条链路通不通。所以每颗动作自己带一段
   * 本地效果：给任务加产量、把工单拆成工序。真链路永远走接口，这段代码不参与。</p>
   *
   * <p>带表单的动作拿到的是<b>改写后的命令体</b>（{@link ScreenFormSpec#body} 的结果），
   * 不是表单里的原始值——演示效果与真请求应当看到同一份数据。</p>
   */
  mock?: (row: Record<string, unknown>, body?: Record<string, unknown>) => void;
}

/** 一张列表页 */
export interface ScreenListPageSpec {
  /** 与 `/overview` 的 `links[].key` 对齐；未在概览里登记的也能单独打开 */
  key: string;
  /** 页名（标签文字），概览下发 label 时以概览为准 */
  title: string;
  /** 列表接口（GET），与 2D 后台同路径 */
  listPath: string;
  /** 详情接口；缺省表示"列表行就是详情"，不二次请求 */
  detailPath?: (id: string) => string;
  /** 接口要求的权限码；缺它就不发请求 */
  permission?: string;
  /** 主键字段名，缺省 `id` */
  idKey?: string;
  /** 关键字查询参数名；缺省不给搜索框 */
  keywordParam?: string;
  /** 搜索框提示语；缺省「搜索…」 */
  searchPlaceholder?: string;
  /** 状态查询参数名；缺省不给状态筛选 */
  statusParam?: string;
  /** 状态筛选项（第一项通常是"全部"，值为空串） */
  statuses?: { value: string; label: string }[];
  /** 状态码 → 中文/灯色 */
  statusMap?: Record<string, ScreenStatusStyle>;
  /** 每页条数，缺省 8（大屏 620px 高，8 行刚好不用滚；再多就靠滚动） */
  pageSize?: number;
  /**
   * 接口返回的是"整份数组、不分页"时置 true：一次取回后前端切页。
   *
   * <p><b>为什么要这一档。</b>IM 的会话列表是普通数组（不是 `{records,total}`），
   * 服务端也没有分页参数。渲染器按后端分页的写法取回整份后不再切片，翻页按钮
   * 会显示"2/3"却仍然列同样 30 行——看着像坏了，而且不报错。置 true 后
   * 请求不再带 `current/size`，翻页只切本地数组。</p>
   */
  clientPaged?: boolean;
  /**
   * 页码参数名，缺省 `current`。
   *
   * <p><b>为什么要能改。</b>多数分页接口读 {@code current/size}（平台统一的
   * {@code PageQuery}），但舆图司的围栏接口读 {@code page/size}。字段名对不上时
   * 服务端<b>不报错</b>，直接按默认值返回第 1 页——屏风上的页码从 1 变到 3，
   * 表格却一直是同样的行。这类"看着在翻页、其实没翻"的坑只能靠配置对齐。</p>
   */
  pageParam?: string;
  /** 每页条数参数名，缺省 `size` */
  sizeParam?: string;
  /** 列表列 */
  columns: ScreenColumn[];
  /** 详情页的字段（键值对） */
  detailFields?: ScreenColumn[];
  /** 详情页分录表 */
  lineColumns?: ScreenColumn[];
  /** 详情 JSON 里分录数组的字段名，缺省 `lines` */
  lineSource?: string;
  /**
   * 详情接口返回的是"整份数组"时用它：把数组当流水逐行画，而不是当对象读字段。
   *
   * <p><b>为什么需要这一档。</b>大多数详情接口返回一个对象，渲染器按
   * {@link ScreenListPageSpec#detailFields} 读字段就够。但会话消息这种接口返回的是
   * `[{role, content, createTime}, …]`——按对象读会读到一堆 `undefined`，屏风上
   * 只剩标题和一个空框，而且<b>不报错</b>。有了这一档，"点开一条会话看聊了什么"
   * 才成立；不配它就是"列表行即详情"，行为与以前完全一致。</p>
   */
  detailList?: ScreenDetailListSpec;
  /**
   * 详情接口把主体包在外层字段里时，摊平再读。
   *
   * <p>批次追溯返回的是 `{batch: {…}, inbound: […], outbound: […]}`——
   * 主体在那层 `batch` 里。不摊平，`batchNo` 这些字段就读成 `undefined`，
   * 标题和键值对全空，屏风上只剩两段空表，而且不报错。填 `'batch'` 后按
   * `{...batch, inbound, outbound}` 读，`detailFields` 一个字都不用改。</p>
   */
  detailUnwrap?: string;
  /**
   * 详情里的多段表格（入库来源 / 出库去向这类"同一份数据分两向"的清单）。
   *
   * <p>与 {@link ScreenListPageSpec#lineColumns} 的区别：分录在<b>当前单据的字段</b>里
   * （`row.lines`），分段表格在<b>详情响应</b>里、一段一个数组。追溯必须分成两向看——
   * 混成一张表再加"方向"列，人得逐行读方向才知道料从哪来、去了哪。</p>
   */
  detailSections?: ScreenDetailSectionSpec[];
  /**
   * 新建表单：配上就有「新建」按钮，提交走 `POST {path}`。
   *
   * <p>不配就是纯台账——不是每张表都该能开单（审计日志、登录历史天生只读）。</p>
   */
  create?: ScreenFormSpec;
  /** 详情页动作（审核 / 取消 / 收货 …）；空数组等于只读 */
  actions?: ScreenActionSpec[];
  /** 详情页标题用的字段，缺省第一列 */
  titleKey?: string;
}

/** 详情里的"流水"小节（消息、日志、轨迹这类整份数组） */
export interface ScreenDetailListSpec {
  /** 流水列（与列表列同结构，支持 status / emptyText） */
  columns: ScreenColumn[];
  /** 小节标题，缺省「明细」 */
  label?: string;
  /** 流水为空时的说明，缺省「没有明细」 */
  emptyText?: string;
}

/** 详情里的一段表格：数据取自详情响应自身的某个数组字段 */
export interface ScreenDetailSectionSpec {
  /** 详情 JSON 里的数组字段名（配了 {@link #path} 时是请求结果的缓存键） */
  source: string;
  /** 小节标题（不带条数，条数由渲染器补） */
  label: string;
  /** 列 */
  columns: ScreenColumn[];
  /** 为空时的说明，缺省「没有记录」 */
  emptyText?: string;
  /**
   * 这 段 的 权 限 码：缺权限时整段不画，而不是画一张空表。
   *
   * <p>"没有权限"和"确实没有出库"在屏风上是两件事：后者说明这批料还在库里，
   * 前者说明你看不全。把两者画成同一张空表，等于让人拿"看不见"当"没有"。</p>
   */
  permission?: string;
  /**
   * 单独取数的路径：配了就不读详情响应，而是按当前单据再请求一次。
   *
   * <p>批次追溯要回答"这批料领到了哪几张工单"，而工单在 MES、批次在 ERP——
   * 一个详情响应里装不下两个模块的数据。硬把 MES 的查询塞进 ERP 的 trace
   * 接口，会让 ERP 反过来依赖 MES。所以让这一段自己发一次请求：
   * 段级失败只让这一段说"读不到"，不该把整张详情拖成错误页。</p>
   *
   * <p>返回数组或分页信封（`records`）都认。</p>
   */
  path?: (row: Record<string, unknown>) => string;
  /** 这一段自己的权限码；与 {@link #permission} 同语义，写在这里更贴近取数 */
  pathPermission?: string;
  /** 段级请求失败时的说明，缺省「读取失败，明细不可用」 */
  errorText?: string;
  /**
   * 演示数据下这一段的内容（`?debug=1`）。
   *
   * <p>没有它，批次追溯里"领用到工单"这一段在演示环境永远是空的——
   * 评审时看不出这个功能存在过。</p>
   */
  mock?: (row: Record<string, unknown>) => Record<string, unknown>[];
}

/** 采购订单状态：与 `ScmStatus` 一一对应，前端只做展示 */
export const PURCHASE_STATUS: Record<string, ScreenStatusStyle> = {
  DRAFT: { label: '草稿', tone: 'flat' },
  APPROVED: { label: '已审核', tone: 'good' },
  PARTIALLY_RECEIVED: { label: '部分收货', tone: 'warn' },
  RECEIVED: { label: '已收货', tone: 'good' },
  CLOSED: { label: '已关闭', tone: 'flat' },
  CANCELLED: { label: '已取消', tone: 'bad' },
};

/**
 * 户部（ERP）采购订单页。
 *
 * <p>为什么是它：采购订单是 ERP 里"既有主表又有分录"的典型单据，一张页能同时验证
 * 列表滚动、关键字筛选、状态筛选、详情字段、分录表格五件事。做完这一页，
 * 其余列表页基本是复制配置。</p>
 */
export const PURCHASE_ORDER_PAGE: ScreenListPageSpec = {
  key: 'purchase-orders',
  title: '采购订单',
  listPath: '/erp/v1/scm/purchase-order/page',
  detailPath: (id) => `/erp/v1/scm/purchase-order/${id}`,
  permission: 'sys:erp:purchase:list',
  idKey: 'id',
  keywordParam: 'keyword',
  searchPlaceholder: '搜索单号 / 供应商…',
  statusParam: 'status',
  statuses: [
    { value: '', label: '全部状态' },
    { value: 'DRAFT', label: '草稿' },
    { value: 'APPROVED', label: '已审核' },
    { value: 'PARTIALLY_RECEIVED', label: '部分收货' },
    { value: 'RECEIVED', label: '已收货' },
    { value: 'CLOSED', label: '已关闭' },
    { value: 'CANCELLED', label: '已取消' },
  ],
  statusMap: PURCHASE_STATUS,
  /* 6 行/页：大屏 620px 里 KPI + 图表 + 工具栏之后只剩约 230px，
     6 行刚好排满且不需要滚动——列表翻页比"滚到第 7 行"更像台账。 */
  pageSize: 6,
  columns: [
    { key: 'docNo', label: '单号', width: '24%' },
    { key: 'supplierName', label: '供应商', width: '30%' },
    { key: 'docDate', label: '日期', width: '16%', format: 'date' },
    { key: 'totalAmount', label: '金额', width: '16%', format: 'money', align: 'right' },
    { key: 'status', label: '状态', width: '14%', format: 'status' },
  ],
  detailFields: [
    { key: 'docNo', label: '单号' },
    { key: 'status', label: '状态', format: 'status' },
    { key: 'supplierName', label: '供应商' },
    { key: 'docDate', label: '单据日期', format: 'date' },
    { key: 'expectedDate', label: '预计到货', format: 'date' },
    { key: 'currency', label: '币种' },
    { key: 'totalAmount', label: '订单总额', format: 'money', align: 'right' },
    { key: 'receivedAmount', label: '已收金额', format: 'money', align: 'right' },
  ],
  lineColumns: [
    { key: 'lineNo', label: '#', width: '6%' },
    { key: 'itemCode', label: '物料编码', width: '20%' },
    { key: 'itemName', label: '物料', width: '22%' },
    { key: 'quantity', label: '数量', width: '12%', format: 'count', align: 'right' },
    /* 已收单列一栏：收货之后这行收到哪儿了，得在单据上看得到，
       否则"部分收货"只是一个状态词，人还得去库存流水里倒推。 */
    { key: 'receivedQuantity', label: '已收', width: '12%', format: 'count', align: 'right' },
    { key: 'unitPrice', label: '单价', width: '14%', format: 'money', align: 'right' },
    { key: 'amount', label: '金额', width: '14%', format: 'money', align: 'right' },
  ],
  lineSource: 'lines',
  titleKey: 'docNo',
  /* 建单（S10）：采购订单是"主表 + 分录"的单据，光有主表会被 `@NotEmpty` 拒；
     所以这里同时配了可增删的分录块。供应商与仓库取远程主数据——采购单上
     填的是主键，让人手打主键只会填错。 */
  create: {
    title: '新建采购订单',
    path: '/erp/v1/scm/purchase-order',
    permission: 'sys:erp:purchase:add',
    fields: [
      {
        key: 'supplierId',
        label: '供应商',
        kind: 'select',
        required: true,
        optionsPath: '/erp/v1/supplier/page',
        optionsLabelKey: 'name',
      },
      {
        key: 'warehouseId',
        label: '收货仓库',
        kind: 'select',
        required: true,
        optionsPath: '/erp/v1/master-data/warehouse/page',
        optionsLabelKey: 'name',
      },
      { key: 'docDate', label: '单据日期', kind: 'date', required: true, half: true },
      { key: 'expectedDate', label: '预计到货', kind: 'date', half: true },
      {
        key: 'currency',
        label: '币种',
        kind: 'select',
        half: true,
        value: 'CNY',
        options: [
          { value: 'CNY', label: '人民币' },
          { value: 'USD', label: '美元' },
        ],
      },
      { key: 'remark', label: '备注', kind: 'textarea', half: true },
    ],
    lines: {
      label: '采购分录',
      min: 1,
      max: 12,
      fields: [
        { key: 'itemCode', label: '物料编码', required: true, width: '30%' },
        {
          key: 'quantity',
          label: '数量',
          kind: 'number',
          required: true,
          width: '18%',
          align: 'right',
          value: '1',
        },
        { key: 'unitPrice', label: '单价', kind: 'number', width: '18%', align: 'right' },
        { key: 'uom', label: '单位', width: '16%' },
      ],
    },
    submitLabel: '开单',
    doneText: '采购订单已开立',
  },
  /* 能办的事就挂在这张单上：草稿可审核、可取消，已审核只能取消。
     已收货/已关闭不露按钮——那两种状态后端会拒，露出来等于骗人。 */
  actions: [
    {
      key: 'approve',
      label: '审核',
      tone: 'good',
      permission: 'sys:erp:purchase:approve',
      path: (row) => `/erp/v1/scm/purchase-order/${String(row.id ?? '')}/approve`,
      when: (row) => row.status === 'DRAFT',
      doneText: '已审核，可通知供应商发货',
      nextStatus: 'APPROVED',
    },
    {
      key: 'receive',
      label: '收货',
      tone: 'warn',
      permission: 'sys:erp:purchase:receive',
      /* 只有已审核/部分收货能收：草稿还没批准，已收货再收后端会拒。
         收货要按行报价，所以挂一张动作表单，而不是点一下直接 POST。 */
      when: (row) => row.status === 'APPROVED' || row.status === 'PARTIALLY_RECEIVED',
      form: {
        title: '登记收货',
        path: (row) => `/erp/v1/scm/purchase-order/${String(row.id ?? '')}/receive`,
        permission: 'sys:erp:purchase:receive',
        fields: [
          {
            key: 'receiveDate',
            label: '收货日期',
            kind: 'date',
            required: true,
            half: true,
          },
        ],
        /* 日期在打开时取今天：写成静态 value 会在屏风上挂一整天，跨零点就错一天 */
        seed: () => ({ receiveDate: localToday() }),
        /* 效期早于生产日期会被后端 `StockBatch.validateDates` 拒（BATCH_INVALID）。
           等它回话的代价是整张 12 行的表已经填完了，而屏风上没有第二处能看出
           是哪一行填反了——所以在发请求前就按行拦。 */
        validate: (values) => {
          const lines = Array.isArray(values.lines)
            ? (values.lines as Record<string, unknown>[])
            : [];
          for (const line of lines) {
            const made = String(line.productionDate ?? '');
            const expires = String(line.expiryDate ?? '');
            /* YYYY-MM-DD 直接比字符串就是比日期，不用造 Date（时区会把日期挪一天） */
            if (made && expires && expires < made) return '有效期不能早于生产日期';
          }
          return null;
        },
        lines: {
          label: '收货分录',
          min: 1,
          /* 行由这张单决定：行号、物料是单据带过来的，允许增删只会让人
             凭空造一个后端不存在的行号。 */
          fixed: true,
          fields: [
            { key: 'lineNo', label: '行号', kind: 'number', width: '6%', readOnly: true },
            { key: 'itemCode', label: '物料编码', width: '14%', readOnly: true, submit: false },
            { key: 'itemName', label: '物料', width: '14%', readOnly: true, submit: false },
            {
              key: 'remaining',
              label: '待收',
              kind: 'number',
              width: '9%',
              align: 'right',
              readOnly: true,
              submit: false,
            },
            {
              key: 'quantity',
              label: '本次收货',
              kind: 'number',
              width: '11%',
              align: 'right',
              required: true,
              /* 后端 `Quantities.requirePositive`：0 会被拒，前端先拦一道 */
              min: 0.0001,
              minText: '本次收货需大于 0',
            },
            /* 批次三列可选：不填就是不登记批次（后端按 `batchNo == null` 分流）。
               留空的格子**不进命令体**——送空串会被 `StockBatch.of` 判成
               "批次号不能为空" 而整单被拒，这条坑在表单层就堵住。 */
            { key: 'batchNo', label: '批次号', width: '17%' },
            { key: 'productionDate', label: '生产日期', kind: 'date', width: '14%' },
            { key: 'expiryDate', label: '有效期至', kind: 'date', width: '15%' },
          ],
          /* 只列还有未收量的行：已收满的行预填 0 交上去，后端只会回一句
             "收货数量必须大于 0"，而人不知道该删哪一行。 */
          seed: (row) => {
            const lines = Array.isArray(row.lines) ? (row.lines as Record<string, unknown>[]) : [];
            const pending: Record<string, unknown>[] = [];
            for (const line of lines) {
              const remaining =
                Math.round(
                  (Number(line.quantity ?? 0) - Number(line.receivedQuantity ?? 0)) * 1000,
                ) / 1000;
              if (remaining <= 0) continue;
              pending.push({
                lineNo: line.lineNo,
                itemCode: line.itemCode ?? '',
                itemName: line.itemName ?? '',
                remaining,
                quantity: remaining,
              });
            }
            return pending;
          },
        },
        submitLabel: '确认收货',
        doneText: '收货已登记',
      },
      doneText: '收货已登记',
    },
    {
      key: 'cancel',
      label: '取消',
      tone: 'bad',
      permission: 'sys:erp:purchase:cancel',
      path: (row) => `/erp/v1/scm/purchase-order/${String(row.id ?? '')}/cancel`,
      when: (row) => row.status === 'DRAFT' || row.status === 'APPROVED',
      confirm: '取消后不可恢复，确定取消这张单？',
      doneText: '订单已取消',
      nextStatus: 'CANCELLED',
    },
  ],
};

/**
 * 效期语气：早于今天就标红。
 *
 * <p>列表与详情共用一条规则——同一批货在两处一个红一个黑，人会以为其中一处是
 * 缓存。只标"过期"这个事实，不标"临期"：临期多少天是仓库口径，前端替它定
 * 等于把一条业务规则藏进了配色里。</p>
 */
function expiryTone(row: Record<string, unknown>): 'bad' | null {
  const expires = String(row.expiryDate ?? '');
  if (!expires) return null;
  return expires < localToday() ? 'bad' : null;
}

/**
 * 库存批次页（S12）：收货时填的批次，在这里对得上账。
 *
 * <p><b>为什么收货之后必须有一页能看批次。</b>批次号、生产日期、有效期是收货时
 * 手填进去的；填完在城里再也找不到，它就只是"填了个寂寞"——批次的全部价值在于
 * 事后能按批次反查到物料与入库单。接口是现成的只读分页
 * （`/scm/stock/batch/page`），不配动作用不着写任何新后端。</p>
 *
 * <p><b>为什么没有「新建批次」。</b>批次只能由入库动作产生（采购收货、完工入库），
 * 手开一条等于凭空造一个没有流水的库存对象。台账页天生只读。</p>
 */
export const STOCK_BATCH_PAGE: ScreenListPageSpec = {
  key: 'stock-batches',
  title: '库存批次',
  listPath: '/erp/v1/scm/stock/batch/page',
  permission: 'sys:erp:stock:batch:list',
  keywordParam: 'keyword',
  searchPlaceholder: '搜索批次号 / 物料…',
  columns: [
    { key: 'batchNo', label: '批次号', width: '20%' },
    { key: 'itemName', label: '物料', width: '24%' },
    /* 效期是这一页最该被扫到的信息：日期列留够宽度，不跟物料名称抢位置 */
    { key: 'productionDate', label: '生产日期', width: '13%', format: 'date' },
    {
      key: 'expiryDate',
      label: '有效期至',
      width: '13%',
      format: 'date',
      tone: expiryTone,
    },
    { key: 'quantity', label: '可用数量', width: '14%', format: 'count', align: 'right' },
    { key: 'sourceId', label: '入库单号', width: '16%' },
  ],
  detailFields: [
    { key: 'batchNo', label: '批次号' },
    { key: 'itemCode', label: '物料编码' },
    { key: 'itemName', label: '物料' },
    { key: 'productionDate', label: '生产日期', format: 'date' },
    { key: 'expiryDate', label: '有效期至', format: 'date', tone: expiryTone },
    { key: 'quantity', label: '可用数量', format: 'count', align: 'right' },
    { key: 'sourceType', label: '来源', format: 'status' },
    { key: 'sourceId', label: '入库单号' },
    { key: 'remark', label: '备注' },
  ],
  /* 追溯：`/stock/batch/{id}/trace` 返回 `{batch, inbound, outbound}`。
     摊平后字段照旧可读，两向流水各画一张表。 */
  detailPath: (id) => `/erp/v1/scm/stock/batch/${id}/trace`,
  detailUnwrap: 'batch',
  detailSections: [
    {
      source: 'inbound',
      label: '入库来源',
      emptyText: '没有入库流水',
      /* 记量不记钱：仓库查批次要的是"这批还有多少、从哪来"，
         金额属于成本口径，屏风上给一行会让人以为那是可退的数量。 */
      columns: [
        { key: 'docNo', label: '单号', width: '26%' },
        { key: 'sourceType', label: '来源', width: '20%', format: 'status' },
        { key: 'quantity', label: '数量', width: '16%', format: 'count', align: 'right' },
        { key: 'occurredAt', label: '发生时间', width: '38%', format: 'datetime' },
      ],
    },
    {
      source: 'outbound',
      label: '出库去向',
      emptyText: '还没有出库，这批料原封未动',
      columns: [
        { key: 'docNo', label: '单号', width: '26%' },
        { key: 'sourceType', label: '去向', width: '20%', format: 'status' },
        { key: 'quantity', label: '数量', width: '16%', format: 'count', align: 'right' },
        { key: 'occurredAt', label: '发生时间', width: '38%', format: 'datetime' },
      ],
    },
    {
      /* 第三段跨模块取数：批次在 ERP，工单在 MES。ERP 的 trace 响应里没有工单号，
         硬塞会让 ERP 反过来依赖 MES，所以这一段自己发一次请求（见 `path`）。
         缺 `sys:mes:execution:list` 的人整段不画——"看不见工单"与"没领用过"
         是两件事，不能画成同一张空表。 */
      source: 'issues',
      label: '领用到工单',
      emptyText: '这批料还没有被领用到工单',
      pathPermission: 'sys:mes:execution:list',
      path: (row) => {
        const batchNo = encodeURIComponent(String(row.batchNo ?? ''));
        const itemCode = encodeURIComponent(String(row.itemCode ?? ''));
        return `/mes/v1/execution/material-issue/by-batch?batchNo=${batchNo}&itemCode=${itemCode}`;
      },
      mock: (row) => mockBatchIssues(row),
      errorText: '工单侧读不到（可能没有 MES 权限或服务未启动）',
      columns: [
        { key: 'issueNo', label: '领料单', width: '20%' },
        { key: 'workOrderCode', label: '工单', width: '22%' },
        { key: 'operationCode', label: '工序', width: '12%' },
        { key: 'quantity', label: '数量', width: '12%', format: 'count', align: 'right' },
        { key: 'issuedAt', label: '领用时间', width: '34%', format: 'datetime' },
      ],
    },
  ],
  /* 来源类型是 `ScmStatus.SOURCE_*` / `MfgStatus.SOURCE_*` 的码：不翻译，
     详情里会显示 GOODS_RECEIPT，看着像接口漏填了字段。出入库两向共用这张表。 */
  statusMap: {
    GOODS_RECEIPT: { label: '采购收货', tone: 'good' },
    PRODUCTION_RECEIPT: { label: '完工入库', tone: 'good' },
    PRODUCTION_ISSUE: { label: '生产领料', tone: 'warn' },
    SHIPMENT: { label: '销售发货', tone: 'warn' },
    TRANSFER: { label: '调拨', tone: 'flat' },
    STOCK_ADJUST: { label: '库存调整', tone: 'warn' },
    STOCKTAKE: { label: '盘点', tone: 'warn' },
    SALES_RETURN: { label: '销售退货', tone: 'flat' },
    PURCHASE_RETURN: { label: '采购退货', tone: 'bad' },
  },
  titleKey: 'batchNo',
};

/**
 * 登录结果：与后端 `login_result` 一一对应。
 *
 * <p>「失败」用红灯而不是黄灯：登录失败是枢密殿唯一需要立刻看的信号，
 * 黄灯在夜间监视器上基本看不出来。</p>
 */
export const LOGIN_RESULT_STYLE: Record<string, ScreenStatusStyle> = {
  SUCCESS: { label: '成功', tone: 'good' },
  FAILURE: { label: '失败', tone: 'bad' },
  LOGOUT: { label: '登出', tone: 'flat' },
};

/**
 * 登录历史页（S5 / T5.2）：枢密殿的屏风页。
 *
 * <p><b>为什么这张表不配搜索框。</b>2D 的登录历史接口只有
 * `userId / result / startTime / endTime`，<b>没有 keyword</b>。给一个搜索框、
 * 把关键字发过去、后端默默忽略，是"按了没反应"这类最难查的问题——
 * 宁可少一个框，也不要一个不生效的框。</p>
 *
 * <p>列只留五样：谁、成没成、用什么登的、从哪来、什么时候。
 * 失败原因埋在详情里：撞库排查要看的是"同一 IP 大量失败"，
 * 而不是某一行的具体原因。</p>
 */
export const LOGIN_HISTORY_PAGE: ScreenListPageSpec = {
  key: 'login-history',
  title: '登录历史',
  listPath: '/login-history/v1/page',
  permission: 'sys:login:history:list',
  idKey: 'id',
  statusParam: 'result',
  statuses: [
    { value: '', label: '全部结果' },
    { value: 'SUCCESS', label: '成功' },
    { value: 'FAILURE', label: '失败' },
    { value: 'LOGOUT', label: '登出' },
  ],
  statusMap: LOGIN_RESULT_STYLE,
  pageSize: 6,
  columns: [
    { key: 'username', label: '账号', width: '24%' },
    { key: 'loginResult', label: '结果', width: '14%', format: 'status' },
    { key: 'loginType', label: '方式', width: '14%' },
    { key: 'ip', label: '来源 IP', width: '26%' },
    { key: 'loginTime', label: '时间', width: '22%', format: 'datetime' },
  ],
  detailFields: [
    { key: 'username', label: '账号' },
    { key: 'loginResult', label: '结果', format: 'status' },
    { key: 'loginType', label: '登录方式' },
    { key: 'failureReason', label: '失败原因' },
    { key: 'ip', label: '来源 IP' },
    { key: 'userAgent', label: '客户端' },
    { key: 'loginTime', label: '事件时间', format: 'datetime' },
    { key: 'deviceFingerprint', label: '设备指纹' },
  ],
  titleKey: 'username',
};

/**
 * 支付单状态：与后端 `PayOrderStatus` 一一对应。
 *
 * <p>「待支付」给黄灯而不是灰灯：它不是历史状态，是**还没做完的事**。
 * 一张挂着 3 天的待支付单，比一条已退款记录更值得值班的人看一眼。</p>
 */
export const PAY_STATUS_STYLE: Record<string, ScreenStatusStyle> = {
  CREATED: { label: '待支付', tone: 'warn' },
  PAID: { label: '已支付', tone: 'good' },
  CANCELLED: { label: '已取消', tone: 'flat' },
  REFUNDED: { label: '已退款', tone: 'warn' },
};

/**
 * 支付单管理页（S5 / T5.3）：度支殿的屏风页。
 *
 * <p>列只留五样：单号、业务标识、金额、状态、建单时间。渠道与流水号在详情里——
 * 列表是"哪笔单出问题了"，详情才是"这笔单怎么走的"。</p>
 *
 * <p>关键字筛选是**真支持**的（后端 `PayOrderQueryRequest.keyword` 会同时模糊匹配
 * 单号与业务标识），所以这里给搜索框；状态筛选用 `status`，与后端字段同名。</p>
 *
 * <p>不配 `detailPath`：列表行已经带回详情需要的全部字段，再请求一次只会让
 * "点开有半秒空白"，而支付单的详情不会在列表与详情之间变化。</p>
 */
export const PAY_ORDER_PAGE: ScreenListPageSpec = {
  key: 'pay-orders',
  title: '支付单',
  listPath: '/pay/v1/order/page',
  permission: 'sys:pay:list',
  idKey: 'id',
  keywordParam: 'keyword',
  searchPlaceholder: '搜索单号 / 业务标识…',
  statusParam: 'status',
  statuses: [
    { value: '', label: '全部状态' },
    { value: 'CREATED', label: '待支付' },
    { value: 'PAID', label: '已支付' },
    { value: 'CANCELLED', label: '已取消' },
    { value: 'REFUNDED', label: '已退款' },
  ],
  statusMap: PAY_STATUS_STYLE,
  pageSize: 6,
  columns: [
    { key: 'orderNo', label: '单号', width: '26%' },
    { key: 'businessKey', label: '业务标识', width: '22%' },
    { key: 'amount', label: '金额', width: '16%', format: 'money', align: 'right' },
    { key: 'status', label: '状态', width: '16%', format: 'status' },
    { key: 'createTime', label: '建单', width: '20%', format: 'datetime' },
  ],
  detailFields: [
    { key: 'orderNo', label: '单号' },
    { key: 'businessKey', label: '业务标识' },
    { key: 'amount', label: '金额', format: 'money' },
    { key: 'currency', label: '币种' },
    { key: 'channel', label: '渠道' },
    { key: 'status', label: '状态', format: 'status' },
    { key: 'payTime', label: '支付时间', format: 'datetime' },
    { key: 'channelTradeNo', label: '渠道流水号' },
    { key: 'refundAmount', label: '已退金额', format: 'money' },
    { key: 'createTime', label: '建单时间', format: 'datetime' },
  ],
  titleKey: 'orderNo',
};

/**
 * 文件台账页（S5 / T5.4）：藏书殿的屏风页。
 *
 * <p>列只留五样：文件名、桶、大小、类型、上传时间。objectKey / md5 / 上传人放详情——
 * 列表要回答的是"这一批东西是什么"，不是"这个对象落在哪个键上"。</p>
 *
 * <p>关键字筛选是**真支持**的：后端 `FilePageRequest.originalName` 会按原始文件名模糊匹配。
 * **不给状态筛选**：`FilePageRequest` 里没有 status 参数（文件状态 1/0/2 只在管理端用），
 * 给一个不生效的下拉比少一个框更难查。</p>
 *
 * <p>不配 `detailPath`：列表行已经带回详情需要的全部字段，再请求一次只会让点开有半秒空白。</p>
 */
export const FILE_ASSET_PAGE: ScreenListPageSpec = {
  key: 'files',
  title: '文件台账',
  listPath: '/file/v1/page',
  permission: 'sys:file:list',
  idKey: 'id',
  keywordParam: 'originalName',
  searchPlaceholder: '搜索文件名…',
  /* 6 行/页：大屏 620px 里 KPI + 图表 + 工具栏之后只剩约 230px */
  pageSize: 6,
  columns: [
    { key: 'originalName', label: '文件名', width: '34%' },
    { key: 'bucket', label: '桶', width: '18%' },
    { key: 'fileSize', label: '大小', width: '16%', format: 'size', align: 'right' },
    { key: 'contentType', label: '类型', width: '16%' },
    { key: 'createTime', label: '上传', width: '16%', format: 'datetime' },
  ],
  detailFields: [
    { key: 'originalName', label: '原始文件名' },
    { key: 'fileName', label: '存储文件名' },
    { key: 'bucket', label: '桶' },
    { key: 'objectKey', label: '对象键' },
    { key: 'fileSize', label: '大小', format: 'size' },
    { key: 'contentType', label: '类型' },
    { key: 'md5', label: 'MD5' },
    { key: 'uploaderId', label: '上传人 ID' },
    { key: 'createTime', label: '上传时间', format: 'datetime' },
  ],
  titleKey: 'originalName',
};

/**
 * 任务状态：`job_info.status` 只有两位（1 运行中 / 0 已停止），前端只做展示。
 *
 * <p>「已停止」给 flat 而不是 bad：停用是**主动决定**，不是故障。
 * 给红灯会让值班的人以为任务挂了，然后去查一个本来就不该在跑的任务。</p>
 */
export const JOB_STATUS_STYLE: Record<string, ScreenStatusStyle> = {
  '1': { label: '运行中', tone: 'good' },
  '0': { label: '已停止', tone: 'flat' },
};

/**
 * 定时任务页（S5 / T5.5）：时辰殿的屏风页。
 *
 * <p>列只留五样：任务、分组、计划、状态、下次。handler / 执行器 / 重试策略放详情——
 * 列表要回答的是"哪些任务在跑、按什么节奏跑"，不是"这个 Bean 叫什么"。</p>
 *
 * <p>关键字与状态**两个筛选都给**：`JobInfoQueryRequest` 真支持 `keyword`（任务名模糊）
 * 与 `status`（1/0），给了就真发。状态值是字符串 `'1'`/`'0'`，与行里的数字用
 * `String()` 对齐——发成 `"RUNNING"` 这种自造枚举后端会当成不匹配，静默返回全部。</p>
 *
 * <p>不配 `detailPath`：列表行已带回详情需要的全部字段，再请求一次只会让点开有半秒空白。</p>
 */
export const JOB_INFO_PAGE: ScreenListPageSpec = {
  key: 'jobs',
  title: '定时任务',
  listPath: '/job/v1/info/page',
  permission: 'sys:job:list',
  idKey: 'id',
  keywordParam: 'keyword',
  searchPlaceholder: '搜索任务名…',
  statusParam: 'status',
  statuses: [
    { value: '', label: '全部状态' },
    { value: '1', label: '运行中' },
    { value: '0', label: '已停止' },
  ],
  statusMap: JOB_STATUS_STYLE,
  /* 6 行/页：大屏 620px 里 KPI + 图表 + 工具栏之后只剩约 230px */
  pageSize: 6,
  columns: [
    { key: 'jobName', label: '任务', width: '30%' },
    { key: 'jobGroup', label: '分组', width: '16%' },
    { key: 'cronExpression', label: '计划', width: '22%' },
    { key: 'status', label: '状态', width: '14%', format: 'status' },
    { key: 'nextFireTime', label: '下次', width: '18%', format: 'datetime' },
  ],
  detailFields: [
    { key: 'jobName', label: '任务名' },
    { key: 'jobGroup', label: '分组' },
    { key: 'handlerBean', label: '执行器 Bean' },
    { key: 'executorApp', label: '执行器应用' },
    { key: 'jobCode', label: '任务编码' },
    { key: 'cronExpression', label: 'Cron 表达式' },
    { key: 'misfirePolicy', label: '错过策略' },
    { key: 'maxRetry', label: '重试上限' },
    { key: 'failCount', label: '累计失败' },
    { key: 'status', label: '状态', format: 'status' },
    { key: 'nextFireTime', label: '下次执行', format: 'datetime' },
    { key: 'remark', label: '备注' },
  ],
  titleKey: 'jobName',
};

/**
 * 流程实例状态：`process_instance.status`，0 运行中 / 1 已通过 / 2 已驳回 / 3 已撤销。
 *
 * <p>「运行中」给 warn 而不是 good：它不是一种健康状态，而是"还没批完"——
 * 绿灯会让人以为这一屏全都没问题。</p>
 */
export const INSTANCE_STATUS_STYLE: Record<string, ScreenStatusStyle> = {
  '0': { label: '运行中', tone: 'warn' },
  '1': { label: '已通过', tone: 'good' },
  '2': { label: '已驳回', tone: 'bad' },
  '3': { label: '已撤销', tone: 'flat' },
};

/**
 * 审批任务状态：`process_task.status`，0 待办 / 1 已同意 / 2 已驳回 / 3 已取消。
 *
 * <p><b>与实例状态码值相同、含义不同</b>（实例 0 = 运行中，任务 0 = 待办）。详情里的
 * 审批链必须用这份字典，靠列级 {@link ScreenColumn#statusMap} 覆盖页面级字典——
 * 否则"待办"会被译成"运行中"，而且不报错。</p>
 */
export const TASK_STATUS_STYLE: Record<string, ScreenStatusStyle> = {
  '0': { label: '待办', tone: 'warn' },
  '1': { label: '已同意', tone: 'good' },
  '2': { label: '已驳回', tone: 'bad' },
  '3': { label: '已取消', tone: 'flat' },
};

/**
 * 流程实例页（S5 / T5.6）：政事殿的屏风页。
 *
 * <p>列只留五样：标题、流程、发起人、状态、发起时间。列表回答的是"哪些奏折在途"，
 * 不是"这条单子的每个字段"。</p>
 *
 * <p>关键字参数是 {@code title}（模糊匹配），不是 {@code keyword}——
 * `ProcessInstanceQueryRequest` 只有 {@code title / status / definitionCode / initiator}
 * 四个条件。发一个后端不认的参数，Spring 会静默忽略，搜索框就成了摆设。</p>
 *
 * <p>详情配 {@code detailPath}：实例详情接口会把该实例的审批链（{@code tasks}）一并带回，
 * 这是整个页面最值得看的东西——它卡在谁那里、批注写了什么。审批链用
 * {@link TASK_STATUS_STYLE} 翻译，不能沿用实例字典。</p>
 */
export const PROCESS_INSTANCE_PAGE: ScreenListPageSpec = {
  key: 'instances',
  title: '流程实例',
  listPath: '/workflow/v1/instance/page',
  detailPath: (id) => `/workflow/v1/instance/${id}`,
  permission: 'sys:workflow:instance:list',
  idKey: 'id',
  keywordParam: 'title',
  searchPlaceholder: '搜索流程标题…',
  statusParam: 'status',
  statuses: [
    { value: '', label: '全部状态' },
    { value: '0', label: '运行中' },
    { value: '1', label: '已通过' },
    { value: '2', label: '已驳回' },
    { value: '3', label: '已撤销' },
  ],
  statusMap: INSTANCE_STATUS_STYLE,
  /* 6 行/页：大屏 620px 里 KPI + 图表 + 工具栏之后只剩约 230px */
  pageSize: 6,
  columns: [
    { key: 'title', label: '流程标题', width: '34%' },
    { key: 'definitionCode', label: '流程', width: '20%' },
    { key: 'initiator', label: '发起人', width: '16%' },
    { key: 'status', label: '状态', width: '14%', format: 'status' },
    { key: 'createTime', label: '发起', width: '16%', format: 'datetime' },
  ],
  detailFields: [
    { key: 'title', label: '流程标题' },
    { key: 'definitionCode', label: '流程编码' },
    { key: 'definitionVersion', label: '定义版本' },
    { key: 'businessKey', label: '业务键' },
    { key: 'initiator', label: '发起人' },
    { key: 'status', label: '状态', format: 'status' },
    { key: 'currentNodeKey', label: '当前节点' },
    { key: 'createTime', label: '发起时间', format: 'datetime' },
    { key: 'updateTime', label: '最近变更', format: 'datetime' },
  ],
  lineColumns: [
    { key: 'nodeName', label: '审批节点', width: '26%' },
    { key: 'assignee', label: '审批人', width: '18%' },
    { key: 'status', label: '结果', width: '14%', format: 'status', statusMap: TASK_STATUS_STYLE },
    { key: 'comment', label: '意见', width: '26%' },
    { key: 'updateTime', label: '时间', width: '16%', format: 'datetime' },
  ],
  lineSource: 'tasks',
  titleKey: 'title',
};

/**
 * 表单定义状态：`form_definition.status`，1 正常 / 0 禁用。
 *
 * <p>禁用给 flat 而不是 bad：停用是主动决定（这张表不收了），不是故障。
 * 给红灯会让人每次路过都想点进去查一遍。</p>
 */
export const FORM_STATUS_STYLE: Record<string, ScreenStatusStyle> = {
  '1': { label: '正常', tone: 'good' },
  '0': { label: '禁用', tone: 'flat' },
};

/**
 * 表单定义页（S5 / T5.7）：考功殿的屏风页。
 *
 * <p>列只留五样：表单名、编码、分类、状态、最近更新。这一屏回答的是"有哪些表在收数、
 * 哪张表刚改过"，不是"某个字段怎么配"。</p>
 *
 * <p>关键字参数是 {@code name}（模糊匹配），不是 {@code keyword}——
 * `FormQueryRequest` 只有 {@code name / code / status / category} 四个条件，
 * 发一个后端不认的参数会被 Spring 静默忽略，搜索框就成了摆设。</p>
 *
 * <p>详情配 {@code detailPath}：定义详情会把字段配置（{@code fields}）一并带回，
 * 这是列表行里没有的信息——这张表到底有哪几个字段、哪些不在表单上显示。
 * 控件类型保持后端原值（text / select / date…）：前端没有一份可信的中文映射，
 * 猜一个不如照原文写。</p>
 */
export const FORM_DEFINITION_PAGE: ScreenListPageSpec = {
  key: 'forms',
  title: '表单定义',
  listPath: '/form/v1/definition/page',
  detailPath: (id) => `/form/v1/definition/${id}`,
  permission: 'sys:form:list',
  idKey: 'id',
  keywordParam: 'name',
  searchPlaceholder: '搜索表单名称…',
  statusParam: 'status',
  statuses: [
    { value: '', label: '全部状态' },
    { value: '1', label: '正常' },
    { value: '0', label: '禁用' },
  ],
  statusMap: FORM_STATUS_STYLE,
  /* 6 行/页：大屏 620px 里 KPI + 图表 + 工具栏之后只剩约 230px */
  pageSize: 6,
  columns: [
    { key: 'name', label: '表单', width: '32%' },
    { key: 'code', label: '编码', width: '24%' },
    { key: 'category', label: '分类', width: '16%' },
    { key: 'status', label: '状态', width: '12%', format: 'status' },
    { key: 'updateTime', label: '更新', width: '16%', format: 'datetime' },
  ],
  detailFields: [
    { key: 'name', label: '表单名称' },
    { key: 'code', label: '表单编码' },
    { key: 'category', label: '分类' },
    { key: 'version', label: '版本' },
    { key: 'status', label: '状态', format: 'status' },
    { key: 'tags', label: '标签' },
    { key: 'remark', label: '备注' },
    { key: 'createTime', label: '创建时间', format: 'datetime' },
    { key: 'updateTime', label: '更新时间', format: 'datetime' },
  ],
  lineColumns: [
    { key: 'fieldLabel', label: '字段', width: '38%' },
    { key: 'widgetType', label: '控件', width: '22%' },
    { key: 'sortNo', label: '排序', width: '16%', align: 'right', format: 'count' },
    { key: 'status', label: '状态', width: '24%', format: 'status' },
  ],
  lineSource: 'fields',
  titleKey: 'name',
};

/**
 * 消息记录状态：`msg_record.status`，由该消息全部投递结果聚合而来。
 *
 * <p>「待投递 / 投递中」给 warn 而不是 flat：它们不是"进行中"这么中性的事——
 * 停在 PENDING 意味着业务方已经收到成功响应、收件人却什么都没收到，
 * 这是消息服务最典型的静默失效。中性色会让它和"已发送"看起来一样。</p>
 */
export const MESSAGE_STATUS_STYLE: Record<string, ScreenStatusStyle> = {
  PENDING: { label: '待投递', tone: 'warn' },
  DISPATCHING: { label: '投递中', tone: 'warn' },
  SENT: { label: '已发送', tone: 'flat' },
  DELIVERED: { label: '已送达', tone: 'good' },
  PARTIAL: { label: '部分失败', tone: 'warn' },
  FAILED: { label: '失败', tone: 'bad' },
  MOCKED: { label: '演示', tone: 'flat' },
  SKIPPED: { label: '已跳过', tone: 'flat' },
  EXPIRED: { label: '过期未发', tone: 'bad' },
};

/**
 * 投递状态：`msg_delivery.status`，与消息状态<b>不是同一套码值</b>。
 *
 * <p>详情里的投递明细必须用这份字典，靠列级 {@link ScreenColumn#statusMap} 覆盖
 * 页面级字典：{@code READ}（已读）与 {@code BOUNCED}（退信）在消息状态里根本不存在，
 * 用页面级字典会把它们原样显示成英文，而且不报错。</p>
 */
export const DELIVERY_STATUS_STYLE: Record<string, ScreenStatusStyle> = {
  SENT: { label: '已提交', tone: 'flat' },
  DELIVERED: { label: '已送达', tone: 'good' },
  READ: { label: '已读', tone: 'good' },
  BOUNCED: { label: '退信', tone: 'bad' },
  FAILED: { label: '失败', tone: 'bad' },
  SKIPPED: { label: '已跳过', tone: 'flat' },
  MOCKED: { label: '演示', tone: 'flat' },
  EXPIRED: { label: '过期', tone: 'bad' },
};

/**
 * 消息记录页（S5 / T5.8）：通政殿的屏风页。
 *
 * <p>列只留五样：标题、业务类型、渠道、状态、创建时间。这一屏回答的是"最近这些信送给谁了、
 * 哪些没送出去"，不是"某条消息的正文写了什么"。</p>
 *
 * <p><b>没有搜索框</b>：`MessageRecordQueryRequest` 只有 {@code bizType / bizId / status /
 * channel} 四个条件，没有关键字（标题模糊匹配）——配一个 {@code keywordParam} 也会被
 * Spring 静默忽略，搜索框就成了纯摆设。宁可不给，也不给一个按了没反应的框。</p>
 *
 * <p>状态筛选项按"问题优先"排：失败、部分失败、待投递排在最前，正常态靠后。
 * 排查的人十次里有九次是来找坏消息的，不该让他每次先滚过五个正常态。</p>
 *
 * <p>详情配 {@code detailPath}：记录详情会把各渠道投递明细（{@code deliveries}）一并带回，
 * 这是列表行里没有的信息——一条消息发了几个渠道、每个渠道成没成、失败原因是什么。
 * 正文 {@code content} 不进详情：它是 TEXT，长度不受控，塞进 620px 的屏风会把版面顶穿，
 * 要看全文去 2D 后台。</p>
 */
export const MESSAGE_RECORD_PAGE: ScreenListPageSpec = {
  key: 'messages',
  title: '消息记录',
  listPath: '/message/v1/record/page',
  detailPath: (id) => `/message/v1/record/${id}`,
  permission: 'sys:message:record:list',
  idKey: 'id',
  statusParam: 'status',
  statuses: [
    { value: '', label: '全部状态' },
    { value: 'FAILED', label: '失败' },
    { value: 'PARTIAL', label: '部分失败' },
    { value: 'PENDING', label: '待投递' },
    { value: 'DISPATCHING', label: '投递中' },
    { value: 'EXPIRED', label: '过期未发' },
    { value: 'DELIVERED', label: '已送达' },
    { value: 'SENT', label: '已发送' },
    { value: 'SKIPPED', label: '已跳过' },
    { value: 'MOCKED', label: '演示' },
  ],
  statusMap: MESSAGE_STATUS_STYLE,
  /* 6 行/页：大屏 620px 里 KPI + 图表 + 工具栏之后只剩约 230px */
  pageSize: 6,
  columns: [
    { key: 'title', label: '标题', width: '34%' },
    { key: 'bizType', label: '业务类型', width: '20%' },
    { key: 'channels', label: '渠道', width: '16%' },
    { key: 'status', label: '状态', width: '14%', format: 'status' },
    { key: 'createTime', label: '创建', width: '16%', format: 'datetime' },
  ],
  detailFields: [
    { key: 'title', label: '标题' },
    { key: 'bizType', label: '业务类型' },
    { key: 'bizId', label: '业务标识' },
    { key: 'templateCode', label: '模板编码' },
    { key: 'channels', label: '渠道' },
    { key: 'status', label: '状态', format: 'status' },
    { key: 'priority', label: '优先级' },
    { key: 'createTime', label: '创建时间', format: 'datetime' },
  ],
  lineColumns: [
    { key: 'channel', label: '渠道', width: '14%' },
    { key: 'recipient', label: '接收人', width: '24%' },
    {
      key: 'status',
      label: '结果',
      width: '14%',
      format: 'status',
      statusMap: DELIVERY_STATUS_STYLE,
    },
    { key: 'errorMessage', label: '失败原因', width: '28%' },
    { key: 'sentAt', label: '投递时间', width: '20%', format: 'datetime' },
  ],
  lineSource: 'deliveries',
  titleKey: 'title',
};

/**
 * 审计业务结果：`audit_log.biz_status`，1 成功 / 0 失败。
 *
 * <p>失败给 bad 而不是 flat：起居殿这一屏是给审计管理员查"谁做过什么、有没有失败"的，
 * 失败记录混在一片中性灰里等于没筛出来。</p>
 */
export const AUDIT_RESULT_STYLE: Record<string, ScreenStatusStyle> = {
  '1': { label: '成功', tone: 'good' },
  '0': { label: '失败', tone: 'bad' },
};

/**
 * 审计日志页（S5 / T5.9）：起居殿的屏风页，只读。
 *
 * <p>列只留五样：操作时间、操作人、模块、操作类型、结果。这一屏回答的是"最近谁在系统里
 * 做了什么、哪些失败了"，不是"某条操作的完整请求报文"——那是 2D 审计中心的活。</p>
 *
 * <p><b>关键字参数是 `username` 不是 `keyword`</b>：`AuditLogQueryRequest` 只有
 * {@code username}（模糊匹配）这个文本条件，配 `keyword` 会被 Spring 静默忽略。</p>
 *
 * <p><b>状态筛选走 `bizStatus`</b>（1/0），接口收 Integer；这里传字符串由 Spring 转换。
 * 不配 `detailPath`：详情接口 {@code /audit/v1/log/{id}} 返回的字段与列表行一致（同一个
 * {@code AuditLogVO}），再请求一次拿不到新信息，反而会在 620px 大屏上把 requestParams / resultBody
 * 两个 TEXT 顶进来撑破版面。要看完整报文去 2D 审计中心。</p>
 */
export const AUDIT_LOG_PAGE: ScreenListPageSpec = {
  key: 'audit-logs',
  title: '审计日志',
  listPath: '/audit/v1/log/page',
  permission: 'sys:audit:log:list',
  idKey: 'id',
  keywordParam: 'username',
  searchPlaceholder: '搜索操作人…',
  statusParam: 'bizStatus',
  statuses: [
    { value: '', label: '全部结果' },
    { value: '0', label: '失败' },
    { value: '1', label: '成功' },
  ],
  statusMap: AUDIT_RESULT_STYLE,
  /* 6 行/页：大屏 620px 里 KPI + 图表 + 工具栏之后只剩约 230px */
  pageSize: 6,
  columns: [
    { key: 'createTime', label: '操作时间', width: '22%', format: 'datetime' },
    { key: 'username', label: '操作人', width: '18%' },
    { key: 'module', label: '模块', width: '22%' },
    { key: 'operateType', label: '操作', width: '18%' },
    { key: 'bizStatus', label: '结果', width: '20%', format: 'status' },
  ],
  titleKey: 'operation',
};

/**
 * 工单状态：与后端 `MesWorkOrder.status` 一一对应，前端只做展示。
 *
 * <p>「暂停」给黄灯而不是灰灯：暂停的工单还占着工位与物料，它跟"已完成"完全不同——
 * 灰灯会让人以为这条线已经完结了。「已取消」才是灰的。</p>
 */
export const WORK_ORDER_STATUS: Record<string, ScreenStatusStyle> = {
  RECEIVED: { label: '已接收', tone: 'flat' },
  DISPATCHED: { label: '已派工', tone: 'flat' },
  IN_PROGRESS: { label: '生产中', tone: 'good' },
  PAUSED: { label: '暂停', tone: 'warn' },
  COMPLETED: { label: '已完工', tone: 'good' },
  CLOSED: { label: '已关闭', tone: 'flat' },
  CANCELLED: { label: '已取消', tone: 'bad' },
};

/**
 * 优先级：后端存 `NORMAL / URGENT`，屏风上要写成人话。
 *
 * <p>不加这一层，详情里就会露一个 `NORMAL`——同一页上"状态：已接收"是中文、
 * "优先级：NORMAL"是英文缩写，读起来像两个系统拼的。</p>
 */
export const WORK_ORDER_PRIORITY: Record<string, ScreenStatusStyle> = {
  NORMAL: { label: '普通', tone: 'flat' },
  URGENT: { label: '紧急', tone: 'warn' },
};

/**
 * 拼一张工单的整单请求体，只把状态换成目标值。
 *
 * <p>MES 没有 `/{id}/dispatch` 这类动作端点，状态是 `PUT /work-order/{id}` 里
 * 随整单一起换的字段；`@Valid` 又要求 `code / name` 非空，所以只发
 * `{status:'DISPATCHED'}` 会被拒，并报"工单编码不能为空"——听起来像数据坏了，
 * 其实是请求没带全。字段一律从列表行取：列表就是 `MesWorkOrderVO`，详情需要的
 * 那几列本来就在。</p>
 *
 * @param row    当前列表行
 * @param status 目标状态（必须落在后端 `STATUS_TRANSITIONS` 允许的边上）
 * @returns 可直接 PUT 的整单请求体
 */
function workOrderBody(row: Record<string, unknown>, status: string): Record<string, unknown> {
  return {
    code: row.code ?? '',
    name: row.name ?? '',
    status,
    erpOrderNo: row.erpOrderNo ?? null,
    itemCode: row.itemCode ?? null,
    itemName: row.itemName ?? null,
    plannedQuantity: row.plannedQuantity ?? null,
    uom: row.uom ?? null,
    routingVersion: row.routingVersion ?? null,
    /* 后端只认 NORMAL / URGENT：旧数据里是空值时留空会退成 NORMAL，但显式给
       一个合法值更稳——@Pattern 对 null 放行，对 "" 不放行。 */
    priority: row.priority === 'URGENT' ? 'URGENT' : 'NORMAL',
    plannedStart: row.plannedStart ?? null,
    plannedEnd: row.plannedEnd ?? null,
    remark: row.remark ?? null,
  };
}

/**
 * 生产工单页（S6 / T6.5）：工部坊的屏风页。
 *
 * <p><b>关键字参数名是 `code`，不是 `keyword`。</b>MES 的工单分页查询
 * （`MesWorkOrderQueryRequest`）只有 `code / name / erpOrderNo / itemCode / status / priority`
 * 六个条件，<b>没有 keyword</b>。给一个搜索框、把关键字发成 `keyword`、后端默默忽略，
 * 是"按了没反应"这类最难查的问题。这里把关键字接到 `code`（工单编码，最常用的检索口），
 * 占位语也照实写成"搜索工单编码"。</p>
 *
 * <p><b>不配 detailPath。</b>列表行已经带回详情需要的全部字段（`MesWorkOrderVO` 只有主表、
 * 没有分录），再请求一次 `/mes/v1/work-order/{id}` 只会让"点开有半秒空白"。</p>
 *
 * <p>五列只留：哪张单、做什么、做多少、什么状态、什么时候开工。物料编码埋在详情里——
 * 列表是"今天哪几张单在跑"，详情才是"这张单的工艺路线是哪一版"。</p>
 */
export const WORK_ORDER_PAGE: ScreenListPageSpec = {
  key: 'work-orders',
  title: '生产工单',
  listPath: '/mes/v1/work-order/page',
  permission: 'sys:mes:workorder:list',
  idKey: 'id',
  keywordParam: 'code',
  searchPlaceholder: '搜索工单编码…',
  statusParam: 'status',
  statuses: [
    { value: '', label: '全部状态' },
    { value: 'RECEIVED', label: '已接收' },
    { value: 'DISPATCHED', label: '已派工' },
    { value: 'IN_PROGRESS', label: '生产中' },
    { value: 'PAUSED', label: '暂停' },
    { value: 'COMPLETED', label: '已完工' },
    { value: 'CLOSED', label: '已关闭' },
    { value: 'CANCELLED', label: '已取消' },
  ],
  statusMap: WORK_ORDER_STATUS,
  /* 6 行/页：大屏 620px 里 KPI + 图表 + 工具栏之后只剩约 230px */
  pageSize: 6,
  columns: [
    { key: 'code', label: '工单编码', width: '24%' },
    { key: 'itemName', label: '物料', width: '30%' },
    { key: 'plannedQuantity', label: '计划量', width: '16%', format: 'count', align: 'right' },
    { key: 'status', label: '状态', width: '14%', format: 'status' },
    { key: 'plannedStart', label: '计划开工', width: '16%', format: 'date' },
  ],
  detailFields: [
    { key: 'code', label: '工单编码' },
    { key: 'name', label: '工单名称' },
    { key: 'status', label: '状态', format: 'status' },
    { key: 'erpOrderNo', label: 'ERP 生产订单' },
    { key: 'itemCode', label: '物料编码' },
    { key: 'itemName', label: '物料名称' },
    { key: 'plannedQuantity', label: '计划数量', format: 'count', align: 'right' },
    { key: 'uom', label: '计量单位' },
    { key: 'priority', label: '优先级', format: 'status', statusMap: WORK_ORDER_PRIORITY },
    { key: 'routingVersion', label: '工艺路线版本' },
    { key: 'plannedStart', label: '计划开工', format: 'datetime' },
    { key: 'plannedEnd', label: '计划完工', format: 'datetime' },
  ],
  titleKey: 'code',
  /* 下单（S10）：工部自己开的工单。没有 ERP 生产订单也能开——试制、返修、
     设备自用件都是"先有活、后补单"，逼着填 erpOrderNo 只会让人乱编一个。 */
  create: {
    title: '新建生产工单',
    path: '/mes/v1/work-order',
    permission: 'sys:mes:workorder:add',
    fields: [
      {
        key: 'code',
        label: '工单编码',
        required: true,
        half: true,
        placeholder: 'WO-202612-0001',
      },
      { key: 'name', label: '工单名称', required: true, half: true },
      { key: 'itemCode', label: '物料编码', half: true },
      { key: 'itemName', label: '物料名称', half: true },
      {
        key: 'plannedQuantity',
        label: '计划数量',
        kind: 'number',
        required: true,
        half: true,
        /* 后端 `@DecimalMin("0.0001")`：0 会被拒，前端先拦一道并说清是"数量"的问题 */
        min: 0.0001,
        minText: '计划数量需大于 0',
        step: '1',
      },
      { key: 'uom', label: '计量单位', half: true, value: '件' },
      {
        key: 'priority',
        label: '优先级',
        kind: 'select',
        half: true,
        value: 'NORMAL',
        options: [
          { value: 'NORMAL', label: '普通' },
          { value: 'URGENT', label: '紧急' },
        ],
      },
      { key: 'routingVersion', label: '工艺路线版本', half: true, placeholder: 'V1' },
      /* 时间是 LocalDateTime，必须用 datetime-local：给 date 控件只会得到
         `2026-12-04`，后端反序列化直接 400，而人看不出是哪里填错了。 */
      { key: 'plannedStart', label: '计划开工', kind: 'datetime', half: true },
      { key: 'plannedEnd', label: '计划完工', kind: 'datetime', half: true },
      /* 备注单行：这张表单有六行字段，2 行的备注框会把最后一行顶出纸面 */
      { key: 'remark', label: '备注', kind: 'textarea', rows: 1 },
    ],
    submitLabel: '下单',
    doneText: '生产工单已下达',
  },
  /* 状态机照抄后端 `STATUS_TRANSITIONS`，不自己发明一套：
     RECEIVED→DISPATCHED→IN_PROGRESS⇄PAUSED→COMPLETED→CLOSED，在制状态可取消。
     每个状态只露"下一步真能走"的按钮——已完工的工单上还留一颗灰"派工"，
     人只会以为屏风坏了。 */
  actions: [
    {
      key: 'split',
      label: '拆工序',
      tone: 'flat',
      permission: 'sys:mes:dispatch:split',
      /* 拆单不带体里的工序清单：`items` 为空时后端按工单物料对应的已发布工艺路线
         自动拆。让屏风上填"每道工序做多少"是把工艺路线抄一遍，抄错一次就多出一批
         不存在的工序——那件事属于工艺科，不属于车间值班。 */
      path: (row) => `/mes/v1/dispatch/work-order/${String(row.id ?? '')}/split`,
      body: () => ({ items: [] }),
      when: (row) =>
        row.status === 'RECEIVED' ||
        row.status === 'DISPATCHED' ||
        row.status === 'IN_PROGRESS' ||
        row.status === 'PAUSED',
      /* 后端对已拆过的单会拒绝（"工单已拆分，请勿重复操作"）。这是**好事**：
         拆单会按工艺路线建工序，重复拆会把同一道工序建两遍、产量记到两条任务上。
         所以这里不做"拆过就隐藏"——前端拿不到"拆过没有"这个字段，猜错的那一侧
         代价更高。 */
      doneText: '已按工艺路线拆成工序',
      mock: (row) => pushMockTasks(row),
    },
    {
      key: 'dispatch',
      label: '派工',
      tone: 'good',
      permission: 'sys:mes:workorder:edit',
      method: 'PUT',
      path: (row) => `/mes/v1/work-order/${String(row.id ?? '')}`,
      body: (row) => workOrderBody(row, 'DISPATCHED'),
      when: (row) => row.status === 'RECEIVED',
      doneText: '已派工到班组',
      nextStatus: 'DISPATCHED',
    },
    {
      key: 'start',
      label: '开工',
      tone: 'good',
      permission: 'sys:mes:workorder:edit',
      method: 'PUT',
      path: (row) => `/mes/v1/work-order/${String(row.id ?? '')}`,
      body: (row) => workOrderBody(row, 'IN_PROGRESS'),
      when: (row) => row.status === 'DISPATCHED',
      doneText: '已开工',
      nextStatus: 'IN_PROGRESS',
    },
    {
      key: 'resume',
      label: '复工',
      tone: 'good',
      permission: 'sys:mes:workorder:edit',
      method: 'PUT',
      path: (row) => `/mes/v1/work-order/${String(row.id ?? '')}`,
      body: (row) => workOrderBody(row, 'IN_PROGRESS'),
      when: (row) => row.status === 'PAUSED',
      doneText: '已复工',
      nextStatus: 'IN_PROGRESS',
    },
    {
      key: 'pause',
      label: '暂停生产',
      tone: 'warn',
      permission: 'sys:mes:workorder:edit',
      method: 'PUT',
      path: (row) => `/mes/v1/work-order/${String(row.id ?? '')}`,
      body: (row) => workOrderBody(row, 'PAUSED'),
      when: (row) => row.status === 'IN_PROGRESS',
      confirm: '暂停后班组会停下手上这批，确定暂停？',
      doneText: '已暂停',
      nextStatus: 'PAUSED',
    },
    {
      key: 'complete',
      label: '完工',
      tone: 'good',
      permission: 'sys:mes:workorder:edit',
      method: 'PUT',
      path: (row) => `/mes/v1/work-order/${String(row.id ?? '')}`,
      body: (row) => workOrderBody(row, 'COMPLETED'),
      when: (row) => row.status === 'IN_PROGRESS' || row.status === 'PAUSED',
      confirm: '报完工后不能再回到生产，确定这批做完了？',
      doneText: '已报完工',
      nextStatus: 'COMPLETED',
    },
    {
      key: 'close',
      label: '关闭',
      tone: 'flat',
      permission: 'sys:mes:workorder:edit',
      method: 'PUT',
      path: (row) => `/mes/v1/work-order/${String(row.id ?? '')}`,
      body: (row) => workOrderBody(row, 'CLOSED'),
      when: (row) => row.status === 'COMPLETED',
      doneText: '工单已关闭',
      nextStatus: 'CLOSED',
    },
    {
      key: 'cancel',
      label: '取消',
      tone: 'bad',
      permission: 'sys:mes:workorder:edit',
      method: 'PUT',
      path: (row) => `/mes/v1/work-order/${String(row.id ?? '')}`,
      body: (row) => workOrderBody(row, 'CANCELLED'),
      when: (row) =>
        row.status === 'RECEIVED' ||
        row.status === 'DISPATCHED' ||
        row.status === 'IN_PROGRESS' ||
        row.status === 'PAUSED',
      confirm: '取消后不可恢复，确定取消这张工单？',
      doneText: '工单已取消',
      nextStatus: 'CANCELLED',
    },
  ],
};

/**
 * 工序任务状态：与后端 `MesWorkOrderTask.status` 一一对应。
 *
 * <p>六个状态与工单的七个不是同一套词：「已派工」在工单上表示"这单下到班组了"，
 * 在任务上表示"这道工序的活派到产线了"；「已完工」在任务上还意味着累计合格数
 * 已经落到完工数上。所以这里不共用 {@link WORK_ORDER_STATUS}——共用会让同一张
 * 屏风的两页对同一个字节给出两种解释。</p>
 */
export const TASK_STATUS: Record<string, ScreenStatusStyle> = {
  PLANNED: { label: '待派工', tone: 'flat' },
  DISPATCHED: { label: '已派工', tone: 'warn' },
  IN_PROGRESS: { label: '生产中', tone: 'good' },
  PAUSED: { label: '暂停', tone: 'warn' },
  COMPLETED: { label: '已完工', tone: 'flat' },
  SCRAPPED: { label: '已报废', tone: 'bad' },
};

/**
 * 工序任务页（S11 / T11.4）：工部的第二张屏风页。
 *
 * <p><b>为什么报工挂在这张页上，而不是工单上。</b>{@code POST /mes/v1/execution/report}
 * 的第一个字段是 `taskId`，不是 `workOrderId`——报工记的是"哪道工序做了多少"。
 * 挂在工单上就得先在下拉里挑一道工序，挑错的那一次不会报错，只会把产量记到
 * 隔壁工序的账上，而月底对账时没人看得出是哪一次挑错的。</p>
 *
 * <p><b>任务从哪来。</b>工单本身不带工序，要 `POST /dispatch/work-order/{id}/split`
 * 按工艺路线拆（工单页上那颗「拆工序」）。所以这里的列表在"刚接单还没拆"时是空的，
 * 空态文案照实写成"这张单还没拆工序"，而不是让人以为屏风挂了。</p>
 *
 * <p><b>动作条件逐条照抄后端。</b>开工会 `assertStatus(DISPATCHED)`、报工与完工要
 * `IN_PROGRESS / PAUSED`、报废三个在制状态都允许——按钮多露一颗，点下去就是一句
 * 「任务当前状态【待派工】不允许开工」，读起来像屏风坏了。</p>
 */
export const WORK_ORDER_TASK_PAGE: ScreenListPageSpec = {
  key: 'work-order-tasks',
  title: '工序任务',
  listPath: '/mes/v1/dispatch/task/page',
  permission: 'sys:mes:dispatch:list',
  idKey: 'id',
  keywordParam: 'taskNo',
  searchPlaceholder: '搜索任务号…',
  statusParam: 'status',
  statuses: [
    { value: '', label: '全部状态' },
    { value: 'PLANNED', label: '待派工' },
    { value: 'DISPATCHED', label: '已派工' },
    { value: 'IN_PROGRESS', label: '生产中' },
    { value: 'PAUSED', label: '暂停' },
    { value: 'COMPLETED', label: '已完工' },
    { value: 'SCRAPPED', label: '已报废' },
  ],
  statusMap: TASK_STATUS,
  pageSize: 6,
  /* 六列只留"哪道工序、计划多少、做了多少、合格多少、什么状态"：
     工作中心与报废数埋在详情里——列表是"这道工序做到哪了"，
     详情才是"哪个工作中心、废了几件"。 */
  columns: [
    { key: 'taskNo', label: '任务号', width: '22%' },
    { key: 'operationName', label: '工序', width: '24%' },
    { key: 'plannedQuantity', label: '计划量', width: '14%', format: 'count', align: 'right' },
    { key: 'reportedQuantity', label: '已报', width: '12%', format: 'count', align: 'right' },
    { key: 'qualifiedQuantity', label: '合格', width: '14%', format: 'count', align: 'right' },
    { key: 'status', label: '状态', width: '14%', format: 'status' },
  ],
  detailFields: [
    { key: 'taskNo', label: '任务号' },
    { key: 'workOrderCode', label: '工单编码' },
    { key: 'operationCode', label: '工序编码' },
    { key: 'operationName', label: '工序名称' },
    { key: 'workCenterCode', label: '工作中心' },
    { key: 'status', label: '状态', format: 'status' },
    { key: 'plannedQuantity', label: '计划数量', format: 'count', align: 'right' },
    { key: 'dispatchedQuantity', label: '已派工数量', format: 'count', align: 'right' },
    { key: 'reportedQuantity', label: '累计报工', format: 'count', align: 'right' },
    { key: 'qualifiedQuantity', label: '累计合格', format: 'count', align: 'right' },
    { key: 'defectQuantity', label: '累计不良', format: 'count', align: 'right' },
    { key: 'completedQuantity', label: '累计完工', format: 'count', align: 'right' },
    { key: 'plannedStart', label: '计划开工', format: 'datetime' },
    { key: 'plannedEnd', label: '计划完工', format: 'datetime' },
  ],
  titleKey: 'taskNo',
  actions: [
    {
      key: 'dispatch',
      label: '派工',
      tone: 'good',
      permission: 'sys:mes:dispatch:add',
      /* 派工是一次批量接口（`taskIds`），但屏风上人是从某一道工序点进来的，
         所以永远只派这一条：一次派三道工序等于替人决定了三件事，而他只按了一下。 */
      form: {
        title: '派工到产线',
        path: '/mes/v1/dispatch/dispatch',
        permission: 'sys:mes:dispatch:add',
        fields: [
          {
            key: 'lineId',
            label: '产线',
            kind: 'select',
            required: true,
            half: true,
            optionsPath: '/mes/v1/master-data/line/options',
            hint: '只列启用的产线',
          },
          {
            key: 'teamId',
            label: '班组',
            kind: 'select',
            half: true,
            optionsPath: '/mes/v1/master-data/team/options',
            hint: '不填则按产线默认班组',
          },
          { key: 'remark', label: '备注', kind: 'textarea', rows: 1 },
        ],
        body: (row, values) => ({
          taskIds: [Number(row.id ?? 0)],
          lineId: values.lineId ?? null,
          // 班组可以空着：后端 `teamId` 不是 @NotNull，空串却过不了 Long 解析
          teamId: values.teamId ?? null,
          remark: values.remark ?? null,
        }),
        submitLabel: '派下去',
        doneText: '已派工到产线',
      },
      when: (row) => row.status === 'PLANNED',
      doneText: '已派工到产线',
      nextStatus: 'DISPATCHED',
      mock: (row) => pushMockDispatch(Number(row.id ?? 0)),
    },
    {
      key: 'start',
      label: '开工',
      tone: 'good',
      permission: 'sys:mes:execution:action',
      path: (row) => `/mes/v1/execution/task/${String(row.id ?? '')}/start`,
      when: (row) => row.status === 'DISPATCHED',
      doneText: '已开工',
      nextStatus: 'IN_PROGRESS',
    },
    {
      key: 'pause',
      label: '暂停生产',
      tone: 'warn',
      permission: 'sys:mes:execution:action',
      path: (row) => `/mes/v1/execution/task/${String(row.id ?? '')}/pause`,
      when: (row) => row.status === 'IN_PROGRESS',
      confirm: '暂停后产线会停下这道工序，确定暂停？',
      doneText: '已暂停',
      nextStatus: 'PAUSED',
    },
    {
      key: 'resume',
      label: '复工',
      tone: 'good',
      permission: 'sys:mes:execution:action',
      path: (row) => `/mes/v1/execution/task/${String(row.id ?? '')}/resume`,
      when: (row) => row.status === 'PAUSED',
      doneText: '已复工',
      nextStatus: 'IN_PROGRESS',
    },
    {
      key: 'report',
      label: '报工',
      tone: 'flat',
      permission: 'sys:mes:execution:report',
      /* 报工的单子只填三个数：合格、不良、备注。报工数量由表单相加——
         让人自己再填一遍"合计"，等于给他一次把三个数写岔的机会。 */
      form: {
        title: '报工',
        path: '/mes/v1/execution/report',
        permission: 'sys:mes:execution:report',
        fields: [
          {
            key: 'qualifiedQuantity',
            label: '合格数量',
            kind: 'number',
            required: true,
            half: true,
            min: 0,
            step: '1',
            hint: '累计报工不得超过已派工数量',
          },
          {
            key: 'defectQuantity',
            label: '不良数量',
            kind: 'number',
            half: true,
            min: 0,
            step: '1',
            value: '0',
          },
          { key: 'remark', label: '备注', kind: 'textarea', rows: 1 },
        ],
        /* 不良明细：不良数量不是"一个数"，车间要问的是"坏在哪"。
           不填明细后端也收（`defects` 可空），但那就等于把不良原因丢了；
           所以这里默认展开一行，并在合计不等于不良数量时当场拦住。 */
        lines: {
          label: '不良明细',
          min: 0,
          max: 8,
          fields: [
            {
              key: 'defectCode',
              label: '缺陷编码',
              kind: 'select',
              required: true,
              width: '60%',
              optionsPath: '/mes/master-data/defect-code/options',
              optionsValueKey: 'code',
              optionsLabelKey: 'name',
            },
            {
              key: 'quantity',
              label: '数量',
              kind: 'number',
              required: true,
              width: '40%',
              align: 'right',
              min: 0.0001,
              minText: '不良数量需大于 0',
            },
          ],
        },
        /* 后端三条规矩，这里全在发请求前对一遍：
           ① 合格 + 不良 = 报工数量，且报工数量 > 0；
           ② 有不良就必须写明细（否则不良原因永久丢失）；
           ③ 明细合计 = 不良数量（后端 `validateDefects` 同样校验）。 */
        validate: (values) => {
          const qualified = Number(values.qualifiedQuantity ?? 0);
          const defect = Number(values.defectQuantity ?? 0);
          if (qualified + defect <= 0) return '报工数量需大于 0';
          const lines = Array.isArray(values.lines)
            ? (values.lines as Record<string, unknown>[])
            : [];
          if (defect <= 0) return null;
          if (lines.length === 0) return '有不良数量时须填不良明细';
          const total = lines.reduce((sum, line) => sum + Number(line.quantity ?? 0), 0);
          if (Math.abs(total - defect) > 1e-9) return '不良明细合计须等于不良数量';
          return null;
        },
        body: (row, values) => {
          const qualified = Number(values.qualifiedQuantity ?? 0);
          const defect = Number(values.defectQuantity ?? 0);
          const lines = Array.isArray(values.lines)
            ? (values.lines as Record<string, unknown>[])
            : [];
          return {
            taskId: Number(row.id ?? 0),
            reportQuantity: qualified + defect,
            qualifiedQuantity: qualified,
            defectQuantity: defect,
            remark: values.remark ?? null,
            /* 名称不用前端传：后端按缺陷编码从主数据补一次快照，
               前端少一个"把选项文字当数据发出去"的机会。 */
            defects: lines.map((line) => ({
              defectCode: String(line.defectCode ?? ''),
              quantity: Number(line.quantity ?? 0),
            })),
          };
        },
        submitLabel: '记下这批',
        doneText: '报工已记账',
      },
      when: (row) => row.status === 'IN_PROGRESS' || row.status === 'PAUSED',
      doneText: '报工已记账',
      /* 演示：把这次报的量累加进任务，并往报工记录里插一条。
         只有真发了这条本地效果，屏风上"报工 → 累计合格变大 → 三页数据对得上"
         才是一条能看见的链；否则点完只剩一句"已记账"。 */
      mock: (row, body) =>
        pushMockReport(
          Number(row.id ?? 0),
          Number(body?.qualifiedQuantity ?? 0),
          Number(body?.defectQuantity ?? 0),
          String(body?.remark ?? ''),
          Array.isArray(body?.defects) ? (body.defects as Record<string, unknown>[]) : [],
        ),
    },
    {
      key: 'complete',
      label: '完工',
      tone: 'good',
      permission: 'sys:mes:execution:action',
      path: (row) => `/mes/v1/execution/task/${String(row.id ?? '')}/complete`,
      /* 后端要求"任务尚未报工不能完工"：露一颗注定被拒的按钮，等于让人先填一遍
         报工再回来——不如等有产量了再出现。 */
      when: (row) =>
        (row.status === 'IN_PROGRESS' || row.status === 'PAUSED') &&
        Number(row.reportedQuantity ?? 0) > 0,
      confirm: '完工后不能回到生产，确定这道工序做完了？',
      doneText: '工序已完工',
      nextStatus: 'COMPLETED',
      mock: (row) => pushMockComplete(Number(row.id ?? 0)),
    },
    {
      key: 'scrap',
      label: '报废',
      tone: 'bad',
      permission: 'sys:mes:execution:action',
      /* 报废要两个数（数量 + 原因），后端两个都校验，所以必须填单：
         不填原因就提交，后端回的是"报废必须填写原因"，而那时表单已经关了。 */
      form: {
        title: '报废',
        path: (row) => `/mes/v1/execution/task/${String(row.id ?? '')}/scrap`,
        permission: 'sys:mes:execution:action',
        fields: [
          {
            key: 'quantity',
            label: '报废数量',
            kind: 'number',
            required: true,
            min: 0.0001,
            minText: '报废数量需大于 0',
            step: '1',
            half: true,
          },
          {
            key: 'remark',
            label: '报废原因',
            required: true,
            half: true,
            placeholder: '砂眼 / 尺寸超差…',
          },
        ],
        submitLabel: '报报废',
        doneText: '报废已记账',
      },
      when: (row) =>
        row.status === 'DISPATCHED' || row.status === 'IN_PROGRESS' || row.status === 'PAUSED',
      confirm: '报废会从可执行数量里扣掉，确定？',
      doneText: '报废已记账',
    },
  ],
};

/**
 * 报工记录页（S11 / T11.5）：工部的第三张屏风页。
 *
 * <p>为什么要有一张只读的报工台账：任务详情上的"累计报工"是<b>一个数</b>，
 * 车间真正要问的是"这些数是什么时候、由谁记的"——同一天记了三次还是记错了一次，
 * 只有流水能回答。所以这一页不给动作，只给按时间倒序的记账明细。</p>
 *
 * <p>搜索口接 `workOrderCode`（`MesReportQueryRequest` 的 like 条件）：值班的人
 * 手里拿的是工单号，不是报工单号。</p>
 */
export const PRODUCTION_REPORT_PAGE: ScreenListPageSpec = {
  key: 'production-reports',
  title: '报工记录',
  listPath: '/mes/v1/execution/report/page',
  permission: 'sys:mes:execution:list',
  idKey: 'id',
  keywordParam: 'workOrderCode',
  searchPlaceholder: '搜索工单编码…',
  /* 报工没有可筛的状态（后端提交即 SUBMITTED，没有审批链），所以这一页
     不给状态筛选：一个只有一项的下拉，比没有下拉更像坏了。 */
  statusMap: { SUBMITTED: { label: '已提交', tone: 'good' } },
  pageSize: 6,
  columns: [
    { key: 'reportNo', label: '报工单号', width: '22%' },
    { key: 'workOrderCode', label: '工单', width: '22%' },
    { key: 'operationCode', label: '工序', width: '14%' },
    { key: 'qualifiedQuantity', label: '合格', width: '14%', format: 'count', align: 'right' },
    { key: 'defectQuantity', label: '不良', width: '12%', format: 'count', align: 'right' },
    { key: 'reportedAt', label: '报工时间', width: '16%', format: 'datetime' },
  ],
  detailFields: [
    { key: 'reportNo', label: '报工单号' },
    { key: 'workOrderCode', label: '工单编码' },
    { key: 'taskNo', label: '任务号' },
    { key: 'operationCode', label: '工序编码' },
    { key: 'stationCode', label: '工位' },
    { key: 'reportQuantity', label: '报工数量', format: 'count', align: 'right' },
    { key: 'qualifiedQuantity', label: '合格数量', format: 'count', align: 'right' },
    { key: 'defectQuantity', label: '不良数量', format: 'count', align: 'right' },
    { key: 'status', label: '状态', format: 'status' },
    { key: 'reportedAt', label: '报工时间', format: 'datetime' },
  ],
  /* 不良明细：这张单坏在哪、各多少。没有不良时给一句"没有"，
     而不是把整段藏起来——"没有不良"本身是车间想看的结论。 */
  detailSections: [
    {
      source: 'defects',
      label: '不良明细',
      emptyText: '这批没有不良',
      columns: [
        { key: 'defectCode', label: '缺陷编码', width: '30%' },
        { key: 'defectName', label: '缺陷名称', width: '46%' },
        { key: 'quantity', label: '数量', width: '24%', format: 'count', align: 'right' },
      ],
    },
  ],
  titleKey: 'reportNo',
};

/**
 * 考勤日状态：与后端 `AttendanceStatus.DAILY_*` 一一对应，前端只做展示。
 *
 * <p>「迟到+早退」单列一档，不拆成两个标签：同一个人同一天既迟到又早退，日汇总里
 * 就是一行 `LATE_AND_EARLY`；硬拆成两个状态，一行里要挤两个灯，列宽立刻不够。</p>
 */
export const ATTENDANCE_DAILY_STATUS: Record<string, ScreenStatusStyle> = {
  NORMAL: { label: '正常', tone: 'good' },
  LATE: { label: '迟到', tone: 'warn' },
  EARLY: { label: '早退', tone: 'warn' },
  LATE_AND_EARLY: { label: '迟到+早退', tone: 'warn' },
  ABSENT: { label: '缺卡', tone: 'bad' },
};

/**
 * 考勤日报页（S6 / T6.8）：吏部坊的屏风页。
 *
 * <p><b>这一页没有搜索框，是有意为之。</b>{@code AttendanceDailyQuery} 只有
 * `userId / status / dateFrom / dateTo` 四个条件，**没有 keyword**。给它配一个搜索框、
 * 把关键字发成后端不认识的参数名，后端会默默忽略——"按了没反应"是这类问题里最难查的
 * 一种。真要按人查，走状态筛选 + 2D 考勤页的日期区间，比在城门口造假接口强。</p>
 *
 * <p><b>不配 detailPath。</b>`/oa/v1/attendance/daily/page` 返回的 `DailyView` 已经是
 * 整行明细（含打卡时刻与备注），列表行就是详情；再请求一次只会多一次 404 ——
 * 这个模块根本没有 `/daily/{id}` 详情接口。</p>
 *
 * <p>列表只留六列：哪天、谁、哪个班次、迟到多少分钟、早退多少分钟、什么状态。
 * 打卡时刻（`firstIn / lastOut`）放进详情——列表是"今天谁不正常"，
 * 详情才是"他到底几点打的卡"。</p>
 */
export const ATTENDANCE_DAILY_PAGE: ScreenListPageSpec = {
  key: 'attendance-daily',
  title: '考勤日报',
  listPath: '/oa/v1/attendance/daily/page',
  permission: 'sys:oa:attendance:daily:list',
  idKey: 'id',
  statusParam: 'status',
  statuses: [
    { value: '', label: '全部状态' },
    { value: 'NORMAL', label: '正常' },
    { value: 'LATE', label: '迟到' },
    { value: 'EARLY', label: '早退' },
    { value: 'LATE_AND_EARLY', label: '迟到+早退' },
    { value: 'ABSENT', label: '缺卡' },
  ],
  statusMap: ATTENDANCE_DAILY_STATUS,
  /* 6 行/页：大屏 620px 里 KPI + 图表 + 工具栏之后只剩约 230px */
  pageSize: 6,
  /* 列宽：班次只给 12%（DAY / NIGHT 是定长编码），把省下的宽度还给姓名与状态，
     否则表格中段会空出一大片，看着像少了一列。 */
  columns: [
    { key: 'workDate', label: '日期', width: '21%', format: 'date' },
    { key: 'userName', label: '姓名', width: '24%' },
    { key: 'shiftCode', label: '班次', width: '12%' },
    { key: 'lateMinutes', label: '迟到(分)', width: '13%', format: 'count', align: 'right' },
    { key: 'earlyMinutes', label: '早退(分)', width: '13%', format: 'count', align: 'right' },
    { key: 'status', label: '状态', width: '17%', format: 'status' },
  ],
  detailFields: [
    { key: 'workDate', label: '考勤日期', format: 'date' },
    { key: 'userName', label: '姓名' },
    { key: 'shiftCode', label: '班次' },
    { key: 'firstIn', label: '上班打卡', format: 'datetime' },
    { key: 'lastOut', label: '下班打卡', format: 'datetime' },
    { key: 'lateMinutes', label: '迟到分钟', format: 'count', align: 'right' },
    { key: 'earlyMinutes', label: '早退分钟', format: 'count', align: 'right' },
    { key: 'absent', label: '缺卡', format: 'count', align: 'right' },
    { key: 'status', label: '状态', format: 'status' },
    { key: 'remark', label: '备注' },
  ],
  titleKey: 'userName',
};

/**
 * 客户状态：与后端 `CustomerStatus` 一一对应，前端只做展示。
 *
 * <p>「已合并」给灰灯：它是只读的历史痕迹（这条记录已经并到另一家名下），
 * 不是故障，也不值得值班的人每次路过都点进去查。</p>
 */
export const CUSTOMER_STATUS_STYLE: Record<string, ScreenStatusStyle> = {
  ACTIVE: { label: '有效', tone: 'good' },
  INACTIVE: { label: '停用', tone: 'flat' },
  MERGED: { label: '已合并', tone: 'flat' },
};

/**
 * 客户等级字典：A 重点 / B 普通 / C 潜力 / D 观察。
 *
 * <p>兼容存量 `KEY / NORMAL / POTENTIAL`（后端 `CustomerLevel#from` 会映射成 A/C/D，
 * 但库里仍有按旧码存的行）。不写这三个键的后果是列里原样显示英文 `KEY` ——
 * 不报错、也不好看，而且看牌的人不知道 KEY 比 A 高还是低。</p>
 */
export const CUSTOMER_LEVEL_STYLE: Record<string, ScreenStatusStyle> = {
  A: { label: 'A 重点', tone: 'good' },
  B: { label: 'B 普通', tone: 'flat' },
  C: { label: 'C 潜力', tone: 'flat' },
  D: { label: 'D 观察', tone: 'warn' },
  KEY: { label: 'A 重点', tone: 'good' },
  NORMAL: { label: 'C 潜力', tone: 'flat' },
  POTENTIAL: { label: 'D 观察', tone: 'warn' },
};

/**
 * 客户台账页（S6 / T6.11）：礼部坊的屏风页。
 *
 * <p><b>这一屏讲什么。</b>礼部掌宾客：城里这一面屏风回答"我们手上有哪些客户、
 * 哪些重点客户最近没人跟"。销售看板（KPI 与柱图）在屏风上半部，
 * 下半部就是这张台账——两处数字出自同一套数据，不会出现"牌上说 12 个风险商机、
 * 表里找不到对应客户"的情况。</p>
 *
 * <p><b>关键字参数是 `keyword`，这次是真的。</b>`CustomerPageParams` 里有
 * `keyword`（编码 / 名称 / 简称模糊匹配）与 `status / level / source / industry`
 * 四个筛选位。给搜索框之前先确认后端认这个参数名，是 S5 起立的规矩。</p>
 *
 * <p><b>不配 detailPath。</b>`/crm/v1/customer/page` 返回的 `CustomerView` 已经是整行明细
 * （含税号、地址、公海状态、跟进时间），列表行就是详情；再请求一次
 * `/crm/v1/customer/{id}` 只会多一次往返，还可能因数据权限差异拿到不同的行。</p>
 *
 * <p>等级列用列级 {@link ScreenColumn#statusMap} 覆盖页面级字典：页面级是"
 * 客户状态（有效/停用）"，等级是另一套码值（A/B/C/D）。两套混用会把"有效"
 * 显示成英文 ACTIVE，而且不报错。</p>
 */
export const CUSTOMER_PAGE: ScreenListPageSpec = {
  key: 'customers',
  title: '客户台账',
  listPath: '/crm/v1/customer/page',
  permission: 'sys:crm:customer:list',
  idKey: 'id',
  keywordParam: 'keyword',
  searchPlaceholder: '搜索客户编码 / 名称…',
  statusParam: 'status',
  statuses: [
    { value: '', label: '全部状态' },
    { value: 'ACTIVE', label: '有效' },
    { value: 'INACTIVE', label: '停用' },
    { value: 'MERGED', label: '已合并' },
  ],
  statusMap: CUSTOMER_STATUS_STYLE,
  /* 6 行/页：大屏 620px 里 KPI + 图表 + 工具栏之后只剩约 230px */
  pageSize: 6,
  columns: [
    { key: 'name', label: '客户', width: '30%' },
    {
      key: 'level',
      label: '等级',
      width: '14%',
      format: 'status',
      statusMap: CUSTOMER_LEVEL_STYLE,
    },
    { key: 'industry', label: '行业', width: '18%' },
    { key: 'lastFollowUpAt', label: '最近跟进', width: '20%', format: 'datetime' },
    { key: 'status', label: '状态', width: '18%', format: 'status' },
  ],
  detailFields: [
    { key: 'customerCode', label: '客户编码' },
    { key: 'name', label: '客户名称' },
    { key: 'shortName', label: '客户简称' },
    { key: 'status', label: '状态', format: 'status' },
    { key: 'level', label: '等级', format: 'status', statusMap: CUSTOMER_LEVEL_STYLE },
    { key: 'industry', label: '行业' },
    { key: 'source', label: '来源' },
    { key: 'scale', label: '规模' },
    { key: 'website', label: '官网' },
    { key: 'address', label: '地址' },
    { key: 'ownerId', label: '负责人 ID' },
    { key: 'lastFollowUpAt', label: '最近跟进', format: 'datetime' },
    { key: 'createTime', label: '创建时间', format: 'datetime' },
  ],
  titleKey: 'name',
};

/**
 * 设备在线字典：`iot_device.online` 是 0/1 两个数字，不是字符串枚举。
 *
 * <p>数字码必须是**字符串键**（`'1'`/`'0'`）：渲染层查表前做 `String(value)`，
 * 写成数字键 `{ 1: … }` 在 JS 里其实也是 `'1'`，但混着写最容易出现"一个有灯一个没灯"。
 * 离线给黄灯而不是红灯：设备没上线可能只是还没装、在仓库里躺着，
 * 红牌留给"在线率掉了"这种整体结论，逐台设备一进来就满屏红，等于没有告警。</p>
 */
export const DEVICE_ONLINE_STYLE: Record<string, ScreenStatusStyle> = {
  '1': { label: '在线', tone: 'good' },
  '0': { label: '离线', tone: 'warn' },
};

/** 设备状态：与 `iot_device.status` 一一对应（active 启用 / disabled 禁用） */
export const DEVICE_STATUS_STYLE: Record<string, ScreenStatusStyle> = {
  active: { label: '启用', tone: 'good' },
  disabled: { label: '禁用', tone: 'flat' },
};

/**
 * 设备台账页（S6 / T6.13）：兵部坊的屏风页。
 *
 * <p><b>这一屏讲什么。</b>兵部掌哨探：城里这面屏风回答"探子都在不在岗"——
 * 哪台设备、挂在哪个产品下、在不在线、最后一次回报是什么时候。屏风上半部是
 * 设备总数 / 在线率 / 近 24h 上报 / 待回指令，下半部就是这张台账，
 * 两边出自同一批表。</p>
 *
 * <p><b>关键字参数是 `keyword`，这次是真的。</b>`IotDeviceController#page` 接
 * {@code productId / keyword / current / size}，`keyword` 按设备名与昵称模糊匹配。
 * <b>但没有状态筛选位</b>——设备分页接口不收 `status`，配一个下拉只会发出后端
 * 默默忽略的参数，"点了没反应"是这类问题里最难查的一种。要看禁用设备，
 * 走 2D 设备管理页。</p>
 *
 * <p><b>不配 detailPath。</b>`/iot/v1/devices/page` 返回的 `DeviceVO` 已经含产品名、
 * 最近在线/上报时间与状态，列表行就是详情；详情接口 `/{id}` 返回同一份 VO，
 * 再请求一次只是多一次往返。</p>
 *
 * <p>「在线」列走列级字典：页面级字典是设备状态（active/disabled），
 * 在线是 0/1 的另一套码值，混用会把"在线"显示成英文 1。</p>
 */
export const DEVICE_PAGE: ScreenListPageSpec = {
  key: 'devices',
  title: '设备台账',
  listPath: '/iot/v1/devices/page',
  permission: 'sys:iot:device',
  idKey: 'id',
  keywordParam: 'keyword',
  searchPlaceholder: '搜索设备名 / 昵称…',
  statusMap: DEVICE_STATUS_STYLE,
  /* 6 行/页：大屏 620px 里 KPI + 图表 + 工具栏之后只剩约 230px */
  pageSize: 6,
  columns: [
    { key: 'deviceName', label: '设备', width: '26%' },
    { key: 'productName', label: '产品', width: '24%' },
    {
      key: 'online',
      label: '在线',
      width: '14%',
      format: 'status',
      statusMap: DEVICE_ONLINE_STYLE,
    },
    { key: 'lastReportTime', label: '最近上报', width: '20%', format: 'datetime' },
    { key: 'status', label: '状态', width: '16%', format: 'status' },
  ],
  detailFields: [
    { key: 'deviceName', label: '设备名称' },
    { key: 'nickname', label: '昵称' },
    { key: 'productName', label: '所属产品' },
    { key: 'productCode', label: '产品编码' },
    { key: 'online', label: '在线', format: 'status', statusMap: DEVICE_ONLINE_STYLE },
    { key: 'status', label: '状态', format: 'status' },
    { key: 'lastOnlineTime', label: '最近在线', format: 'datetime' },
    { key: 'lastReportTime', label: '最近上报', format: 'datetime' },
    { key: 'createTime', label: '创建时间', format: 'datetime' },
  ],
  titleKey: 'deviceName',
};

/**
 * 课程状态字典：与 `CourseStatus` 一一对应，发布状态机 DRAFT → PUBLISHED → ARCHIVED。
 *
 * <p>草稿与归档都给灰灯：前者还没打算开课，后者已经下架，都不是问题。
 * 只有"已发布"值得一提——它意味着现在真的有人在学。</p>
 */
export const COURSE_STATUS_STYLE: Record<string, ScreenStatusStyle> = {
  DRAFT: { label: '草稿', tone: 'flat' },
  PUBLISHED: { label: '已发布', tone: 'good' },
  ARCHIVED: { label: '已归档', tone: 'flat' },
};

/**
 * 课程目录页（S6 / T6.16）：杏坛坊的屏风页。
 *
 * <p><b>这一屏讲什么。</b>杏坛掌教化：上面是"该读书的人有没有在读书"
 * （在册学员 / 学习覆盖 / 学习完成 / 考试通过），下面这张表回答"到底开了哪些课、
 * 谁在教、是草稿还是已上架"。覆盖率低的时候，人第一件事就是问"课不够还是没人学"，
 * 这张表给的正是前半句。</p>
 *
 * <p><b>关键字与状态都是真的。</b>`CourseController#page` 接
 * {@code keyword / category / status / current / size}，`keyword` 按课程名与编码模糊匹配。
 * 这里只放 `status` 一个下拉：分类是自由文本，做成下拉会漏掉新分类。</p>
 *
 * <p><b>不配 detailPath。</b>详情接口返回的是 {@code CourseDetailView}——课程头
 * 包在 {@code course} 里、章节与课件是两层嵌套数组，而屏风详情只认平铺键值对。
 * 硬配上去会得到一张全空的详情页，比不给入口更糟。课程结构在 2D 教务台上看。</p>
 */
export const COURSE_PAGE: ScreenListPageSpec = {
  key: 'courses',
  title: '课程目录',
  listPath: '/lms/v1/course/page',
  permission: 'sys:lms:course:list',
  idKey: 'id',
  keywordParam: 'keyword',
  searchPlaceholder: '搜索课程名 / 编码…',
  statusParam: 'status',
  statuses: [
    { value: '', label: '全部状态' },
    { value: 'DRAFT', label: '草稿' },
    { value: 'PUBLISHED', label: '已发布' },
    { value: 'ARCHIVED', label: '已归档' },
  ],
  statusMap: COURSE_STATUS_STYLE,
  /* 5 行/页：本页的折线是**双序列**，比单序列多一行图例（"学习人数 / 完成人数"），
     6 行会把最后一行压到分页栏底下（DOM 有 6 行、眼睛只看到 5 行）。
     宁可少一行也不要"页签说 6 行、实际看 5 行"。 */
  pageSize: 5,
  columns: [
    { key: 'title', label: '课程', width: '26%' },
    { key: 'category', label: '分类', width: '18%' },
    { key: 'lecturer', label: '讲师', width: '18%' },
    { key: 'createTime', label: '创建时间', width: '22%', format: 'datetime' },
    { key: 'status', label: '状态', width: '16%', format: 'status' },
  ],
  /* 详情只用列表行已有的字段（课程编码与简介列表里放不下，详情里补齐） */
  detailFields: [
    { key: 'courseCode', label: '课程编码' },
    { key: 'title', label: '课程名称' },
    { key: 'category', label: '分类' },
    { key: 'lecturer', label: '讲师' },
    { key: 'status', label: '状态', format: 'status' },
    { key: 'description', label: '简介' },
    { key: 'createTime', label: '创建时间', format: 'datetime' },
  ],
  titleKey: 'title',
};

/** 物料状态：与 `pdm_product.status` 一一对应（ENABLED 在册 / DISABLED 停用） */
export const PART_STATUS_STYLE: Record<string, ScreenStatusStyle> = {
  ENABLED: { label: '在册', tone: 'good' },
  DISABLED: { label: '停用', tone: 'flat' },
};

/** 物料类型：与 `PdmPartTypes` 一一对应，列级字典——类型不是状态，不该蹭页面级字典 */
export const PART_TYPE_STYLE: Record<string, ScreenStatusStyle> = {
  PRODUCT: { label: '成品', tone: 'good' },
  ASSEMBLY: { label: '部件', tone: 'flat' },
  PART: { label: '零件', tone: 'flat' },
  RAW_MATERIAL: { label: '原材料', tone: 'warn' },
};

/**
 * 物料台账页（S6 / T6.19）：将作坊的屏风页。
 *
 * <p><b>这一屏讲什么。</b>将作掌营造法式：造什么器物、用多少料。物料是四本账里
 * 的底账——BOM、变更、图纸都挂在物料上，所以坊里只摆这一页。</p>
 *
 * <p><b>关键字接 `name` 不接 `code`。</b>后端的查询条件是 code / name 分开的两个参数、
 * 没有合并的 keyword；屏风的搜索框只发一个参数，接 `name`（找料的人先想起名字，
 * 不是编码）。编码列仍然摆在第一列，看得见就行。</p>
 *
 * <p><b>不配 `detailPath`：列表行已经带回详情需要的全部字段（规格、材质、计量单位、
 * ERP 编码），再请求一次只会让点开有半秒空白。</b>被合并的物料（mergedTo 非空）在
 * 详情里能看到去向。</p>
 */
export const PART_PAGE: ScreenListPageSpec = {
  key: 'parts',
  title: '物料台账',
  listPath: '/pdm/v1/part/page',
  permission: 'sys:pdm:part:list',
  idKey: 'id',
  keywordParam: 'name',
  searchPlaceholder: '搜索物料名称…',
  statusParam: 'status',
  statuses: [
    { value: '', label: '全部状态' },
    { value: 'ENABLED', label: '在册' },
    { value: 'DISABLED', label: '停用' },
  ],
  statusMap: PART_STATUS_STYLE,
  /* 6 行/页：大屏 620px 里 KPI + 图表 + 工具栏之后只剩约 230px */
  pageSize: 6,
  columns: [
    { key: 'code', label: '编码', width: '18%' },
    { key: 'name', label: '名称', width: '26%' },
    { key: 'partType', label: '类型', width: '14%', format: 'status', statusMap: PART_TYPE_STYLE },
    { key: 'spec', label: '规格', width: '24%' },
    { key: 'status', label: '状态', width: '18%', format: 'status' },
  ],
  detailFields: [
    { key: 'code', label: '编码' },
    { key: 'name', label: '名称' },
    { key: 'partType', label: '类型', format: 'status' },
    { key: 'material', label: '材质' },
    { key: 'spec', label: '规格' },
    { key: 'uom', label: '计量单位' },
    { key: 'categoryCode', label: '分类' },
    { key: 'erpItemCode', label: 'ERP 物料编码' },
    { key: 'status', label: '状态', format: 'status' },
    { key: 'updateTime', label: '更新时间', format: 'datetime' },
  ],
  titleKey: 'name',
};

/** 项目状态：与 `ProjectGuard` 一一对应（ACTIVE 在建 / ARCHIVED 已归档） */
export const PROJECT_STATUS_STYLE: Record<string, ScreenStatusStyle> = {
  ACTIVE: { label: '在建', tone: 'good' },
  ARCHIVED: { label: '已归档', tone: 'flat' },
};

/** 项目类型：与 `BoardType` 一一对应，列级字典——类型不是状态，不该蹭页面级字典 */
export const PROJECT_TYPE_STYLE: Record<string, ScreenStatusStyle> = {
  SCRUM: { label: 'Scrum', tone: 'flat' },
  KANBAN: { label: '看板', tone: 'flat' },
};

/**
 * 营造坊（S6/T6.22）项目台账页。
 *
 * <p><b>这一屏讲什么。</b>营造司掌工程调度：城里有多少项工程在同时开工。
 * 项目是三本账（项目 / 迭代 / 工作项）里的底账——迭代和工作项都挂在项目上，
 * 所以坊里只摆这一页。</p>
 *
 * <p><b>工作项不单摆一页。</b>后端的 `/pm/v1/work-item/page` 强制按项目过滤
 * （projectId @NotNull），租户级的工作项清单在 2D 后台也不存在；
 * 硬凑一页只会把"按项目逐个点"伪装成"租户总账"。</p>
 *
 * <p><b>关键字接 `keyword`。</b>项目查询是少数后端就有合并关键字的
 * （编码与名称一起模糊匹配），屏风搜索框直接接它，不用挑一个字段。
 * 负责人列（leadUserId）是用户 ID，屏风拿不到用户名，摆出来只会是一串数字——不摆。</p>
 *
 * <p><b>不配 `detailPath`：列表行已经带回详情需要的全部字段（描述、可见性、
 * 类型、状态），再请求一次只会让点开有半秒空白。</b></p>
 */
export const PROJECT_PAGE: ScreenListPageSpec = {
  key: 'projects',
  title: '项目台账',
  listPath: '/pm/v1/project/page',
  permission: 'sys:pm:project:list',
  idKey: 'id',
  keywordParam: 'keyword',
  searchPlaceholder: '搜索项目编码 / 名称…',
  statusParam: 'status',
  statuses: [
    { value: '', label: '全部状态' },
    { value: 'ACTIVE', label: '在建' },
    { value: 'ARCHIVED', label: '已归档' },
  ],
  statusMap: PROJECT_STATUS_STYLE,
  /* 6 行/页：大屏 620px 里 KPI + 图表 + 工具栏之后只剩约 230px */
  pageSize: 6,
  columns: [
    { key: 'key', label: '编码', width: '14%' },
    { key: 'name', label: '名称', width: '30%' },
    {
      key: 'projectType',
      label: '类型',
      width: '14%',
      format: 'status',
      statusMap: PROJECT_TYPE_STYLE,
    },
    {
      key: 'visibility',
      label: '可见性',
      width: '14%',
      format: 'status',
      statusMap: {
        PRIVATE: { label: '私有', tone: 'flat' },
        TEAM: { label: '团队', tone: 'flat' },
        PUBLIC: { label: '公开', tone: 'flat' },
      },
    },
    { key: 'status', label: '状态', width: '14%', format: 'status' },
    { key: 'createTime', label: '创建时间', width: '14%', format: 'datetime' },
  ],
  detailFields: [
    { key: 'key', label: '编码' },
    { key: 'name', label: '名称' },
    { key: 'projectType', label: '类型', format: 'status' },
    { key: 'visibility', label: '可见性', format: 'status' },
    { key: 'description', label: '描述' },
    { key: 'status', label: '状态', format: 'status' },
    { key: 'createTime', label: '创建时间', format: 'datetime' },
  ],
  titleKey: 'name',
};

/** 合同状态：与 {@code ContractStatus} 一一对应，前端只做展示 */
export const CONTRACT_STATUS_STYLE: Record<string, ScreenStatusStyle> = {
  DRAFT: { label: '草稿', tone: 'flat' },
  APPROVING: { label: '审批中', tone: 'warn' },
  APPROVED: { label: '已批待签', tone: 'flat' },
  REJECTED: { label: '已驳回', tone: 'bad' },
  WITHDRAWN: { label: '已撤回', tone: 'flat' },
  SIGNING: { label: '签署中', tone: 'warn' },
  SIGNED: { label: '已签待生效', tone: 'flat' },
  EFFECTIVE: { label: '生效中', tone: 'good' },
  ARCHIVED: { label: '已归档', tone: 'flat' },
  TERMINATED: { label: '已终止', tone: 'bad' },
  VOID: { label: '已作废', tone: 'bad' },
};

/** 合同类别：与迁移注释 PURCHASE/SALES/SERVICE/LEASE/OTHER 一一对应 */
export const CONTRACT_CATEGORY_STYLE: Record<string, ScreenStatusStyle> = {
  PURCHASE: { label: '采购', tone: 'flat' },
  SALES: { label: '销售', tone: 'good' },
  SERVICE: { label: '服务', tone: 'flat' },
  LEASE: { label: '租赁', tone: 'flat' },
  OTHER: { label: '其他', tone: 'flat' },
};

/**
 * 相对方角色：与 `ct_contract_party.party_type` 的注释一致（A 甲方 / B 乙方 / OTHER）。
 *
 * <p>这是第三个码空间：既不是合同状态，也不是合同类别。三种码值混用一本字典，
 * 「乙方」会被画成「生效中」那种颜色。</p>
 */
export const CONTRACT_PARTY_TYPE_STYLE: Record<string, ScreenStatusStyle> = {
  A: { label: '甲方', tone: 'flat' },
  B: { label: '乙方', tone: 'flat' },
  OTHER: { label: '其他', tone: 'flat' },
};

/** 流程阶段：后端只写 `APPROVAL`（签署走签章表，不进 `ct_contract_flow`） */
export const CONTRACT_FLOW_STAGE_STYLE: Record<string, ScreenStatusStyle> = {
  APPROVAL: { label: '审批', tone: 'flat' },
};

/** 流程状态：与 `ContractServiceImpl` 里的 FLOW_* 常量一一对应 */
export const CONTRACT_FLOW_STATUS_STYLE: Record<string, ScreenStatusStyle> = {
  RUNNING: { label: '进行中', tone: 'warn' },
  APPROVED: { label: '已通过', tone: 'good' },
  REJECTED: { label: '已驳回', tone: 'bad' },
  CANCELLED: { label: '已取消', tone: 'flat' },
};

/** 版本状态：`VERSION_DRAFT` / `VERSION_SUPERSEDED`，以及归档时写入的 `EFFECTIVE` */
export const CONTRACT_VERSION_STATUS_STYLE: Record<string, ScreenStatusStyle> = {
  DRAFT: { label: '草稿', tone: 'flat' },
  EFFECTIVE: { label: '当前版', tone: 'good' },
  SUPERSEDED: { label: '已被取代', tone: 'flat' },
};

/**
 * 合同表单的主表字段（新建与编辑共用一份）。
 *
 * <p><b>没有编码：</b>`code` 由后端 `nextCode(category)` 按类别生成，前端多填一格
 * 只会让两边各生成一个编号，后端还会以"编码重复"为由拒掉整张单。</p>
 *
 * <p><b>没有负责人/部门：</b>`ownerId` 缺省由后端取当前操作人，填一个前端并不
 * 掌握的 id 才是错的。</p>
 */
const CONTRACT_FORM_FIELDS: ScreenFieldSpec[] = [
  { key: 'title', label: '标题', required: true },
  {
    key: 'category',
    label: '类别',
    required: true,
    kind: 'select',
    half: true,
    options: [
      { value: 'PURCHASE', label: '采购' },
      { value: 'SALES', label: '销售' },
      { value: 'SERVICE', label: '服务' },
      { value: 'LEASE', label: '租赁' },
      { value: 'OTHER', label: '其他' },
    ],
  },
  {
    key: 'currency',
    label: '币种',
    kind: 'select',
    half: true,
    value: 'CNY',
    options: [
      { value: 'CNY', label: '人民币 CNY' },
      { value: 'USD', label: '美元 USD' },
      { value: 'EUR', label: '欧元 EUR' },
    ],
  },
  { key: 'amount', label: '金额', kind: 'number', half: true, min: 0 },
  { key: 'effectiveDate', label: '生效日', kind: 'date', half: true },
  { key: 'expireDate', label: '到期日', kind: 'date', half: true },
  { key: 'remark', label: '备注', kind: 'textarea', rows: 1 },
];

/**
 * 合同的相对方分录。
 *
 * <p><b>角色是下拉不是文本框</b>：`party_type` 只收 A / B / OTHER 三个码值，
 * 手打"甲方"会被后端当成未知码值存进去，界面上既不是甲方也不是乙方。</p>
 *
 * <p><b>最少一方</b>：后端对 `parties` 没做 `@NotEmpty`，但它也允许不传；
 * 前端把下限设成 1 而不是 2——历史上有只登记了一方的单，硬卡两行会让它们
 * 连编辑都保存不了。</p>
 */
const CONTRACT_PARTY_LINES: NonNullable<ScreenFormSpec['lines']> = {
  key: 'parties',
  label: '相对方',
  min: 1,
  fields: [
    {
      key: 'partyType',
      label: '角色',
      kind: 'select',
      width: '12%',
      required: true,
      value: 'A',
      options: [
        { value: 'A', label: '甲方' },
        { value: 'B', label: '乙方' },
        { value: 'OTHER', label: '其他' },
      ],
    },
    { key: 'name', label: '名称', required: true, width: '30%' },
    { key: 'creditCode', label: '统一社会信用代码', width: '24%' },
    { key: 'contact', label: '联系人', width: '16%' },
    { key: 'phone', label: '电话', width: '18%' },
  ],
};

/**
 * 合同表单的跨字段规则：到期日不能早于生效日。
 *
 * <p>后端 `assertDateRange` 会拒，但那是在"填完一整张表之后"；两个日期格子
 * 各自都填对了，只是先后颠倒——只有并排看一眼才拦得住。</p>
 */
function contractDateRule(values: Record<string, unknown>): string | null {
  const from = String(values.effectiveDate ?? '');
  const to = String(values.expireDate ?? '');
  return from && to && to < from ? '到期日不能早于生效日' : null;
}

/**
 * 盟府（CONTRACT）合同台账页。
 *
 * <p><b>不配搜索框</b>：合同查询的 {@code code} 与 {@code title} 是两个独立条件
 * （后端没有合并 keyword），硬拼一个关键字要么只匹配编号要么只匹配标题，
 * 看起来像"搜不到"其实是没发对参数。</p>
 *
 * <p><b>状态筛选给全</b>：合同十一个状态都是真状态（不是实例/任务那种
 * 同码不同义），页面级字典全覆盖；类别是列级字典——类别与状态是两个
 * 独立码值空间，绝不能混用同一本字典。</p>
 *
 * <p><b>详情走 `detailPath`</b>：`page` 只装配主表字段，三本分录（相对方 /
 * 版本 / 流程）只在 `GET /{id}` 里返回。点开就发一次详情请求，比"列表顺带
 * 背三张表"省得多；另外审批中的合同在详情里会静默同步一次工作流，
 * 状态不会停在"审批中"直到刷新。</p>
 *
 * <p><b>五颗动作逐条照抄后端 `requireStatus`</b>：提交给 DRAFT/REJECTED/WITHDRAWN
 * 三个（驳回与撤回都能改完重提）、撤回只给 APPROVING、终止给已过审到生效中四个、
 * 生效只给 SIGNED、归档只给 EFFECTIVE。ARCHIVED / VOID 是终态，一颗按钮都没有。
 * 少配一条会让人对着按钮点出"当前状态不允许"，多配一条等于教错状态机。</p>
 *
 * <p><b>编辑与删除只给 DRAFT</b>：后端 `update` / `delete` 都写了
 * `requireStatus(…, DRAFT)`。已提交的单要改内容得先撤回，审计链上才留得下
 * "改了什么"；屏风上直接放开编辑，等于绕过整条审批。</p>
 */
export const CONTRACT_PAGE: ScreenListPageSpec = {
  key: 'contracts',
  title: '合同台账',
  listPath: '/contract/v1/page',
  detailPath: (id) => `/contract/v1/${id}`,
  permission: 'sys:contract:list',
  idKey: 'id',
  create: {
    title: '新建合同',
    path: '/contract/v1',
    permission: 'sys:contract:add',
    submitLabel: '存为草稿',
    doneText: '合同已起草',
    fields: CONTRACT_FORM_FIELDS,
    validate: contractDateRule,
    lines: CONTRACT_PARTY_LINES,
  },
  statusParam: 'status',
  statuses: [
    { value: '', label: '全部状态' },
    { value: 'EFFECTIVE', label: '生效中' },
    { value: 'SIGNING', label: '签署中' },
    { value: 'APPROVING', label: '审批中' },
    { value: 'DRAFT', label: '草稿' },
    { value: 'ARCHIVED', label: '已归档' },
    { value: 'TERMINATED', label: '已终止' },
  ],
  statusMap: CONTRACT_STATUS_STYLE,
  /* 6 行/页：大屏 620px 里 KPI + 金额柱图 + 工具栏之后只剩约 230px */
  pageSize: 6,
  columns: [
    { key: 'code', label: '编号', width: '14%' },
    { key: 'title', label: '标题', width: '26%' },
    {
      key: 'category',
      label: '类别',
      width: '10%',
      format: 'status',
      statusMap: CONTRACT_CATEGORY_STYLE,
    },
    { key: 'amount', label: '金额', width: '14%', format: 'money', align: 'right' },
    { key: 'status', label: '状态', width: '12%', format: 'status' },
    { key: 'expireDate', label: '到期日', width: '12%', format: 'date' },
  ],
  detailFields: [
    { key: 'code', label: '编号' },
    { key: 'title', label: '标题' },
    { key: 'category', label: '类别', format: 'status' },
    { key: 'amount', label: '金额', format: 'money', align: 'right' },
    { key: 'currency', label: '币种' },
    { key: 'status', label: '状态', format: 'status' },
    { key: 'currentVersion', label: '当前版本' },
    { key: 'effectiveDate', label: '生效日', format: 'date' },
    { key: 'expireDate', label: '到期日', format: 'date' },
    { key: 'daysToExpire', label: '距到期（天）' },
    { key: 'remark', label: '备注' },
  ],
  detailSections: [
    {
      source: 'parties',
      label: '相对方',
      emptyText: '还没有登记相对方，这份合同签不了',
      columns: [
        {
          key: 'partyType',
          label: '角色',
          width: '10%',
          format: 'status',
          statusMap: CONTRACT_PARTY_TYPE_STYLE,
        },
        { key: 'name', label: '名称', width: '28%' },
        { key: 'creditCode', label: '统一社会信用代码', width: '26%' },
        { key: 'contact', label: '联系人', width: '16%' },
        { key: 'phone', label: '电话', width: '20%' },
      ],
    },
    {
      source: 'versions',
      label: '版本记录',
      emptyText: '还没有正文版本',
      columns: [
        { key: 'versionNo', label: '版次', width: '10%' },
        {
          key: 'status',
          label: '状态',
          width: '18%',
          format: 'status',
          statusMap: CONTRACT_VERSION_STATUS_STYLE,
        },
        { key: 'changeNote', label: '变更说明', width: '44%' },
        { key: 'createTime', label: '建立时间', width: '28%', format: 'datetime' },
      ],
    },
    {
      source: 'flows',
      label: '审批流程',
      emptyText: '还没走过审批：草稿提交后才起流程',
      columns: [
        {
          key: 'stage',
          label: '阶段',
          width: '14%',
          format: 'status',
          statusMap: CONTRACT_FLOW_STAGE_STYLE,
        },
        {
          key: 'status',
          label: '状态',
          width: '18%',
          format: 'status',
          statusMap: CONTRACT_FLOW_STATUS_STYLE,
        },
        { key: 'processInstanceId', label: '流程实例', width: '34%' },
        { key: 'createTime', label: '发起时间', width: '34%', format: 'datetime' },
      ],
    },
  ],
  actions: [
    {
      key: 'edit',
      label: '编辑',
      permission: 'sys:contract:edit',
      when: (row) => row.status === 'DRAFT',
      form: {
        title: '编辑合同',
        /* PUT 到单条：POST 回集合会多开一张草稿，而不是改掉这一张 */
        path: (row) => `/contract/v1/${row.id}`,
        method: 'PUT',
        permission: 'sys:contract:edit',
        submitLabel: '保存',
        doneText: '草稿已保存',
        fields: CONTRACT_FORM_FIELDS,
        validate: contractDateRule,
        /* 预填现有值：空表让人重填一遍，等于把"改一个字"变成"重录一张单" */
        seed: (row) => ({
          title: row.title,
          category: row.category,
          currency: row.currency ?? 'CNY',
          amount: row.amount,
          effectiveDate: row.effectiveDate,
          expireDate: row.expireDate,
          remark: row.remark,
        }),
        lines: {
          ...CONTRACT_PARTY_LINES,
          /* 相对方由详情带过来；行可增删（合同中途加担保方是常事） */
          seed: (row) =>
            Array.isArray(row.parties) ? (row.parties as Record<string, unknown>[]) : [],
        },
      },
      /* 演示数据：把改后的值写回这一行。不配这段会落到采购收货的兜底逻辑上，
         给合同加出「已收金额」这种字段，状态也可能被推成 APPROVED。 */
      mock: (row, payload) => {
        const body = payload ?? {};
        Object.assign(row, {
          title: body.title,
          category: body.category,
          currency: body.currency,
          amount: body.amount,
          effectiveDate: body.effectiveDate,
          expireDate: body.expireDate,
          remark: body.remark,
          parties: body.parties,
        });
      },
    },
    {
      key: 'delete',
      label: '删除',
      tone: 'bad',
      permission: 'sys:contract:delete',
      method: 'DELETE',
      when: (row) => row.status === 'DRAFT',
      path: (row) => `/contract/v1/${row.id}`,
      confirm: '删除后不可恢复，确定删除这份草稿？',
      doneText: '草稿已删除',
    },
    {
      key: 'submit',
      label: '提交审批',
      tone: 'good',
      permission: 'sys:contract:submit',
      /* 撤回与驳回都能改完重提：三个状态都放行，别把 REJECTED 关死在门外 */
      when: (row) => ['DRAFT', 'REJECTED', 'WITHDRAWN'].includes(String(row.status)),
      path: (row) => `/contract/v1/${row.id}/submit`,
      nextStatus: 'APPROVING',
      doneText: '已提交审批',
      mock: (row) => pushMockContractFlow(row, 'RUNNING'),
    },
    {
      key: 'withdraw',
      label: '撤回审批',
      permission: 'sys:contract:withdraw',
      when: (row) => row.status === 'APPROVING',
      path: (row) => `/contract/v1/${row.id}/withdraw`,
      nextStatus: 'WITHDRAWN',
      confirm: '撤回会中止正在跑的审批流程，确定撤回？',
      doneText: '已撤回',
      mock: (row) => pushMockContractFlow(row, 'CANCELLED'),
    },
    {
      key: 'terminate',
      label: '终止合同',
      tone: 'bad',
      permission: 'sys:contract:terminate',
      /* 后端给的是"已过审之后、还在生效"。草稿终止没有意义，终态不能再终止 */
      when: (row) => ['APPROVED', 'SIGNING', 'SIGNED', 'EFFECTIVE'].includes(String(row.status)),
      path: (row) => `/contract/v1/${row.id}/terminate`,
      nextStatus: 'TERMINATED',
      confirm: '终止不可撤销，确定终止这份合同？',
      doneText: '已终止',
    },
    {
      key: 'effective',
      label: '确认生效',
      tone: 'good',
      permission: 'sys:contract:effective',
      when: (row) => row.status === 'SIGNED',
      path: (row) => `/contract/v1/${row.id}/effective`,
      nextStatus: 'EFFECTIVE',
      doneText: '已生效',
    },
    {
      key: 'archive',
      label: '归档',
      permission: 'sys:contract:archive',
      when: (row) => row.status === 'EFFECTIVE',
      path: (row) => `/contract/v1/${row.id}/archive`,
      nextStatus: 'ARCHIVED',
      confirm: '归档后合同转入档案，不再参与在办统计。确定归档？',
      doneText: '已归档',
    },
  ],
  titleKey: 'title',
};

/** 党员状态：与 {@code MemberStatus} 一一对应，前端只做展示 */
export const PARTY_MEMBER_STATUS: Record<string, ScreenStatusStyle> = {
  ACTIVE: { label: '在册', tone: 'good' },
  TRANSFERRED: { label: '已转出', tone: 'flat' },
  SUSPENDED: { label: '停籍', tone: 'bad' },
};

/** 政治面貌：与 {@code PoliticalStatus} 一一对应（预备党员黄灯，转正要有人办） */
export const PARTY_POLITICAL_STYLE: Record<string, ScreenStatusStyle> = {
  FULL_MEMBER: { label: '正式党员', tone: 'flat' },
  PROBATIONARY: { label: '预备党员', tone: 'warn' },
};

/**
 * 宣抚坊（PARTY）党员台账页。
 *
 * <p><b>有搜索框</b>：党员查询有合并 keyword（编号与姓名一起模糊匹配），
 * 与项目查询同一待遇。</p>
 *
 * <p><b>政治面貌用列级字典</b>：FULL_MEMBER / PROBATIONARY 与状态 ACTIVE/TRANSFERRED/
 * SUSPENDED 是两个独立码空间，页面级字典会把"预备党员"误译成状态。
 * 预备党员黄灯——不是事故，是"转正手续得有人办"的提醒。</p>
 *
 * <p><b>不配 `detailPath`：列表行已经带回支部、面貌、党龄、状态等全部字段，
 * 再请求一次只会让点开有半秒空白。</b></p>
 */
export const MEMBER_PAGE: ScreenListPageSpec = {
  key: 'members',
  title: '党员台账',
  listPath: '/party/v1/member/page',
  permission: 'sys:party:member:list',
  idKey: 'id',
  keywordParam: 'keyword',
  searchPlaceholder: '搜索党员编号 / 姓名…',
  statusParam: 'status',
  statuses: [
    { value: '', label: '全部状态' },
    { value: 'ACTIVE', label: '在册' },
    { value: 'TRANSFERRED', label: '已转出' },
    { value: 'SUSPENDED', label: '停籍' },
  ],
  statusMap: PARTY_MEMBER_STATUS,
  /* 6 行/页：大屏 620px 里 KPI + 年龄柱图 + 工具栏之后只剩约 230px */
  pageSize: 6,
  columns: [
    { key: 'memberNo', label: '编号', width: '14%' },
    { key: 'memberName', label: '姓名', width: '14%' },
    { key: 'branchName', label: '支部', width: '22%' },
    {
      key: 'politicalStatus',
      label: '政治面貌',
      width: '16%',
      format: 'status',
      statusMap: PARTY_POLITICAL_STYLE,
    },
    { key: 'partyAgeYears', label: '党龄', width: '12%', format: 'count', align: 'right' },
    { key: 'status', label: '状态', width: '12%', format: 'status' },
  ],
  detailFields: [
    { key: 'memberNo', label: '编号' },
    { key: 'memberName', label: '姓名' },
    { key: 'branchName', label: '支部' },
    { key: 'politicalStatus', label: '政治面貌', format: 'status' },
    { key: 'employeeNo', label: '工号' },
    { key: 'education', label: '学历' },
    { key: 'joinPartyDate', label: '入党日期', format: 'date' },
    { key: 'partyAgeYears', label: '党龄（年）', format: 'count', align: 'right' },
    { key: 'status', label: '状态', format: 'status' },
    { key: 'phone', label: '联系电话' },
  ],
  titleKey: 'memberName',
};

/** 文档空间状态：与 `doc_space.status` 对应（1 正常 / 0 归档） */
export const DOC_SPACE_STATUS_STYLE: Record<string, ScreenStatusStyle> = {
  1: { label: '正常', tone: 'good' },
  0: { label: '已归档', tone: 'flat' },
};

/** 空间可见性：与 `DocSpaceVisibility` 一一对应，列级字典——可见性不是状态 */
export const DOC_SPACE_VISIBILITY_STYLE: Record<string, ScreenStatusStyle> = {
  PUBLIC: { label: '公开', tone: 'flat' },
  MEMBER: { label: '成员可见', tone: 'flat' },
};

/**
 * 翰林坊（DOC）空间台账页（S6 / T6.31）。
 *
 * <p><b>这一屏讲什么。</b>翰林院掌文书：空间（文书房）是页面的家——页面按
 * 空间树形组织，没有租户级的页面清单，所以坊里摆的是空间台账，
 * 点进空间才是 2D 里看页树的正确姿势。</p>
 *
 * <p><b>有搜索框</b>：空间查询有合并 keyword（名称与描述一起模糊匹配）。</p>
 *
 * <p><b>可见性用列级字典</b>：PUBLIC / MEMBER 与空间状态 1/0 是两个独立码空间
 * （一个字符串一个数字），页面级字典会把"成员可见"误译成状态。数字键
 * 能用是因为取值时统一 {@code String(value)} 后再查表。</p>
 *
 * <p><b>不配 `detailPath`：列表行已经带回编码、描述、可见性等全部字段，
 * 成员数在分页接口不返回（详情才算），摆了也只会是空的。</b></p>
 */
export const SPACE_PAGE: ScreenListPageSpec = {
  key: 'spaces',
  title: '空间台账',
  listPath: '/doc/v1/space/page',
  permission: 'sys:doc:space:list',
  idKey: 'id',
  keywordParam: 'keyword',
  searchPlaceholder: '搜索空间名 / 描述…',
  statusParam: 'visibility',
  statuses: [
    { value: '', label: '全部可见性' },
    { value: 'PUBLIC', label: '公开' },
    { value: 'MEMBER', label: '成员可见' },
  ],
  statusMap: DOC_SPACE_STATUS_STYLE,
  /* 6 行/页：大屏 620px 里 KPI + 状态柱图 + 工具栏之后只剩约 230px */
  pageSize: 6,
  columns: [
    { key: 'name', label: '空间名', width: '22%' },
    { key: 'spaceKey', label: '编码', width: '14%' },
    {
      key: 'visibility',
      label: '可见性',
      width: '14%',
      format: 'status',
      statusMap: DOC_SPACE_VISIBILITY_STYLE,
    },
    { key: 'status', label: '状态', width: '12%', format: 'status' },
    { key: 'description', label: '描述', width: '22%' },
    { key: 'createTime', label: '创建时间', width: '16%', format: 'date' },
  ],
  detailFields: [
    { key: 'name', label: '空间名' },
    { key: 'spaceKey', label: '编码' },
    { key: 'visibility', label: '可见性', format: 'status' },
    { key: 'status', label: '状态', format: 'status' },
    { key: 'description', label: '描述' },
    { key: 'createTime', label: '创建时间', format: 'datetime' },
    { key: 'updateTime', label: '更新时间', format: 'datetime' },
  ],
  titleKey: 'name',
};

/**
 * 订单状态：与后端 {@code OrderStatus} 七态一一对应，页面级字典。
 *
 * <p>退款两态单列（退款中黄、已退款灰），不并进取消——钱卡在支付侧与
 * 「没成交」是两回事，混译会让退款积压在屏风上隐形。</p>
 */
export const MALL_ORDER_STATUS_STYLE: Record<string, ScreenStatusStyle> = {
  PENDING_PAYMENT: { label: '待支付', tone: 'flat' },
  PAID: { label: '待发货', tone: 'warn' },
  SHIPPED: { label: '已发货', tone: 'flat' },
  COMPLETED: { label: '已完成', tone: 'good' },
  CANCELLED: { label: '已取消', tone: 'flat' },
  REFUNDING: { label: '退款中', tone: 'warn' },
  REFUNDED: { label: '已退款', tone: 'flat' },
};

/**
 * 市舶坊（MALL）订单台账页（S6 / T6.34）。
 *
 * <p><b>这一屏讲什么。</b>市舶司掌通商，订单是主账：哪几单钱收了没发货、
 * 哪几单退款卡着，是运营在屏风上要先看的东西。</p>
 *
 * <p><b>有搜索框</b>：订单查询有合并 keyword（订单号与买家名一起模糊匹配），
 * 状态筛选用独立的 {@code status} 参数。</p>
 *
 * <p><b>不配 `detailPath`</b>：列表行已带回金额、件数、渠道、付款时间等
 * 全部台账字段；订单详情在 2D 里还要按到订单实体上点，屏风里摆行内字段
 * 就够看。</p>
 */
export const ORDER_PAGE: ScreenListPageSpec = {
  key: 'orders',
  title: '订单台账',
  listPath: '/mall/v1/order/page',
  permission: 'sys:mall:order:list',
  idKey: 'id',
  keywordParam: 'keyword',
  searchPlaceholder: '搜索订单号 / 买家…',
  statusParam: 'status',
  statuses: [
    { value: '', label: '全部状态' },
    { value: 'PENDING_PAYMENT', label: '待支付' },
    { value: 'PAID', label: '待发货' },
    { value: 'SHIPPED', label: '已发货' },
    { value: 'COMPLETED', label: '已完成' },
    { value: 'REFUNDING', label: '退款中' },
  ],
  statusMap: MALL_ORDER_STATUS_STYLE,
  /* 6 行/页：大屏 620px 里 KPI + 状态柱图 + 工具栏之后只剩约 230px */
  pageSize: 6,
  columns: [
    { key: 'orderNo', label: '订单号', width: '20%' },
    { key: 'buyerName', label: '买家', width: '14%' },
    { key: 'status', label: '状态', width: '12%', format: 'status' },
    { key: 'totalAmount', label: '金额', width: '14%', format: 'money' },
    { key: 'totalQuantity', label: '件数', width: '10%' },
    { key: 'createTime', label: '下单时间', width: '16%', format: 'datetime' },
    { key: 'channelCode', label: '渠道', width: '14%' },
  ],
  detailFields: [
    { key: 'orderNo', label: '订单号' },
    { key: 'buyerName', label: '买家' },
    { key: 'status', label: '状态', format: 'status' },
    { key: 'totalAmount', label: '金额', format: 'money' },
    { key: 'totalQuantity', label: '件数' },
    { key: 'channelCode', label: '渠道' },
    { key: 'payTime', label: '支付时间', format: 'datetime' },
    { key: 'shipTime', label: '发货时间', format: 'datetime' },
    { key: 'createTime', label: '下单时间', format: 'datetime' },
  ],
  /* 订单行在 `items`（`OrderView` 的字段名），不是通用的 `lines` */
  lineSource: 'items',
  lineColumns: [
    { key: 'spuName', label: '商品', width: '34%' },
    { key: 'skuCode', label: '规格', width: '24%' },
    { key: 'quantity', label: '数量', width: '12%', format: 'count', align: 'right' },
    { key: 'unitPrice', label: '单价', width: '15%', format: 'money' },
    { key: 'amount', label: '金额', width: '15%', format: 'money' },
  ],
  /* 三颗动作逐条照抄后端 `OrderStatus`：cancel 只给待支付、complete 只给已发货、
     refund 给"钱已经收了"的三种状态。多露一颗注定被拒的按钮，就是让人白填一张单。 */
  actions: [
    {
      key: 'cancel',
      label: '取消订单',
      tone: 'bad',
      permission: 'sys:mall:order:cancel',
      /* 原因走 query：后端是 `@RequestParam`，塞进请求体只会被静默忽略，
         取消原因就这么永久丢了。 */
      form: {
        title: '取消订单',
        path: (row, values) =>
          `/mall/v1/order/${String(row.id ?? '')}/cancel?reason=${encodeURIComponent(
            String(values?.reason ?? ''),
          )}`,
        permission: 'sys:mall:order:cancel',
        fields: [
          {
            key: 'reason',
            label: '取消原因',
            required: true,
            placeholder: '买家改主意 / 地址有误…',
          },
        ],
        submitLabel: '确认取消',
        doneText: '订单已取消',
      },
      when: (row) => row.status === 'PENDING_PAYMENT',
      confirm: '取消后不可恢复，确定取消这张单？',
      doneText: '订单已取消',
      nextStatus: 'CANCELLED',
    },
    {
      key: 'refund',
      label: '整单退款',
      tone: 'warn',
      permission: 'sys:mall:order:refund',
      form: {
        title: '整单退款',
        path: (row, values) =>
          `/mall/v1/order/${String(row.id ?? '')}/refund?reason=${encodeURIComponent(
            String(values?.reason ?? ''),
          )}`,
        permission: 'sys:mall:order:refund',
        fields: [
          { key: 'reason', label: '退款原因', required: true, placeholder: '商品有瑕 / 买家申请…' },
        ],
        submitLabel: '发起退款',
        doneText: '已发起退款',
      },
      when: (row) =>
        row.status === 'PAID' || row.status === 'SHIPPED' || row.status === 'COMPLETED',
      confirm: '退款会原路退回并生成售后单，确定发起？',
      doneText: '已发起退款',
      nextStatus: 'REFUNDING',
    },
    {
      key: 'complete',
      label: '确认完成',
      tone: 'good',
      permission: 'sys:mall:order:list',
      path: (row) => `/mall/v1/order/${String(row.id ?? '')}/complete`,
      when: (row) => row.status === 'SHIPPED',
      confirm: '完成后买家不能再申请售后，确定？',
      doneText: '订单已完成',
      nextStatus: 'COMPLETED',
    },
  ],
  titleKey: 'orderNo',
};

/**
 * 歌曲版权状态：列级字典（页面级字典被发布状态占用）。
 *
 * <p>下架（TAKEDOWN）给灰不给红：下架是处置<b>出了结论</b>的结果，
 * 有争议可申诉翻案，不是正在烧的事故；待复核（DECLARED）才是黄——
 * 协议签了没人过目，上架被卡在这一节。</p>
 */
export const MUSIC_COPYRIGHT_STYLE: Record<string, ScreenStatusStyle> = {
  DECLARED: { label: '待复核', tone: 'warn' },
  VALID: { label: '有效', tone: 'good' },
  TAKEDOWN: { label: '已下架', tone: 'flat' },
};

/**
 * 歌曲发布状态：页面级字典。
 *
 * <p>已上架绿（能播就是好事）、草稿与已下架灰——草稿是上传者自己的节奏，
 * 下架是处置结果，都不催办；运营要盯的待办（评论/申诉/版权复核）在 KPI 与告警条。</p>
 */
export const MUSIC_PUBLISH_STATE_STYLE: Record<string, ScreenStatusStyle> = {
  DRAFT: { label: '草稿', tone: 'flat' },
  PUBLISHED: { label: '已上架', tone: 'good' },
  OFFLINE: { label: '已下架', tone: 'flat' },
};

/**
 * 乐坊（MUSIC）歌曲台账页（S7 / T7.1）。
 *
 * <p><b>这一屏讲什么。</b>乐坊掌音律，歌曲是主账：哪几支压在草稿没上架、
 * 哪几支版权没过目，是运营在屏风上要先看的东西。</p>
 *
 * <p><b>版权用列级字典。</b>页面级字典让给发布状态（筛选走 publishState），
 * 版权是每行自己的属性——同一页里既有待复核也有已下架，打到列上才各归各位。</p>
 */
export const SONG_PAGE: ScreenListPageSpec = {
  key: 'songs',
  title: '歌曲台账',
  listPath: '/music/v1/song/page',
  permission: 'sys:music:song:list',
  idKey: 'id',
  keywordParam: 'keyword',
  searchPlaceholder: '搜索曲名…',
  statusParam: 'publishState',
  statuses: [
    { value: '', label: '全部状态' },
    { value: 'DRAFT', label: '草稿' },
    { value: 'PUBLISHED', label: '已上架' },
    { value: 'OFFLINE', label: '已下架' },
  ],
  statusMap: MUSIC_PUBLISH_STATE_STYLE,
  /* 6 行/页：大屏 620px 里 KPI + 状态柱图 + 工具栏之后只剩约 230px */
  pageSize: 6,
  columns: [
    { key: 'title', label: '曲名', width: '22%' },
    { key: 'language', label: '语言', width: '10%' },
    { key: 'publishState', label: '状态', width: '12%', format: 'status' },
    {
      key: 'copyrightState',
      label: '版权',
      width: '12%',
      format: 'status',
      statusMap: MUSIC_COPYRIGHT_STYLE,
    },
    { key: 'playCount', label: '播放', width: '12%' },
    { key: 'createTime', label: '收录时间', width: '18%', format: 'datetime' },
    { key: 'publishedAt', label: '上架时间', width: '14%', format: 'datetime' },
  ],
  detailFields: [
    { key: 'title', label: '曲名' },
    { key: 'subtitle', label: '副题' },
    { key: 'publishState', label: '发布状态', format: 'status' },
    { key: 'copyrightState', label: '版权', format: 'status' },
    { key: 'language', label: '语言' },
    { key: 'playCount', label: '播放数' },
    { key: 'likeCount', label: '收藏数' },
    { key: 'commentCount', label: '评论数' },
    { key: 'createTime', label: '收录时间', format: 'datetime' },
    { key: 'publishedAt', label: '上架时间', format: 'datetime' },
  ],
  titleKey: 'title',
};

/**
 * 影戏院内容类型：列级字典。
 *
 * <p>短视频 / 视频 / 电影三类共存在一张 {@code vd_content} 表里，
 * 类型是每行自己的属性；电影走单独的授权与下线规则（授权到期自动下线），
 * 所以这三档不能并成一个"其它"——值班的人要靠这一列看出哪部片子受合同约束。</p>
 */
export const VIDEO_CONTENT_TYPE_STYLE: Record<string, ScreenStatusStyle> = {
  SHORT_VIDEO: { label: '短视频', tone: 'flat' },
  VIDEO: { label: '视频', tone: 'flat' },
  MOVIE: { label: '电影', tone: 'good' },
};

/**
 * 影戏院版权状态：列级字典。
 *
 * <p>与乐坊同理：下架（TAKEDOWN）给灰不给红——那是处置<b>出了结论</b>的结果，
 * 可走版权复核恢复；有效（AUTHORIZED）才是能播的那一档。</p>
 */
export const VIDEO_COPYRIGHT_STYLE: Record<string, ScreenStatusStyle> = {
  AUTHORIZED: { label: '有效', tone: 'good' },
  TAKEDOWN: { label: '已下架', tone: 'bad' },
};

/**
 * 影戏院内容发布状态：页面级字典。
 *
 * <p><b>待审给黄不给红。</b>待审是投稿人交了稿、运营还没过目——这是"欠账"
 * 不是"事故"，黄灯提醒值班的人去看一眼；已发布绿（能播就是好事）；
 * 草稿与已下线灰（投稿人自己的节奏、处置结果）。四态码值固定
 * （{@code PublishState}），屏风不译码。</p>
 */
export const VIDEO_PUBLISH_STATE_STYLE: Record<string, ScreenStatusStyle> = {
  DRAFT: { label: '草稿', tone: 'flat' },
  PENDING_REVIEW: { label: '待审', tone: 'warn' },
  PUBLISHED: { label: '已发布', tone: 'good' },
  OFFLINE: { label: '已下线', tone: 'flat' },
};

/**
 * 影戏院（VIDEO）内容台账页（S7 / T7.2）。
 *
 * <p><b>这一屏讲什么。</b>影戏院放片子，内容是主账：哪几部压在草稿没送审、
 * 哪几部待审没人放行、哪几部版权已下架，是运营在屏风上要先看的东西。</p>
 *
 * <p><b>三个字典各归各位。</b>发布态占页面级字典（筛选走 {@code publishState}），
 * 类型与版权是每行自己的属性，打到列上——同一页里既有电影也有短视频、
 * 既有有效也有下架，共用页面级字典会互相盖掉。</p>
 */
export const CONTENT_PAGE: ScreenListPageSpec = {
  key: 'contents',
  title: '内容台账',
  listPath: '/video/v1/admin/content/page',
  permission: 'sys:video:content:list',
  idKey: 'id',
  keywordParam: 'keyword',
  searchPlaceholder: '搜索片名…',
  statusParam: 'publishState',
  statuses: [
    { value: '', label: '全部状态' },
    { value: 'DRAFT', label: '草稿' },
    { value: 'PENDING_REVIEW', label: '待审' },
    { value: 'PUBLISHED', label: '已发布' },
    { value: 'OFFLINE', label: '已下线' },
  ],
  statusMap: VIDEO_PUBLISH_STATE_STYLE,
  /* 6 行/页：大屏 620px 里 KPI + 状态柱图 + 工具栏之后只剩约 230px */
  pageSize: 6,
  columns: [
    { key: 'title', label: '片名', width: '22%' },
    {
      key: 'contentType',
      label: '类型',
      width: '10%',
      format: 'status',
      statusMap: VIDEO_CONTENT_TYPE_STYLE,
    },
    { key: 'publishState', label: '状态', width: '12%', format: 'status' },
    {
      key: 'copyrightState',
      label: '版权',
      width: '12%',
      format: 'status',
      statusMap: VIDEO_COPYRIGHT_STYLE,
    },
    { key: 'playCount', label: '播放', width: '10%' },
    { key: 'createTime', label: '收录时间', width: '18%', format: 'datetime' },
    { key: 'publishedAt', label: '上架时间', width: '16%', format: 'datetime' },
  ],
  detailFields: [
    { key: 'title', label: '片名' },
    { key: 'subtitle', label: '副题' },
    { key: 'contentType', label: '类型', format: 'status', statusMap: VIDEO_CONTENT_TYPE_STYLE },
    { key: 'publishState', label: '发布状态', format: 'status' },
    { key: 'copyrightState', label: '版权', format: 'status', statusMap: VIDEO_COPYRIGHT_STYLE },
    { key: 'visibility', label: '可见性' },
    { key: 'durationMs', label: '时长（毫秒）' },
    { key: 'playCount', label: '播放数' },
    { key: 'likeCount', label: '点赞数' },
    { key: 'favoriteCount', label: '收藏数' },
    { key: 'commentCount', label: '评论数' },
    { key: 'createTime', label: '收录时间', format: 'datetime' },
    { key: 'publishedAt', label: '上架时间', format: 'datetime' },
  ],
  titleKey: 'title',
};

/**
 * 清议堂帖子类型：列级字典。
 *
 * <p>问答帖与投票帖是"有形态"的帖子（问答可采纳最佳答案、投票有选项与截止），
 * 公告帖只有管理端能发；普通帖与活动帖给灰——它们不改变这一行该怎么读，
 * 但值班的人一眼能分辨"这条要不要点进去看采纳/投票结果"。</p>
 */
export const THREAD_TYPE_STYLE: Record<string, ScreenStatusStyle> = {
  NORMAL: { label: '普通', tone: 'flat' },
  QA: { label: '问答', tone: 'good' },
  VOTE: { label: '投票', tone: 'good' },
  NOTICE: { label: '公告', tone: 'warn' },
  ACTIVITY: { label: '活动', tone: 'flat' },
  ARTICLE: { label: '长文', tone: 'flat' },
};

/**
 * 清议堂帖子状态：页面级字典。
 *
 * <p><b>待审黄、在议绿、驳回红。</b>待审是作者交了稿等着放行（欠账，黄）；
 * 在议是能正常回帖的（绿）；已解决与已关闭是事情有了结论（灰）；
 * 已驳回是审核不通过<b>而且作者可能来申诉</b>（红）——这一档要给红，
 * 否则值班的人看不出"这里有一批人正等着复核"。</p>
 *
 * <p>码值固定（{@code ThreadStatus}），屏风不译码。{@code DRAFT} 与
 * {@code SCHEDULED} 是作者自己的草稿箱，公开列表里不会出现，字典仍列出，
 * 免得将来出现时被渲染成裸码。</p>
 */
export const THREAD_STATE_STYLE: Record<string, ScreenStatusStyle> = {
  DRAFT: { label: '草稿', tone: 'flat' },
  SCHEDULED: { label: '定时', tone: 'flat' },
  PENDING: { label: '待审', tone: 'warn' },
  PUBLISHED: { label: '在议', tone: 'good' },
  SOLVED: { label: '已解决', tone: 'flat' },
  CLOSED: { label: '已关闭', tone: 'flat' },
  REJECTED: { label: '已驳回', tone: 'bad' },
  DELETED: { label: '已删除', tone: 'flat' },
};

/**
 * 清议堂（FORUM）帖子列表页（S7 / T7.3）。
 *
 * <p><b>这一屏讲什么。</b>清议堂是公开议事的地方，主账就是帖子：哪几篇在议、
 * 哪几篇已解决、哪几篇被驳回等着复核。列表按最后回复时间排（{@code latest}），
 * 因为"还有人在这条下面说话"比"发布得晚"更能说明它现在是活的。</p>
 *
 * <p><b>筛选框选的是排序不是状态。</b>公开列表按浏览，没有"状态"这个维度——
 * 待审、驳回都是审核链路的内部概念，不该让访客按它筛。所以这里把
 * {@code statusParam} 指向 {@code sort}（最新 / 热帖 / 精华）：控件还是那个下拉，
 * 语义是"看哪一类帖"。{@code statusMap} 仍管行上的状态灯。</p>
 *
 * <p><b>不配 {@code detailPath}。</b>`ThreadListItemVO` 已经把编号、类型、
 * 状态、回复/浏览/投花/收藏四个计数、发布时间与最后回复时间都带回来了——
 * 屏风上的详情是"这一行的展开"，不该为了同一批字段再打一次接口。</p>
 */
export const THREAD_PAGE: ScreenListPageSpec = {
  key: 'threads',
  title: '帖子列表',
  listPath: '/forum/v1/thread/page',
  permission: 'sys:forum:browse',
  idKey: 'id',
  keywordParam: 'keyword',
  searchPlaceholder: '搜索标题…',
  statusParam: 'sort',
  statuses: [
    { value: '', label: '最新回帖' },
    { value: 'hot', label: '热帖' },
    { value: 'essence', label: '精华' },
  ],
  statusMap: THREAD_STATE_STYLE,
  /* 4 行/页：帖子状态是**五态**柱图，比四态页面多吃掉约 0.7 行高——实测表体
     只放得下 4.3 行，排 5 行会让第 5 行在表格下缘被切一半（屏风能滚，但半行
     看着像坏了）。4 行刚好排满不留半行。 */
  pageSize: 4,
  columns: [
    { key: 'title', label: '标题', width: '24%' },
    {
      key: 'threadType',
      label: '类型',
      width: '9%',
      format: 'status',
      statusMap: THREAD_TYPE_STYLE,
    },
    { key: 'status', label: '状态', width: '11%', format: 'status' },
    { key: 'replyCount', label: '回复', width: '8%' },
    { key: 'viewCount', label: '浏览', width: '8%' },
    { key: 'likeCount', label: '投花', width: '8%' },
    { key: 'publishTime', label: '发布时间', width: '16%', format: 'datetime' },
    { key: 'lastReplyTime', label: '最后回复', width: '16%', format: 'datetime' },
  ],
  detailFields: [
    { key: 'title', label: '标题' },
    { key: 'threadNo', label: '帖号' },
    { key: 'threadType', label: '类型', format: 'status', statusMap: THREAD_TYPE_STYLE },
    { key: 'status', label: '状态', format: 'status' },
    { key: 'boardId', label: '版块' },
    { key: 'authorId', label: '作者' },
    { key: 'anonymous', label: '匿名展示' },
    { key: 'anonymousNo', label: '匿名编号' },
    { key: 'pinned', label: '悬榜' },
    { key: 'essence', label: '题金榜' },
    { key: 'replyCount', label: '回复数' },
    { key: 'viewCount', label: '浏览数' },
    { key: 'likeCount', label: '投花数' },
    { key: 'collectCount', label: '收藏数' },
    { key: 'lastReplyTime', label: '最后回复', format: 'datetime' },
  ],
  titleKey: 'title',
};

/**
 * 邮件文件夹：与后端 {@code MailFolderType} 的 code 一一对应。
 *
 * <p>{@code CUSTOM} 单列一档：自定义文件夹在 2D 里是账号自建的归档目录，
 * 屏风上不提供按它筛选（值不知道），但列表里出现时不能显示成裸的 "CUSTOM"。</p>
 */
export const MAIL_FOLDER_TYPE: Record<string, ScreenStatusStyle> = {
  INBOX: { label: '收件箱', tone: 'good' },
  SENT: { label: '已发送', tone: 'flat' },
  DRAFT: { label: '草稿箱', tone: 'flat' },
  JUNK: { label: '垃圾邮件', tone: 'warn' },
  TRASH: { label: '已删除', tone: 'bad' },
  CUSTOM: { label: '自定义', tone: 'flat' },
};

/**
 * 已读状态：后端 {@code seen} 是 0/1。
 *
 * <p><b>字典键必须是字符串</b>：渲染层用 {@code String(value)} 查表，写成数字
 * {@code 0: {...}} 会变成对象索引，运行时永远查不到、且不报错——这一列就会
 * 一直显示裸的 "0"。</p>
 */
export const MAIL_SEEN_STATE: Record<string, ScreenStatusStyle> = {
  '0': { label: '未读', tone: 'warn' },
  '1': { label: '已读', tone: 'flat' },
};

/** 附件标记：{@code hasAttachment} 0/1，破折号而不是"无"——表格里越短越好 */
export const MAIL_ATTACHMENT_STATE: Record<string, ScreenStatusStyle> = {
  '0': { label: '—', tone: 'flat' },
  '1': { label: '附件', tone: 'good' },
};

/**
 * 邮驿（MAIL）邮件列表页。
 *
 * <p><b>筛选框选的是文件夹不是状态。</b>邮件没有"状态"这个维度：已读未读是行上的
 * 一列，而同一封信在不同文件夹里含义完全不同（草稿、已发送、垃圾）。所以
 * {@code statusParam} 指向 {@code folderCode}，控件语义是"看哪个抽屉"。
 * 第一项给空串：服务端 {@code resolveFolder} 在缺 {@code folderCode} 时取
 * INBOX，所以空串天然就是收件箱，不需要前端写死默认值。</p>
 *
 * <p><b>不配 {@code detailPath}。</b>{@code GET /mail/v1/message/{id}} 会触发正文
 * 回源（同步阶段只拉了 header，正文要现场再连一次 IMAP）。屏风上点一行就去打
 * 邮箱服务器，既慢又会因为对外网络不通而降级——列表行里的字段已经够答
 * "谁、什么时候、多大、读没读"。</p>
 */
export const MAIL_PAGE: ScreenListPageSpec = {
  key: 'messages',
  title: '邮件列表',
  listPath: '/mail/v1/message/page',
  permission: 'sys:mail:message:list',
  idKey: 'id',
  keywordParam: 'keyword',
  searchPlaceholder: '搜索主题 / 发件人…',
  statusParam: 'folderCode',
  statuses: [
    { value: '', label: '收件箱' },
    { value: 'SENT', label: '已发送' },
    { value: 'DRAFT', label: '草稿箱' },
    { value: 'JUNK', label: '垃圾邮件' },
    { value: 'TRASH', label: '已删除' },
  ],
  /* 6 行/页：四态柱图（与影戏院同宽），KPI + 柱图 + 工具栏之后正好排满 */
  pageSize: 6,
  columns: [
    { key: 'subject', label: '主题', width: '33%' },
    { key: 'fromName', label: '发件人', width: '16%' },
    { key: 'seen', label: '状态', width: '8%', format: 'status', statusMap: MAIL_SEEN_STATE },
    {
      key: 'hasAttachment',
      label: '附件',
      width: '8%',
      format: 'status',
      statusMap: MAIL_ATTACHMENT_STATE,
    },
    { key: 'sizeBytes', label: '大小', width: '10%', format: 'size' },
    { key: 'sentTime', label: '收信时间', width: '17%', format: 'datetime' },
  ],
  detailFields: [
    { key: 'subject', label: '主题' },
    { key: 'fromName', label: '发件人' },
    { key: 'fromAddr', label: '发件地址' },
    { key: 'toAddrs', label: '收件人' },
    { key: 'ccAddrs', label: '抄送' },
    { key: 'folderCode', label: '所在文件夹', format: 'status', statusMap: MAIL_FOLDER_TYPE },
    { key: 'seen', label: '状态', format: 'status', statusMap: MAIL_SEEN_STATE },
    {
      key: 'hasAttachment',
      label: '附件',
      format: 'status',
      statusMap: MAIL_ATTACHMENT_STATE,
    },
    { key: 'sizeBytes', label: '大小', format: 'size' },
    { key: 'sentTime', label: '收信时间', format: 'datetime' },
    { key: 'preview', label: '摘要' },
  ],
  titleKey: 'subject',
};

/**
 * 会话类型：与后端 {@code ImConversation.type} 一一对应。
 *
 * <p>机器人会话用黄灯：它不是异常，但它是"会话里混进了一个自动应答的东西"，
 * 值班的人应当一眼分得出来谁在说话。</p>
 */
export const IM_CONVERSATION_TYPE: Record<string, ScreenStatusStyle> = {
  SINGLE: { label: '单聊', tone: 'flat' },
  GROUP: { label: '群聊', tone: 'good' },
  BOT: { label: '机器人', tone: 'warn' },
};

/**
 * 最后发言者类型：与后端 {@code MessageVO.senderType} 一致。
 *
 * <p>详情里不能显示裸的 "USER"——屏风上出现英文码，读的人第一反应是"接口没翻译"。</p>
 */
export const IM_SENDER_TYPE: Record<string, ScreenStatusStyle> = {
  USER: { label: '用户', tone: 'flat' },
  BOT: { label: '机器人', tone: 'warn' },
  SYSTEM: { label: '系统', tone: 'good' },
};

/**
 * 传信司（IM）会话列表页（S7 / T7.5）。
 *
 * <p><b>这一屏讲什么。</b>传信司是即时会话的驿站：哪些话还在说、哪些会话已经
 * 没人开口。列表的主列不是"标题"而是<b>最后一句</b>——单聊在平台里本来就没有
 * 标题（2D 也显示"未命名会话"），一眼能读到"最后说了什么"比一个空标题有用。</p>
 *
 * <p><b>为什么要 {@code clientPaged}。</b>`GET /im/v1/conversations` 返回的是
 * 普通数组，没有分页参数；照其他殿的写法翻页会只翻页码不换内容。置 true 后
 * 一次取回、前端切页——会话列表最多几十条，一次取回比给 2D 接口加分页参数便宜。</p>
 *
 * <p><b>不配 {@code detailPath}。</b>后端没有"按会话取详情"的接口（只有成员表与
 * 消息游标），行展开就用列表带回的字段；硬配一个不存在的路径，点一行会 404。</p>
 */
export const IM_PAGE: ScreenListPageSpec = {
  key: 'conversations',
  title: '会话列表',
  listPath: '/im/v1/conversations',
  permission: 'sys:im:chat',
  idKey: 'id',
  clientPaged: true,
  /* 3 行/页：近七日消息是**横向柱图**，七根柱子比四态/五态柱图各多吃两行，
     实测表体只放得下 3.3 行；排 4 行会让第 4 行在表格下缘被切一半（截图可见）。 */
  pageSize: 3,
  columns: [
    { key: 'title', label: '会话', width: '27%', emptyText: '未命名会话' },
    { key: 'type', label: '类型', width: '11%', format: 'status', statusMap: IM_CONVERSATION_TYPE },
    { key: 'lastMessage.content', label: '最后一句', width: '29%', emptyText: '还没有消息' },
    { key: 'unread', label: '未读', width: '9%', align: 'right' },
    { key: 'lastActiveAt', label: '最后活跃', width: '24%', format: 'datetime' },
  ],
  detailFields: [
    { key: 'title', label: '会话', emptyText: '未命名会话' },
    { key: 'type', label: '类型', format: 'status', statusMap: IM_CONVERSATION_TYPE },
    { key: 'ownerId', label: '会话主' },
    { key: 'lastSeq', label: '末序' },
    { key: 'unread', label: '未读' },
    { key: 'lastMessage.content', label: '最后一句', emptyText: '还没有消息' },
    {
      key: 'lastMessage.senderType',
      label: '最后发言',
      format: 'status',
      statusMap: IM_SENDER_TYPE,
    },
    { key: 'lastMessage.createTime', label: '最后发言时间', format: 'datetime' },
    { key: 'lastActiveAt', label: '最后活跃', format: 'datetime' },
  ],
  titleKey: 'title',
};

/**
 * 场景状态：与后端 {@code TwinScene.status} 一一对应（draft → published ⇄ disabled）。
 *
 * <p>已停用给黄灯而不是红灯：停用是主动动作（改之前先停下来），不是故障；
 * 但它确实"不在运行"，所以也不能给绿灯。草稿翻灰灯——它还没生效。</p>
 */
export const TWIN_SCENE_STATUS: Record<string, ScreenStatusStyle> = {
  draft: { label: '草稿', tone: 'flat' },
  published: { label: '已发布', tone: 'good' },
  disabled: { label: '已停用', tone: 'warn' },
};

/**
 * 观星台（TWIN）场景台账页（S7 / T7.7）。
 *
 * <p><b>为什么只有这一页。</b>孪生的实体树、绑定、告警都挂在某个场景下，
 * 2D 里没有"跨场景的实体列表"这种读法——要看得先选场景。所以本殿的屏风上
 * 只排场景台账：它是唯一能独立打开的入口，也是"哪座场景在响"的索引。</p>
 *
 * <p>每行随带未恢复告警角标（{@code unresolvedAlerts}），分页接口一次分组查询
 * 装配好，不必先开全局告警抽屉。状态字典放在<b>页面级</b>：场景状态是字符串枚举，
 * 列级字典只用于 0/1 这类稳定码，页面级才能让筛选值与渲染共用同一张表——
 * 筛选项写中文、行里也写中文，两处各维护一份迟早会不一致。</p>
 *
 * <p>5 行/页：中部是七根<b>纵向</b>柱图，高度与邮驿的四态柱图差不多，
 * 但表头多一列"版本"，实测 6 行会把最后一行压到分页条上。</p>
 */
export const TWIN_SCENE_PAGE: ScreenListPageSpec = {
  key: 'twin-scenes',
  title: '场景台账',
  listPath: '/twin/v1/scenes/page',
  detailPath: (id) => `/twin/v1/scenes/${id}`,
  permission: 'sys:twin:scene',
  idKey: 'id',
  keywordParam: 'keyword',
  searchPlaceholder: '搜索场景名 / 编码…',
  statusParam: 'status',
  statuses: [
    { value: '', label: '全部状态' },
    { value: 'published', label: '已发布' },
    { value: 'draft', label: '草稿' },
    { value: 'disabled', label: '已停用' },
  ],
  statusMap: TWIN_SCENE_STATUS,
  pageSize: 5,
  columns: [
    { key: 'name', label: '场景', width: '27%', emptyText: '未名场景' },
    { key: 'code', label: '编码', width: '21%' },
    { key: 'status', label: '状态', width: '10%', format: 'status' },
    { key: 'entityCount', label: '实体', width: '8%', align: 'right' },
    { key: 'unresolvedAlerts', label: '未恢复', width: '9%', align: 'right' },
    { key: 'version', label: '版本', width: '7%', align: 'right' },
    { key: 'updateTime', label: '更新', width: '18%', format: 'datetime' },
  ],
  detailFields: [
    { key: 'name', label: '场景' },
    { key: 'code', label: '编码' },
    { key: 'description', label: '描述', emptyText: '未填写' },
    { key: 'status', label: '状态', format: 'status' },
    { key: 'entityCount', label: '实体数' },
    { key: 'unresolvedAlerts', label: '未恢复告警' },
    { key: 'criticalAlerts', label: '其中严重' },
    { key: 'unackedAlerts', label: '待确认' },
    { key: 'version', label: '版本' },
    { key: 'createTime', label: '创建时间', format: 'datetime' },
    { key: 'updateTime', label: '更新时间', format: 'datetime' },
  ],
  titleKey: 'name',
};

/**
 * 围栏类型：与后端 {@code MapFence.fenceType} 一一对应。
 *
 * <p>圆形围栏多半是"以某个点为中心的一片"（门店辐射范围），多边形是"按街区划的
 * 一片"（配送区、考勤组）。两者在判定逻辑上没有区别，但运维看图时的直觉不同，
 * 所以用两种灯色分开。</p>
 */
export const MAP_FENCE_TYPE: Record<string, ScreenStatusStyle> = {
  CIRCLE: { label: '圆形', tone: 'good' },
  POLYGON: { label: '多边形', tone: 'flat' },
};

/**
 * 启用状态：键必须是字符串。
 *
 * <p>渲染层按 {@code String(value)} 查表，后端给的是数字 {@code 1}。
 * 键写成数字字面量（`1: {...}`）在 TS 里会静默变成字符串键，但在别的序列化
 * 路径上就不是了——统一写字符串是最省事的纪律（邮驿的已读/附件踩过这一脚）。</p>
 */
export const MAP_ENABLED_STATE: Record<string, ScreenStatusStyle> = {
  '1': { label: '启用', tone: 'good' },
  '0': { label: '停用', tone: 'flat' },
};

/**
 * 舆图司（MAP）围栏台账页（S7 / T7.6）。
 *
 * <p><b>选它当屏风页的理由。</b>舆图司的家底有三层：打点、围栏、解析缓存。
 * 打点跟着业务对象走（一张订单一个点，没有"点位列表"这种页面），解析缓存是
 * 内部加速用的中间表，都不该摆到屏风上；只有围栏是<b>人来划、人来改</b>的东西——
 * 划错了范围，打卡与配送会一起错，而且错得没有声音。</p>
 *
 * <p><b>两个坑写在配置里。</b>① 分页参数是 {@code page/size} 不是
 * {@code current/size}（见 {@link ScreenListPageSpec#pageParam}）——发错了服务端
 * 不报错，只是永远返回第 1 页；② 详情不配 {@code detailPath}：围栏详情里
 * 顶点是一串坐标，屏风上排不下，而且台账这一屏要回答的是"哪些围栏停了、
 * 谁在管哪片"，不是"这个多边形的第 7 个顶点在哪"。</p>
 */
export const MAP_FENCE_PAGE: ScreenListPageSpec = {
  key: 'fences',
  title: '围栏台账',
  listPath: '/map/v1/fence/page',
  permission: 'sys:map:fence:query',
  idKey: 'id',
  keywordParam: 'name',
  searchPlaceholder: '搜索围栏名…',
  statusParam: 'enabled',
  statuses: [
    { value: '', label: '全部状态' },
    { value: '1', label: '启用' },
    { value: '0', label: '停用' },
  ],
  statusMap: MAP_ENABLED_STATE,
  pageParam: 'page',
  sizeParam: 'size',
  /* 3 行/页：近七日调用量是横向柱图，七根柱子吃掉两行高度（与传信司同一笔账） */
  pageSize: 3,
  columns: [
    { key: 'name', label: '围栏', width: '27%' },
    { key: 'fenceType', label: '类型', width: '11%', format: 'status', statusMap: MAP_FENCE_TYPE },
    { key: 'bizType', label: '业务', width: '16%', emptyText: '通用' },
    { key: 'radiusMeters', label: '半径/米', width: '13%', align: 'right', emptyText: '多边形' },
    { key: 'enabled', label: '状态', width: '11%', format: 'status' },
    { key: 'updateTime', label: '更新时间', width: '22%', format: 'datetime' },
  ],
  detailFields: [
    { key: 'name', label: '围栏' },
    { key: 'fenceType', label: '类型', format: 'status', statusMap: MAP_FENCE_TYPE },
    { key: 'bizType', label: '业务类型', emptyText: '通用' },
    { key: 'bizId', label: '业务对象', emptyText: '—' },
    { key: 'centerLng', label: '圆心经度', emptyText: '多边形' },
    { key: 'centerLat', label: '圆心纬度', emptyText: '多边形' },
    { key: 'radiusMeters', label: '半径/米', emptyText: '多边形' },
    { key: 'coordType', label: '坐标系' },
    { key: 'enabled', label: '状态', format: 'status' },
    { key: 'remark', label: '备注' },
    { key: 'updateTime', label: '更新时间', format: 'datetime' },
  ],
  titleKey: 'name',
};

/**
 * 殿的连通状态：与后端 {@code HubHallState} 一一对应，前端只做展示。
 *
 * <p>「无凭据」单独一档而不是并进「未通」：前者要去要权限，后者要去查服务，
 * 混成一档会让值班的人先翻半小时日志才发现是自己没权限。</p>
 */
export const HUB_HALL_STATE: Record<string, ScreenStatusStyle> = {
  live: { label: '通畅', tone: 'good' },
  stale: { label: '陈旧', tone: 'warn' },
  degraded: { label: '未通', tone: 'bad' },
  denied: { label: '无凭据', tone: 'flat' },
};

/**
 * 数枢殿总控页（S5 / T5.1）：把所有在册各殿的概览摆成一张表。
 *
 * <p>为什么这张表值得单独一页：总控的价值不在"再多一块看板"，而在
 * <b>一眼看出哪座殿没数、为什么没数</b>。所以列只有四列——殿、主指标、状态、说明，
 * 说明列直接写"问询超时""无此殿凭据"，而不是让人点进每一座殿去猜。</p>
 *
 * <p>数据来自 {@code /monitor/overview/halls}（与 {@code /monitor/overview} 同一次聚合），
 * 分页与关键字都由服务端生效：前端把 {@code current/size/keyword} 原样发出去。</p>
 */
export const HUB_HALLS_PAGE: ScreenListPageSpec = {
  key: 'hall-health',
  title: '八方宫署',
  listPath: '/monitor/overview/halls',
  detailPath: (id) => `/monitor/overview/halls/${id}`,
  idKey: 'id',
  keywordParam: 'keyword',
  searchPlaceholder: '搜索殿名…',
  statusParam: 'state',
  statuses: [
    { value: '', label: '全部状态' },
    { value: 'live', label: '通畅' },
    { value: 'stale', label: '陈旧' },
    { value: 'degraded', label: '未通' },
    { value: 'denied', label: '无凭据' },
  ],
  statusMap: HUB_HALL_STATE,
  /* 6 行/页：屏风是 620px 高，KPI 条 + 环形图之后只剩约 230px，6 行刚好排满 */
  pageSize: 6,
  columns: [
    { key: 'name', label: '殿', width: '20%' },
    { key: 'headline', label: '主指标', width: '38%' },
    { key: 'state', label: '状态', width: '14%', format: 'status' },
    { key: 'note', label: '说明', width: '28%' },
  ],
  detailFields: [
    { key: 'name', label: '殿' },
    { key: 'state', label: '状态', format: 'status' },
    { key: 'subtitle', label: '口径' },
    { key: 'updatedLabel', label: '数据时刻' },
    { key: 'note', label: '说明' },
  ],
  lineColumns: [
    { key: 'no', label: '#', width: '8%' },
    { key: 'label', label: '指标', width: '62%' },
    { key: 'value', label: '数值', width: '30%', align: 'right' },
  ],
  lineSource: 'lines',
  titleKey: 'name',
};

/**
 * 消息角色：与 {@code agent_message.role} / {@code asst_message.role} 一一对应。
 *
 * <p>用"问 / 答"两个字而不是"用户 / 助手"：屏风上这是对话流水的第一列，
 * 一列宽 8% 的字位放不下三个字，而"问/答"在上下文里没有任何歧义。</p>
 */
export const AGENT_MESSAGE_ROLE: Record<string, ScreenStatusStyle> = {
  user: { label: '问', tone: 'flat' },
  assistant: { label: '答', tone: 'good' },
};

/**
 * 检索范围：与后端 {@code AgentConversationService.normalizeScope} 白名单
 * 及 2D 工作台 {@code SCOPE_OPTIONS} 一一对应（label 也照抄 2D，两边口径一致）。
 *
 * <p><b>scope 是逗号连接的多值字段</b>（'code,doc' 表示只翻代码与文档），
 * 整键查不到时渲染器会逐段翻译；空值（2D 里"全不选等价于全部"）走
 * emptyText「全部」。范围是"问什么"不是"好不好"，所以全部灰灯、没有好坏色。</p>
 */
export const AGENT_SCOPE: Record<string, ScreenStatusStyle> = {
  code: { label: '代码', tone: 'flat' },
  doc: { label: '文档', tone: 'flat' },
  sql: { label: '数据库', tone: 'flat' },
  config: { label: '配置', tone: 'flat' },
  git: { label: 'Git', tone: 'flat' },
  runtime: { label: '运行时', tone: 'flat' },
  file: { label: '业务文件', tone: 'flat' },
  archive: { label: '档案', tone: 'flat' },
  doc_page: { label: 'Wiki 文档', tone: 'flat' },
};

/**
 * 智囊院（AGENT 问策台）会话台账页（S7 / T7.8）。
 *
 * <p><b>这一屏讲什么。</b>问策台是"问过什么、答了什么"的地方：列表按更新时间排，
 * 点开一条会话就是<b>整段对话流水</b>（{@code /conversation/{id}/messages} 返回数组），
 * 一问一答逐行读。这是本坊的"对话（贴脸模式）"——这类内容必须在近处读，
 * 站远了连角色列都看不清。</p>
 *
 * <p><b>为什么要 {@code detailList}。</b>消息接口返回的是<b>数组</b>，不是对象；
 * 按普通详情读字段会读到一堆 undefined，屏风上只剩标题和一个空框，而且不报错。
 * 配了 {@code detailList} 之后，数组被当成流水逐行画，行数还会出现在探针里
 * （{@code detail.flow}），e2e 能据此断言"真的取到了对话"。</p>
 *
 * <p><b>不配状态筛选。</b>{@code agent_conversation} 没有 status 字段，
 * 会话是否还在用只能看更新时间；硬造一个"活跃/沉寂"筛选等于前端自定口径。</p>
 */
export const AGENT_CONVERSATION_PAGE: ScreenListPageSpec = {
  key: 'agent-conversations',
  title: '问策会话',
  listPath: '/agent/v1/conversation/page',
  detailPath: (id) => `/agent/v1/conversation/${id}/messages`,
  permission: 'sys:agent:chat',
  idKey: 'id',
  /* 4 行/页：四张牌 + 一根七柱图吃掉屏风上半，表体只剩 4 行的高度 */
  pageSize: 4,
  columns: [
    { key: 'title', label: '会话', width: '42%', emptyText: '未命名会话' },
    {
      key: 'scope',
      label: '检索范围',
      width: '18%',
      format: 'status',
      statusMap: AGENT_SCOPE,
      emptyText: '全部',
    },
    { key: 'createTime', label: '开于', width: '20%', format: 'datetime' },
    { key: 'updateTime', label: '最后一句', width: '20%', format: 'datetime' },
  ],
  detailFields: [
    { key: 'title', label: '会话', emptyText: '未命名会话' },
    {
      key: 'scope',
      label: '检索范围',
      format: 'status',
      statusMap: AGENT_SCOPE,
      emptyText: '全部',
    },
    { key: 'createTime', label: '开于', format: 'datetime' },
    { key: 'updateTime', label: '最后一句', format: 'datetime' },
  ],
  detailList: {
    label: '对话',
    emptyText: '这条会话还没有消息',
    columns: [
      { key: 'role', label: '角色', width: '10%', format: 'status', statusMap: AGENT_MESSAGE_ROLE },
      { key: 'content', label: '内容', width: '68%', emptyText: '（空）' },
      { key: 'createTime', label: '时间', width: '22%', format: 'datetime' },
    ],
  },
  titleKey: 'title',
};

/**
 * 谋士状态：与后端 {@code AsstDefinition.status} 一一对应（draft → published ⇄ disabled）。
 *
 * <p>与观星台的场景状态同一套灯色口径：草稿灰（还没生效）、已发布绿、
 * 已停用黄（主动停的，不是坏）。<b>草稿在会话里选不到</b>，这是助手侧最典型的
 * 静默失败——名册上看着填得好好的，用户点开却发现没有可用的谋士。</p>
 */
export const ASST_STATUS: Record<string, ScreenStatusStyle> = {
  draft: { label: '草稿', tone: 'flat' },
  published: { label: '已发布', tone: 'good' },
  disabled: { label: '已停用', tone: 'warn' },
};

/**
 * 智囊院（ASSISTANT 谋士堂）名册页（S7 / T7.8）。
 *
 * <p><b>为什么这页挂在问策台的屏上。</b>智囊院是 agent（问策）与 assistant（谋士）
 * 两司共用的院子，城内只有一座殿、一块屏。主殿的概览把"谋士名册"作为第二个入口
 * 下发，权限码用助手侧自己的 `sys:assistant:define`——没这枚权限的人看到的是
 * 一个禁用标签，而不是一个点下去报 403 的按钮。</p>
 *
 * <p><b>系统提示词不进详情。</b>它是一个可能几百字的中文段落，塞进 kv 网格会把
 * 整个详情页顶成一张长文；屏风上要看的是"这位谋士是谁、能查什么、发布了没有"。
 * 提示词要改去 2D 后台改，那里有编辑器。</p>
 */
export const ASST_DEFINITION_PAGE: ScreenListPageSpec = {
  key: 'asst-definitions',
  title: '谋士名册',
  listPath: '/assistant/v1/definitions/page',
  detailPath: (id) => `/assistant/v1/definitions/${id}`,
  permission: 'sys:assistant:define',
  idKey: 'id',
  keywordParam: 'keyword',
  searchPlaceholder: '搜索名号 / 编码…',
  statusParam: 'status',
  statuses: [
    { value: '', label: '全部状态' },
    { value: 'published', label: '已发布' },
    { value: 'draft', label: '草稿' },
    { value: 'disabled', label: '已停用' },
  ],
  statusMap: ASST_STATUS,
  pageSize: 5,
  columns: [
    { key: 'name', label: '谋士', width: '26%' },
    { key: 'code', label: '编码', width: '24%' },
    { key: 'status', label: '状态', width: '14%', format: 'status' },
    { key: 'knowledgeScope', label: '知识范围', width: '20%', emptyText: '全部' },
    { key: 'updateTime', label: '更新', width: '16%', format: 'datetime' },
  ],
  detailFields: [
    { key: 'name', label: '名号' },
    { key: 'code', label: '编码' },
    { key: 'status', label: '状态', format: 'status' },
    { key: 'description', label: '简介', emptyText: '（未写简介）' },
    { key: 'knowledgeScope', label: '知识范围', emptyText: '全部' },
    { key: 'createdBy', label: '创建人' },
    { key: 'createTime', label: '创建于', format: 'datetime' },
    { key: 'updateTime', label: '更新于', format: 'datetime' },
  ],
  titleKey: 'name',
};

/**
 * 档案条目状态：与后端 {@code ArchiveConstants.ITEM_STATUS_*} 一一对应。
 *
 * <p>键必须是<b>字符串</b>：渲染层 {@code String(value)} 查表，写数字键会静默
 * 查不到、那一列永远显示裸的 "0"（0/1 字典键的老坑）。销毁走黄不用红：
 * 它是登记在册的主动动作，不是坏账。</p>
 */
export const ARCHIVE_ITEM_STATUS: Record<string, ScreenStatusStyle> = {
  '0': { label: '待整理', tone: 'flat' },
  '1': { label: '已归档', tone: 'good' },
  '2': { label: '已销毁', tone: 'warn' },
};

/**
 * 密级：与后端 {@code ArchiveConstants.SECURITY_*} 一一对应。
 *
 * <p>密级是"能不能读"不是"好不好"，三档都不用红：公开与内部灰灯，
 * 秘密黄灯（扫一眼知道这行要额外的凭据，仅此而已——概览牌面上不报密级分布，
 * 但台账行上的单条密级本来就在 2D 列表里可见，口径一致）。</p>
 */
export const ARCHIVE_SECURITY: Record<string, ScreenStatusStyle> = {
  '1': { label: '公开', tone: 'flat' },
  '2': { label: '内部', tone: 'flat' },
  '3': { label: '秘密', tone: 'warn' },
};

/**
 * 附件角色：与 {@code archive_file.file_role} 一一对应（字符串枚举）。
 */
export const ARCHIVE_FILE_ROLE: Record<string, ScreenStatusStyle> = {
  ORIGINAL: { label: '原件', tone: 'flat' },
  ATTACHMENT: { label: '附件', tone: 'flat' },
  SNAPSHOT: { label: '快照', tone: 'flat' },
};

/**
 * 文库（ARCHIVE 归档司）归档台账页（S7 / T7.9，外城九处收官一处）。
 *
 * <p><b>这一屏讲什么。</b>文库只有一张真实账：条目台账。门类树与规则是配置、
 * 同步是运维动作，都不挂到城内屏风上——单入口与观星台同一理由。</p>
 *
 * <p><b>详情是三层嵌套的对象。</b>{@code /item/{id}} 返回
 * {@code {item, files, sourceStatus}}：条目本体在 {@code item.*} 下（detailFields
 * 用 {@code a.b} 嵌套键读），附件在 {@code files} 数组里（{@code lineSource: 'files'}
 * 画成"原件与附件"小节，{@code fileSize} 走 size 口径）。三层各归各位，
 * 屏风上既能读条目又能看清附件齐不齐。</p>
 *
 * <p><b>不配 year 筛选。</b>渲染器只有关键字与状态两个控件；按年筛是台账页
 * 的锦上添花，硬造第三种控件不如让 2D 后台去做。</p>
 */
export const ARCHIVE_ITEM_PAGE: ScreenListPageSpec = {
  key: 'archive-items',
  title: '归档台账',
  listPath: '/archive/v1/item/page',
  detailPath: (id) => `/archive/v1/item/${id}`,
  permission: 'sys:archive:item:list',
  idKey: 'id',
  keywordParam: 'keyword',
  searchPlaceholder: '搜索档号 / 标题…',
  statusParam: 'itemStatus',
  statuses: [
    { value: '', label: '全部状态' },
    { value: '0', label: '待整理' },
    { value: '1', label: '已归档' },
    { value: '2', label: '已销毁' },
  ],
  statusMap: ARCHIVE_ITEM_STATUS,
  pageSize: 5,
  columns: [
    { key: 'archiveNo', label: '档号', width: '24%', emptyText: '未编档号' },
    { key: 'title', label: '题名', width: '34%', emptyText: '未名条目' },
    { key: 'year', label: '年度', width: '8%', align: 'right' },
    {
      key: 'securityLevel',
      label: '密级',
      width: '10%',
      format: 'status',
      statusMap: ARCHIVE_SECURITY,
    },
    { key: 'itemStatus', label: '状态', width: '12%', format: 'status' },
    { key: 'archivedAt', label: '归档于', width: '12%', format: 'datetime' },
  ],
  detailFields: [
    { key: 'item.archiveNo', label: '档号', emptyText: '未编档号' },
    { key: 'item.title', label: '题名', emptyText: '未名条目' },
    { key: 'item.itemStatus', label: '状态', format: 'status' },
    { key: 'item.securityLevel', label: '密级', format: 'status', statusMap: ARCHIVE_SECURITY },
    { key: 'item.categoryPath', label: '门类', emptyText: '未分类' },
    { key: 'item.year', label: '年度' },
    { key: 'item.retentionYears', label: '保管期限', format: 'count' },
    { key: 'item.sourceType', label: '来源', emptyText: '手工录入' },
    { key: 'item.summary', label: '摘要', emptyText: '（未写摘要）' },
    { key: 'item.finishedAt', label: '业务办结', format: 'datetime', emptyText: '—' },
    { key: 'item.archivedAt', label: '归档于', format: 'datetime', emptyText: '—' },
  ],
  lineSource: 'files',
  lineColumns: [
    { key: 'originalName', label: '附件', width: '44%', emptyText: '未名文件' },
    {
      key: 'fileRole',
      label: '角色',
      width: '14%',
      format: 'status',
      statusMap: ARCHIVE_FILE_ROLE,
    },
    { key: 'fileSize', label: '大小', width: '14%', format: 'size', align: 'right' },
    { key: 'contentType', label: '类型', width: '28%', emptyText: '未知' },
  ],
  titleKey: 'item.title',
};

/**
 * 屏风页登记表：key = 概览 `links[].key`。
 *
 * <p>概览没下发（或概览整个 403）时，这份表就是唯一入口——屏风页不依赖概览活着，
 * 只是少了 KPI 与图表那一层。</p>
 */
export const SCREEN_PAGES: Record<string, ScreenListPageSpec> = {
  [PURCHASE_ORDER_PAGE.key]: PURCHASE_ORDER_PAGE,
  [STOCK_BATCH_PAGE.key]: STOCK_BATCH_PAGE,
  [HUB_HALLS_PAGE.key]: HUB_HALLS_PAGE,
  [LOGIN_HISTORY_PAGE.key]: LOGIN_HISTORY_PAGE,
  [PAY_ORDER_PAGE.key]: PAY_ORDER_PAGE,
  [FILE_ASSET_PAGE.key]: FILE_ASSET_PAGE,
  [JOB_INFO_PAGE.key]: JOB_INFO_PAGE,
  [PROCESS_INSTANCE_PAGE.key]: PROCESS_INSTANCE_PAGE,
  [FORM_DEFINITION_PAGE.key]: FORM_DEFINITION_PAGE,
  [MESSAGE_RECORD_PAGE.key]: MESSAGE_RECORD_PAGE,
  [AUDIT_LOG_PAGE.key]: AUDIT_LOG_PAGE,
  [WORK_ORDER_PAGE.key]: WORK_ORDER_PAGE,
  [WORK_ORDER_TASK_PAGE.key]: WORK_ORDER_TASK_PAGE,
  [PRODUCTION_REPORT_PAGE.key]: PRODUCTION_REPORT_PAGE,
  [ATTENDANCE_DAILY_PAGE.key]: ATTENDANCE_DAILY_PAGE,
  [CUSTOMER_PAGE.key]: CUSTOMER_PAGE,
  [DEVICE_PAGE.key]: DEVICE_PAGE,
  [COURSE_PAGE.key]: COURSE_PAGE,
  [PART_PAGE.key]: PART_PAGE,
  [CONTRACT_PAGE.key]: CONTRACT_PAGE,
  [MEMBER_PAGE.key]: MEMBER_PAGE,
  [PROJECT_PAGE.key]: PROJECT_PAGE,
  [SPACE_PAGE.key]: SPACE_PAGE,
  [ORDER_PAGE.key]: ORDER_PAGE,
  [SONG_PAGE.key]: SONG_PAGE,
  [ARCHIVE_ITEM_PAGE.key]: ARCHIVE_ITEM_PAGE,
};
