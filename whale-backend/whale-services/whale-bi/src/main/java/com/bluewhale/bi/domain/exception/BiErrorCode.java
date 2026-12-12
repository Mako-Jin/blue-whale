package com.bluewhale.bi.domain.exception;

import com.bluewhale.common.core.exception.BizException;

import java.util.Map;

/**
 * BI 服务业务错误码（HTTP 状态由全局异常处理器映射，业务码随响应体返回）。
 *
 * <p>段位约定：{@code 430xx} 全部为 BI 自有错误码，从 43001 起顺序分配；
 * {@code 43013} 表示「非平台租户越权访问数据源」的 403 语义。</p>
 *
 * @author BlueWhale
 */
public final class BiErrorCode {

    /** 数据源不存在或已删除 */
    public static final int DATASOURCE_NOT_FOUND = 43001;

    /** 数据源编码已存在 */
    public static final int DATASOURCE_CODE_CONFLICT = 43002;

    /** 数据源仍被数据集引用，禁止删除 */
    public static final int DATASOURCE_IN_USE = 43003;

    /** 数据源连接失败 */
    public static final int DATASOURCE_CONNECT_FAILED = 43004;

    /** 数据源主机不在白名单内或属于受限网段 */
    public static final int DATASOURCE_HOST_FORBIDDEN = 43005;

    /** 未配置数据源密码加密主密钥 */
    public static final int SECRET_KEY_MISSING = 43006;

    /** 数据源密码解密失败 */
    public static final int SECRET_DECRYPT_FAILED = 43007;

    /** 数据集不存在或已删除 */
    public static final int DATASET_NOT_FOUND = 43008;

    /** 数据集编码已存在 */
    public static final int DATASET_CODE_CONFLICT = 43009;

    /** 数据集 SQL 语法不合法或无法解析 */
    public static final int SQL_INVALID = 43010;

    /** 数据集 SQL 命中白名单禁止项（非 SELECT / 多语句 / 危险函数 / 顶层排序分页等） */
    public static final int SQL_FORBIDDEN = 43011;

    /** 数据集 SQL 结果列缺少租户列 */
    public static final int SQL_TENANT_COLUMN_MISSING = 43012;

    /** 数据源为平台级配置，仅平台租户可维护（403 语义） */
    public static final int PLATFORM_TENANT_ONLY = 43013;

    /** 数据源配置非法（端口越界 / 库名非法 / 方言不支持等） */
    public static final int DATASOURCE_CONFIG_INVALID = 43014;

    /** 查询执行失败 */
    public static final int QUERY_FAILED = 43015;

    /** 新建数据源必须提供密码 */
    public static final int DATASOURCE_PASSWORD_REQUIRED = 43016;

    /** 数据集取数模式暂不支持 */
    public static final int SOURCE_MODE_UNSUPPORTED = 43017;

    /** 数据集数据范围暂不支持 */
    public static final int SCOPE_TYPE_UNSUPPORTED = 43018;

    /** 数据源密码加密失败 */
    public static final int SECRET_ENCRYPT_FAILED = 43019;

    /** 图表不存在或已删除 */
    public static final int CHART_NOT_FOUND = 43020;

    /** 图表编码已存在 */
    public static final int CHART_CODE_CONFLICT = 43021;

    /** 图表类型不受支持 */
    public static final int CHART_TYPE_UNSUPPORTED = 43022;

    /** 图表槽位配置非法（维度/度量数量、字段重复等） */
    public static final int CHART_SLOT_INVALID = 43023;

    /** 图表引用的数据集字段不存在 */
    public static final int CHART_FIELD_NOT_FOUND = 43024;

    /** 聚合函数不受支持或与字段类型不匹配 */
    public static final int CHART_AGG_UNSUPPORTED = 43025;

    /** TOP N 取值越界 */
    public static final int CHART_TOP_N_INVALID = 43026;

    /** 排序字段不在已选槽位内 */
    public static final int CHART_SORT_INVALID = 43027;

    /** 过滤条件非法 */
    public static final int CHART_FILTER_INVALID = 43028;

