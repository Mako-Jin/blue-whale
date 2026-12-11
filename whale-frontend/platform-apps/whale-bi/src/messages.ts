// 鲸眼 BI 文案集中出口：组件与接口层只允许从这里取文案，禁止散落魔法字符串。
//
// M0 只有中文（平台其余子应用接 i18n 前同样是单语起步）；后续接
// @bluewhale/whale-common-i18n 时，按本文件的 key 直接平移为 dictionary。

/** 静态文案 */
export const messages = {
  // 外壳
  appTitle: '鲸眼 BI',
  navDatasource: '数据源',
  navDataset: '数据集',
  unknownError: '请求失败，请稍后重试',

  // 通用
  commonCreate: '新建',
  commonEdit: '编辑',
  commonDelete: '删除',
  commonSave: '保存',
  commonCancel: '取消',
  commonRefresh: '刷新',
  commonActions: '操作',
  commonStatus: '状态',
  commonUpdateTime: '更新时间',
  commonCode: '编码',
  commonName: '名称',
  commonDescription: '描述',
  commonEmpty: '暂无数据',
  commonYes: '是',
  commonNo: '否',
  commonLoadFailed: '数据加载失败',

  // 状态
  statusEnabled: '启用',
  statusDisabled: '停用',

  // 数据源
  dsTitle: '数据源',
  dsIntro: 'BI 以只读账号直连业务库/视图；密码加密存储，接口只返回是否已设置。',
  dsCreate: '新建数据源',
  dsEdit: '编辑数据源',
  dsSearchPlaceholder: '按编码/名称搜索',
  dsColumnDialect: '方言',
  dsColumnHost: '主机',
  dsColumnDatabase: '库',
  dsFormType: '类型',
  dsFormDialect: '方言',
  dsFormHost: '主机',
  dsFormPort: '端口',
  dsFormDatabase: '库名',
  dsFormUsername: '用户名',
  dsFormPassword: '密码',
  dsFormPasswordKeep: '留空表示不修改',
  dsTest: '测试连接',
  dsTestFailedGeneric: '连接失败',
  dsSaved: '数据源已保存',
  dsDeleted: '数据源已删除',
  dsLoadFailed: '数据源加载失败',

  // 数据集
  dtTitle: '数据集',
  dtIntro: 'SQL 只允许单条 SELECT；查询编译时由后端强制注入租户条件。',
  dtCreate: '新建数据集',
  dtEdit: '编辑数据集',
  dtSearchPlaceholder: '按编码/名称搜索',
  dtColumnDatasource: '数据源',
  dtFormDatasource: '数据源',
  dtFormDatasourcePlaceholder: '请选择数据源',
  dtFormSql: 'SQL',
  dtFormSqlPlaceholder: 'select tenant_id, month, amount from v_erp_bi_sales',
  dtFormTenantColumn: '租户列',
  dtFormScope: '范围类型',
  dtScopeTenant: '仅本租户（TENANT）',
  dtScopeAll: '全部租户（ALL）',
  dtValidate: '校验 SQL',
  dtValidateFailed: 'SQL 校验未通过',
  dtFields: '字段',
  dtPreview: '预览',
  dtDetailTitle: '数据集详情',
  dtTabFields: '字段',
  dtTabPreview: '预览',
  dtFieldName: '字段',
  dtFieldLabel: '显示名',
  dtFieldType: '类型',
  dtFieldRole: '角色',
  dtRoleDimension: '维度',
  dtRoleMeasure: '度量',
  dtNoFields: '未识别到字段',
  dtPreviewEmpty: '没有可预览的数据',
  dtPreviewTotal: '总行数',
  dtPreviewCost: '耗时',
  dtPreviewCached: '缓存命中',
  dtSaved: '数据集已保存',
  dtDeleted: '数据集已删除',
  dtLoadFailed: '数据集加载失败',
  dtDatasourceLoadFailed: '数据源列表加载失败，无法选择数据源',
} as const;

/** 带参数的文案（模板拼接不进静态表，避免调用方手搓字符串） */
export const format = {
  required: (label: string): string => `请填写${label}`,
  totalRecords: (count: number): string => `共 ${count} 条`,
  dsOption: (name: string, code: string): string => `${name}（${code}）`,
  dsDeleteConfirm: (name: string): string => `确认删除数据源「${name}」？引用它的数据集将不可用。`,
  dsTestOk: (costMs?: number | null): string =>
    costMs === null || costMs === undefined ? '连接成功' : `连接成功（${costMs} ms）`,
  dsTestFailed: (reason: string): string => `连接失败：${reason}`,
  dtDeleteConfirm: (name: string): string => `确认删除数据集「${name}」？引用它的图表将失效。`,
  dtValidateOk: (fieldCount: number): string => `SQL 校验通过，识别到 ${fieldCount} 个字段`,
  previewLimit: (count: number): string => `最多展示前 ${count} 行`,
} as const;
