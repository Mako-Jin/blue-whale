package com.bluewhale.map.common;

/**
 * 地图服务业务错误码。
 *
 * <p>段位约定：{@code 44xxx} 归 {@code whale-service-map}，与 LMS 的 42xxx、党政工会的 43xxx 并列不交叉。
 * 44000–44009 为坐标与供应商选择，44010–44019 为地址解析与 POI，44020–44029 为打点与附近查询，
 * 44030–44039 为围栏判定。</p>
 *
 * @author BlueWhale
 */
public final class MapErrorCode {

    /** 无可用地图供应商（未配置 Key 或全部超配额） */
    public static final int PROVIDER_UNAVAILABLE = 44000;

    /** 供应商调用失败（网络错误或返回体不合契约） */
    public static final int PROVIDER_FAILED = 44001;

    /** 坐标系非法或缺失 */
    public static final int COORD_INVALID = 44002;

    /* 44003 曾定义为 COORD_OUT_OF_CHINA（境外坐标），但「境外不偏移」是设计而非错误：
       转换对境外坐标原样返回，没有任何出口会抛它。留着只会让人以为存在一道范围校验。 */

    /** 供应商月度配额已用尽 */
    public static final int QUOTA_EXCEEDED = 44004;

    /** 供应商配置非法（未知供应商或基址为空） */
    public static final int PROVIDER_SETTING_INVALID = 44005;

    /** 加密密钥不可用（未配置 WHALE_MAP_SECRET_KEY 或格式非法） */
    public static final int SECRET_KEY_UNAVAILABLE = 44006;

    /** IP 白名单配置非法（存在无法解析的 IP/CIDR） */
    public static final int ACCESS_SETTING_INVALID = 44007;

    /** 地址解析无结果 */
    public static final int GEOCODE_EMPTY = 44010;

    /** 逆地理无结果 */
    public static final int REGEO_EMPTY = 44011;

    /** 路径规划无结果（起终点过近或不可达） */
    public static final int ROUTE_EMPTY = 44012;

    /** 地点检索无结果 */
    public static final int POI_EMPTY = 44013;

    /** 地点检索缺少关键词 */
    public static final int POI_KEYWORD_REQUIRED = 44014;

    /** 业务对象标识非法（类型或 ID 为空） */
    public static final int BIZ_KEY_INVALID = 44020;

    /** 打点缺少定位信息（地址与坐标都未提供） */
    public static final int LOCATION_SOURCE_MISSING = 44021;

    /** 附近查询半径超出服务上限 */
    public static final int NEARBY_RADIUS_TOO_LARGE = 44022;

    /** 批量距离点数超过上限 */
    public static final int DISTANCE_BATCH_TOO_LARGE = 44023;

    /** 围栏不存在（或已删除） */
    public static final int FENCE_NOT_FOUND = 44030;

    /** 围栏类型非法（只支持 CIRCLE / POLYGON） */
    public static final int FENCE_TYPE_INVALID = 44031;

    /** 围栏几何参数非法（圆心/半径/顶点缺失或越界） */
    public static final int FENCE_GEOMETRY_INVALID = 44032;

    /** 围栏数量超过租户上限 */
    public static final int FENCE_LIMIT_EXCEEDED = 44033;

    /**
     * 私有构造器：常量类，禁止实例化
     */
    private MapErrorCode() {
    }
}