    /** 样式配置非法 */
    public static final int CHART_STYLE_INVALID = 43029;

    /** 数据集仍被图表引用，禁止删除 */
    public static final int DATASET_IN_USE = 43030;

    /** 数据集租户列非法 */
    public static final int DATASET_TENANT_COLUMN_INVALID = 43031;

    /** 大屏不存在或已删除 */
    public static final int DASHBOARD_NOT_FOUND = 43032;

    /** 大屏编码已存在 */
    public static final int DASHBOARD_CODE_CONFLICT = 43033;

    /** 大屏布局非法（组件数量/坐标/类型/样式越界） */
    public static final int DASHBOARD_LAYOUT_INVALID = 43034;

    /** 大屏已被他人修改（行版本号不一致） */
    public static final int DASHBOARD_VERSION_CONFLICT = 43035;

    /** 大屏尚未发布 */
    public static final int DASHBOARD_NOT_PUBLISHED = 43036;

    /** 大屏发布版本不存在 */
    public static final int DASHBOARD_VERSION_NOT_FOUND = 43037;

    /** 大屏引用的图表不存在或已停用 */
    public static final int DASHBOARD_CHART_MISSING = 43038;

    /** 分享配置不存在或已删除 */
    public static final int SHARE_NOT_FOUND = 43039;

    /** 分享编码已存在 */
    public static final int SHARE_CODE_CONFLICT = 43040;

    /** 分享配置非法（匿名三项不齐 / 域名白名单格式错误等） */
    public static final int SHARE_CONFIG_INVALID = 43041;

    /** 分享已撤销 */
    public static final int SHARE_REVOKED = 43042;

    /** 分享已过期 */
    public static final int SHARE_EXPIRED = 43043;

    /** 该分享未开启匿名嵌入 */
    public static final int SHARE_ANONYMOUS_DISABLED = 43044;

    /** 嵌入来源域名不在白名单内 */
    public static final int SHARE_DOMAIN_FORBIDDEN = 43045;

    /** 票据无效或已被使用 */
    public static final int TICKET_INVALID = 43046;

    /** 票据已过期 */
    public static final int TICKET_EXPIRED = 43047;

    /** 票据 / nonce 存储不可用（Redis 异常，失败关闭） */
    public static final int TICKET_STORE_UNAVAILABLE = 43048;

    /** 开放应用不存在或已删除 */
    public static final int OPEN_APP_NOT_FOUND = 43049;

    /** AppKey 已存在 */
    public static final int OPEN_APP_KEY_CONFLICT = 43050;

    /** 开放应用已停用 */
    public static final int OPEN_APP_DISABLED = 43051;

    /** 开放 API 缺少签名头 */
    public static final int OPEN_API_SIGNATURE_MISSING = 43052;

    /** 开放 API 签名不合法 */
    public static final int OPEN_API_SIGNATURE_INVALID = 43053;

    /** 开放 API 时间戳超出允许窗口 */
    public static final int OPEN_API_TIMESTAMP_INVALID = 43054;

    /** 开放 API nonce 重复（重放） */
    public static final int OPEN_API_NONCE_REPLAYED = 43055;

    /** 开放 API 超出限流 */
    public static final int OPEN_API_RATE_LIMITED = 43056;

    /** 数据集不在开放应用的访问白名单内 */
    public static final int OPEN_API_DATASET_FORBIDDEN = 43057;

    /** 开放应用配置非法（max_scope / 限流 / 白名单格式） */
    public static final int OPEN_APP_CONFIG_INVALID = 43058;

    /** 分享配置已被他人修改（行版本号不一致） */
    public static final int SHARE_VERSION_CONFLICT = 43059;

    /** 开放应用已被他人修改（行版本号不一致） */
    public static final int OPEN_APP_VERSION_CONFLICT = 43060;

    /** 匿名嵌入签名不合法 */
    public static final int SHARE_SIGNATURE_INVALID = 43061;

    /** 匿名嵌入签名已过期 */
    public static final int SHARE_SIGNATURE_EXPIRED = 43062;

    /** 匿名嵌入 nonce 重复（重放） */
    public static final int SHARE_NONCE_REPLAYED = 43063;

    /** 数据集数据范围超出开放应用授权范围 */
    public static final int OPEN_API_SCOPE_FORBIDDEN = 43064;

    /** 主题不存在或已删除 */
    public static final int THEME_NOT_FOUND = 43065;

    /** 主题编码已存在 */
    public static final int THEME_CODE_CONFLICT = 43066;

    /** 主题配置非法（token 不是 JSON 对象 / 默认主题不可停用等） */
    public static final int THEME_CONFIG_INVALID = 43067;

    /** 主题已被他人修改（行版本号不一致） */
    public static final int THEME_VERSION_CONFLICT = 43068;

    /** 主题仍被大屏引用，禁止删除 */
    public static final int THEME_IN_USE = 43069;

    /** 目录不存在或已删除 */
    public static final int FOLDER_NOT_FOUND = 43070;

    /** 目录编码已存在 */
    public static final int FOLDER_CODE_CONFLICT = 43071;

    /** 目录配置非法（父目录非法 / 形成环） */
    public static final int FOLDER_CONFIG_INVALID = 43072;

    /** 目录已被他人修改（行版本号不一致） */
    public static final int FOLDER_VERSION_CONFLICT = 43073;

    /** 目录仍被大屏引用，禁止删除 */
    public static final int FOLDER_IN_USE = 43074;

    /** 目录下仍有子目录，禁止删除 */
    public static final int FOLDER_HAS_CHILDREN = 43075;

    /** 抽取任务不存在或已删除 */
    public static final int EXTRACT_TASK_NOT_FOUND = 43076;

    /** 该数据集已存在抽取任务 */
    public static final int EXTRACT_TASK_EXISTS = 43077;

    /** 数据集不是 EXTRACT 取数模式，不能创建抽取任务 */
    public static final int EXTRACT_DATASET_REQUIRED = 43078;

    /** 增量水位字段非法（不存在于数据集字段 / 与租户列相同） */
    public static final int EXTRACT_WATERMARK_FIELD_INVALID = 43079;

    /** 抽取字段非法（列名不是合法标识符或数据集无字段） */
    public static final int EXTRACT_FIELD_INVALID = 43080;

    /** 抽取运行失败 */
    public static final int EXTRACT_RUN_FAILED = 43081;

    /** 抽取宽表名非法或不属于 BI 服务端创建 */
    public static final int EXTRACT_TABLE_INVALID = 43082;

    /** 水位未推进（同一水位行数超过批量上限） */
    public static final int EXTRACT_WATERMARK_STALLED = 43083;

    /** 抽取对账不一致 */
    public static final int EXTRACT_CHECK_MISMATCH = 43084;

    /** 预聚合定义不存在或已删除 */
    public static final int PRE_AGGREGATE_NOT_FOUND = 43085;

    /** 预聚合编码已存在 */
    public static final int PRE_AGGREGATE_CODE_CONFLICT = 43086;

    /** 预聚合维度非法（不在数据集字段内 / 为空） */
    public static final int PRE_AGGREGATE_DIMENSION_INVALID = 43087;

    /** 预聚合度量非法（不在数据集字段内 / 聚合不可二次汇总） */
    public static final int PRE_AGGREGATE_MEASURE_INVALID = 43088;

    /** 预聚合刷新失败 */
    public static final int PRE_AGGREGATE_REFRESH_FAILED = 43089;

    /** 预聚合汇总表名非法或不属于 BI 服务端创建 */
    public static final int PRE_AGGREGATE_TABLE_INVALID = 43090;

    /** 预聚合调度表达式非法 */
    public static final int PRE_AGGREGATE_CRON_INVALID = 43091;

    /** 订阅不存在或已删除 */
    public static final int SUBSCRIPTION_NOT_FOUND = 43092;

    /** 订阅名称已存在 */
    public static final int SUBSCRIPTION_NAME_CONFLICT = 43093;

    /** 订阅目标非法（图表/大屏二选一且必须存在） */
    public static final int SUBSCRIPTION_TARGET_INVALID = 43094;

    /** 订阅推送表达式非法 */
    public static final int SUBSCRIPTION_CRON_INVALID = 43095;

    /** 订阅渠道非法（仅支持 INAPP / EMAIL / SMS / IM） */
    public static final int SUBSCRIPTION_CHANNEL_INVALID = 43096;

    /** 订阅接收人非法（为空或用户ID非法） */
    public static final int SUBSCRIPTION_RECIPIENT_INVALID = 43097;

    /** 订阅推送失败 */
    public static final int SUBSCRIPTION_SEND_FAILED = 43098;

    /** 集成未配置（消息/文件服务地址为空，功能按失败关闭） */
    public static final int INTEGRATION_DISABLED = 43099;

    /** 导出任务不存在或已删除 */
    public static final int EXPORT_TASK_NOT_FOUND = 43100;

    /** 导出格式不支持（当前仅 CSV） */
    public static final int EXPORT_FORMAT_UNSUPPORTED = 43101;

    /** 导出目标非法（图表/数据集二选一且必须存在） */
    public static final int EXPORT_TARGET_INVALID = 43102;

    /** 导出执行失败 */
    public static final int EXPORT_RUN_FAILED = 43103;

    /** 导出文件读写失败（whale-file 不可用或响应异常） */
    public static final int EXPORT_FILE_FAILED = 43104;

    /** SELF/DEPT 范围必须声明范围列 */
    public static final int SCOPE_COLUMN_REQUIRED = 43105;

    /** 范围列不是合法标识符 */
    public static final int SCOPE_COLUMN_INVALID = 43106;

    /** 数据集结果列不包含所声明的范围列 */
    public static final int SCOPE_COLUMN_MISSING = 43107;

    /** 数据范围解析失败（auth 不可用，失败关闭） */
    public static final int SCOPE_RESOLVE_FAILED = 43108;

    /** 行级范围取数缺少登录用户身份（定时任务 / 开放 API / 匿名嵌入） */
    public static final int SCOPE_IDENTITY_MISSING = 43109;

    /** 行级范围数据集不支持预聚合 */
    public static final int PRE_AGGREGATE_SCOPE_UNSUPPORTED = 43110;

    /** CUSTOM 范围映射不存在或已删除 */
    public static final int SCOPE_MEMBER_NOT_FOUND = 43111;

    /** 同一数据集下「主体 + 范围值」映射已存在 */
    public static final int SCOPE_MEMBER_DUPLICATE = 43112;

    /** 范围映射配置非法（主体类型 / 主体 ID / 范围值） */
    public static final int SCOPE_MEMBER_INVALID = 43113;

    /** 数据集范围类型不是 CUSTOM，不能维护映射 */
    public static final int SCOPE_DATASET_NOT_CUSTOM = 43114;

    /** 错误码与默认提示语 */
    private static final Map<Integer, String> MESSAGES = Map.ofEntries(
            Map.entry(DATASOURCE_NOT_FOUND, "数据源不存在或已删除"),
            Map.entry(DATASOURCE_CODE_CONFLICT, "数据源编码已存在"),
            Map.entry(DATASOURCE_IN_USE, "数据源仍被数据集引用，请先删除相关数据集"),
            Map.entry(DATASOURCE_CONNECT_FAILED, "数据源连接失败"),
            Map.entry(DATASOURCE_HOST_FORBIDDEN, "数据源主机不在允许名单内"),
            Map.entry(SECRET_KEY_MISSING, "未配置数据源密码加密密钥 whale.bi.security.secret-key（Base64 32 字节）"),
            Map.entry(SECRET_DECRYPT_FAILED, "数据源密码解密失败，请检查加密密钥是否与保存时一致"),
            Map.entry(DATASET_NOT_FOUND, "数据集不存在或已删除"),
            Map.entry(DATASET_CODE_CONFLICT, "数据集编码已存在"),
            Map.entry(SQL_INVALID, "数据集 SQL 无法解析，请检查语法"),
            Map.entry(SQL_FORBIDDEN, "数据集 SQL 命中安全限制"),
            Map.entry(SQL_TENANT_COLUMN_MISSING, "数据集 SQL 结果必须包含租户列"),
            Map.entry(PLATFORM_TENANT_ONLY, "数据源是平台级配置，仅平台租户可维护"),
            Map.entry(DATASOURCE_CONFIG_INVALID, "数据源配置非法"),
            Map.entry(QUERY_FAILED, "查询执行失败"),
            Map.entry(DATASOURCE_PASSWORD_REQUIRED, "新建数据源必须提供密码"),
            Map.entry(SOURCE_MODE_UNSUPPORTED, "M0 仅支持 DIRECT 直连取数，抽取模式将在后续版本开放"),
            Map.entry(SCOPE_TYPE_UNSUPPORTED, "数据集数据范围仅支持 TENANT/ALL/SELF/DEPT/CUSTOM"),
            Map.entry(SECRET_ENCRYPT_FAILED, "数据源密码加密失败"),
            Map.entry(CHART_NOT_FOUND, "图表不存在或已删除"),
            Map.entry(CHART_CODE_CONFLICT, "图表编码已存在"),
            Map.entry(CHART_TYPE_UNSUPPORTED, "图表类型不受支持"),
            Map.entry(CHART_SLOT_INVALID, "图表槽位配置非法"),
            Map.entry(CHART_FIELD_NOT_FOUND, "图表引用的数据集字段不存在"),
            Map.entry(CHART_AGG_UNSUPPORTED, "聚合函数不受支持或与字段类型不匹配"),
            Map.entry(CHART_TOP_N_INVALID, "TOP N 取值必须在 1-1000 之间"),
            Map.entry(CHART_SORT_INVALID, "排序字段必须来自已选维度或度量"),
            Map.entry(CHART_FILTER_INVALID, "图表过滤条件非法"),
            Map.entry(CHART_STYLE_INVALID, "图表样式配置非法"),
            Map.entry(DATASET_IN_USE, "数据集仍被图表引用，请先删除相关图表"),
            Map.entry(DATASET_TENANT_COLUMN_INVALID, "数据集租户列非法，请重新保存数据集"),
            Map.entry(DASHBOARD_NOT_FOUND, "大屏不存在或已删除"),
            Map.entry(DASHBOARD_CODE_CONFLICT, "大屏编码已存在"),
            Map.entry(DASHBOARD_LAYOUT_INVALID, "大屏布局配置非法"),
            Map.entry(DASHBOARD_VERSION_CONFLICT, "大屏已被他人修改，请刷新后重试"),
            Map.entry(DASHBOARD_NOT_PUBLISHED, "大屏尚未发布，暂不可查看"),
            Map.entry(DASHBOARD_VERSION_NOT_FOUND, "大屏发布版本不存在"),
            Map.entry(DASHBOARD_CHART_MISSING, "大屏引用的图表不存在或已停用"),
            Map.entry(SHARE_NOT_FOUND, "分享配置不存在或已删除"),
            Map.entry(SHARE_CODE_CONFLICT, "分享编码已存在"),
            Map.entry(SHARE_CONFIG_INVALID, "分享配置非法"),
            Map.entry(SHARE_REVOKED, "分享已撤销"),
            Map.entry(SHARE_EXPIRED, "分享已过期"),
            Map.entry(SHARE_ANONYMOUS_DISABLED, "该分享未开启匿名嵌入"),
            Map.entry(SHARE_DOMAIN_FORBIDDEN, "嵌入来源域名不在白名单内"),
            Map.entry(TICKET_INVALID, "嵌入票据无效"),
            Map.entry(TICKET_EXPIRED, "嵌入票据已过期，请重新获取"),
            Map.entry(TICKET_STORE_UNAVAILABLE, "嵌入票据服务暂不可用，请稍后重试"),
            Map.entry(OPEN_APP_NOT_FOUND, "开放应用不存在或已删除"),
            Map.entry(OPEN_APP_KEY_CONFLICT, "AppKey 已存在"),
            Map.entry(OPEN_APP_DISABLED, "开放应用已停用"),
            Map.entry(OPEN_API_SIGNATURE_MISSING, "缺少开放 API 签名头"),
            Map.entry(OPEN_API_SIGNATURE_INVALID, "开放 API 签名不合法"),
            Map.entry(OPEN_API_TIMESTAMP_INVALID, "开放 API 时间戳超出允许窗口"),
            Map.entry(OPEN_API_NONCE_REPLAYED, "开放 API nonce 重复，已拒绝重放"),
            Map.entry(OPEN_API_RATE_LIMITED, "开放 API 调用超出限流"),
            Map.entry(OPEN_API_DATASET_FORBIDDEN, "数据集不在开放应用的访问白名单内"),
            Map.entry(OPEN_APP_CONFIG_INVALID, "开放应用配置非法"),
            Map.entry(SHARE_VERSION_CONFLICT, "分享配置已被他人修改，请刷新后重试"),
            Map.entry(OPEN_APP_VERSION_CONFLICT, "开放应用已被他人修改，请刷新后重试"),
            Map.entry(SHARE_SIGNATURE_INVALID, "匿名嵌入签名不合法"),
            Map.entry(SHARE_SIGNATURE_EXPIRED, "匿名嵌入签名已过期，请重新生成链接"),
            Map.entry(SHARE_NONCE_REPLAYED, "匿名嵌入链接已使用过，请重新生成"),
            Map.entry(OPEN_API_SCOPE_FORBIDDEN, "数据集数据范围超出应用授权范围"),
            Map.entry(THEME_NOT_FOUND, "主题不存在或已删除"),
            Map.entry(THEME_CODE_CONFLICT, "主题编码已存在"),
            Map.entry(THEME_CONFIG_INVALID, "主题配置非法"),
            Map.entry(THEME_VERSION_CONFLICT, "主题已被他人修改，请刷新后重试"),
            Map.entry(THEME_IN_USE, "主题仍被大屏引用，请先解除引用"),
            Map.entry(FOLDER_NOT_FOUND, "目录不存在或已删除"),
            Map.entry(FOLDER_CODE_CONFLICT, "目录编码已存在"),
            Map.entry(FOLDER_CONFIG_INVALID, "目录配置非法"),
            Map.entry(FOLDER_VERSION_CONFLICT, "目录已被他人修改，请刷新后重试"),
            Map.entry(FOLDER_IN_USE, "目录下仍有大屏，请先移动或删除"),
            Map.entry(FOLDER_HAS_CHILDREN, "目录下仍有子目录，请先删除子目录"),
            Map.entry(EXTRACT_TASK_NOT_FOUND, "抽取任务不存在或已删除"),
            Map.entry(EXTRACT_TASK_EXISTS, "该数据集已存在抽取任务"),
            Map.entry(EXTRACT_DATASET_REQUIRED, "数据集不是 EXTRACT 抽取模式，请先切换取数模式"),
            Map.entry(EXTRACT_WATERMARK_FIELD_INVALID, "增量水位字段非法"),
            Map.entry(EXTRACT_FIELD_INVALID, "抽取字段非法"),
            Map.entry(EXTRACT_RUN_FAILED, "抽取运行失败"),
            Map.entry(EXTRACT_TABLE_INVALID, "抽取宽表名非法"),
            Map.entry(EXTRACT_WATERMARK_STALLED, "水位未推进，请调大批量或更换更细粒度的水位字段"),
            Map.entry(EXTRACT_CHECK_MISMATCH, "抽取对账存在偏差"),
            Map.entry(PRE_AGGREGATE_NOT_FOUND, "预聚合定义不存在或已删除"),
            Map.entry(PRE_AGGREGATE_CODE_CONFLICT, "预聚合编码已存在"),
            Map.entry(PRE_AGGREGATE_DIMENSION_INVALID, "预聚合维度非法"),
            Map.entry(PRE_AGGREGATE_MEASURE_INVALID, "预聚合度量非法，AVG/COUNT_DISTINCT 无法二次汇总"),
            Map.entry(PRE_AGGREGATE_REFRESH_FAILED, "预聚合刷新失败"),
            Map.entry(PRE_AGGREGATE_TABLE_INVALID, "预聚合汇总表名非法"),
            Map.entry(PRE_AGGREGATE_CRON_INVALID, "预聚合调度表达式非法"),
            Map.entry(SUBSCRIPTION_NOT_FOUND, "订阅不存在或已删除"),
            Map.entry(SUBSCRIPTION_NAME_CONFLICT, "订阅名称已存在"),
            Map.entry(SUBSCRIPTION_TARGET_INVALID, "订阅目标非法，图表与大屏必须二选一且存在"),
            Map.entry(SUBSCRIPTION_CRON_INVALID, "订阅推送表达式非法"),
            Map.entry(SUBSCRIPTION_CHANNEL_INVALID, "订阅渠道非法，仅支持站内信/邮件/短信/IM"),
            Map.entry(SUBSCRIPTION_RECIPIENT_INVALID, "订阅接收人非法，请至少配置一个有效用户"),
            Map.entry(SUBSCRIPTION_SEND_FAILED, "订阅推送失败"),
            Map.entry(INTEGRATION_DISABLED, "集成未配置，请先设置消息/文件服务地址"),
            Map.entry(EXPORT_TASK_NOT_FOUND, "导出任务不存在或已删除"),
            Map.entry(EXPORT_FORMAT_UNSUPPORTED, "导出格式不支持，当前仅支持 CSV / XLSX"),
            Map.entry(EXPORT_TARGET_INVALID, "导出目标非法，图表与数据集必须二选一且存在"),
            Map.entry(EXPORT_RUN_FAILED, "导出执行失败"),
            Map.entry(EXPORT_FILE_FAILED, "导出文件上传或读取失败"),
            Map.entry(SCOPE_COLUMN_REQUIRED, "SELF/DEPT/CUSTOM 范围必须声明范围列"),
            Map.entry(SCOPE_COLUMN_INVALID, "范围列必须是合法标识符"),
            Map.entry(SCOPE_COLUMN_MISSING, "数据集结果列不包含所声明的范围列，请检查 SQL 或重新发现字段"),
            Map.entry(SCOPE_RESOLVE_FAILED, "数据范围解析失败，请稍后重试"),
            Map.entry(SCOPE_IDENTITY_MISSING, "行级范围数据集需要登录用户身份，定时推送/开放接口/匿名嵌入暂不支持"),
            Map.entry(PRE_AGGREGATE_SCOPE_UNSUPPORTED, "行级范围数据集不能建预聚合，汇总会抹掉范围列"),
            Map.entry(SCOPE_MEMBER_NOT_FOUND, "范围映射不存在或已删除"),
            Map.entry(SCOPE_MEMBER_DUPLICATE, "该主体已存在相同的范围值映射"),
            Map.entry(SCOPE_MEMBER_INVALID, "范围映射配置非法"),
            Map.entry(SCOPE_DATASET_NOT_CUSTOM, "数据集范围类型不是 CUSTOM，不能维护映射"));

    /**
     * 私有构造器：错误码常量类，禁止实例化。
     */
    private BiErrorCode() {
    }

    /**
     * 查询错误码默认提示语。
     *
     * @param code 业务错误码
     * @return 默认提示语；未知码返回通用失败文案
     */
    public static String messageOf(int code) {
        return MESSAGES.getOrDefault(code, "BI 操作失败");
    }

    /**
     * 以错误码构造业务异常。
     *
     * @param code 业务错误码
     * @return 业务异常
     */
    public static BizException exception(int code) {
        return new BizException(code, messageOf(code));
    }

    /**
     * 以错误码与补充说明构造业务异常。
     *
     * <p>补充说明只用于定位（如目标主机、JDBC 异常摘要），调用方**不得**放入密码等凭据。</p>
     *
     * @param code 业务错误码
     * @param detail 补充说明
     * @return 业务异常
     */
    public static BizException exception(int code, String detail) {
        return new BizException(code, messageOf(code) + "：" + detail);
    }
}
