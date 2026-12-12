package com.bluewhale.bi.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * BI 服务配置（{@code whale.bi.*}）。
 *
 * <p>三组配置分别对应方案 §4.2 的护栏：查询资源闸门、密码主密钥、数据源主机白名单。</p>
 *
 * @author BlueWhale
 */
@Data
@Component
@ConfigurationProperties(prefix = "whale.bi")
public class BiProperties {

    /** 查询资源闸门 */
    private Query query = new Query();

    /** 安全配置 */
    private Security security = new Security();

    /** 数据源接入闸门 */
    private Datasource datasource = new Datasource();

    /** 嵌入配置 */
    private Embed embed = new Embed();

    /** 开放 API 配置 */
    private OpenApi openApi = new OpenApi();

    /** 渲染缓存配置 */
    private Cache cache = new Cache();

    /** 预聚合配置 */
    private PreAggregate preAggregate = new PreAggregate();

    /** 外部服务集成配置 */
    private Integration integration = new Integration();

    /** 行级数据范围解析配置 */
    private Scope scope = new Scope();

    /** 导出文件保留期配置 */
    private Export export = new Export();

    /**
     * 查询资源闸门：超时与行数上限共同兜住业务库压力。
     */
    @Data
    public static class Query {

        /** 单次查询超时（毫秒） */
        private long timeoutMs = 10_000L;

        /** 单次查询结果行上限 */
        private int maxRows = 5_000;
    }

    /**
     * 安全配置。
     */
    @Data
    public static class Security {

        /** 数据源密码主密钥（Base64 编码的 32 字节）；为空时禁止保存与解密密码 */
        private String secretKey = "";
    }

    /**
     * 数据源接入闸门。
     *
     * <p>默认值 {@code 127.0.0.1} 仅供本机开发联调；生产必须显式配置业务库网段，
     * 否则数据源只能连本机，属于「失败关闭」而非放行。</p>
     */
    @Data
    public static class Datasource {

        /** 允许连接的主机白名单 */
        private List<String> allowedHosts = List.of("127.0.0.1");
    }

    /**
     * 嵌入配置（票据与匿名签名）。
     */
    @Data
    public static class Embed {

        /** 嵌入页地址前缀（不含末尾斜杠） */
        private String baseUrl = "http://localhost:8126/bi/embed";

        /** 票据 TTL（秒），方案 §8.1 约定 300s */
        private long ticketTtlSeconds = 300L;

        /** 匿名签名时间窗（秒），ts 偏差超过该值拒绝 */
        private long anonymousSkewSeconds = 300L;
    }

    /**
     * 开放 API 配置（AppKey 签名 + 限流）。
     */
    @Data
    public static class OpenApi {

        /** 签名时间窗（秒） */
        private long timestampSkewSeconds = 300L;

        /** 未单独配置时的默认限流（次/分钟/AppKey） */
        private int defaultRateLimit = 60;
    }

    /**
     * 预聚合配置：单次刷新最多读入的维度组合数。
     *
     * <p>汇总表的行数等于「维度组合数」，超过上限说明维度选得太细（接近明细），
     * 预聚合已经没有收益，直接失败并提示改用 EXTRACT，而不是把服务内存打满。</p>
     */
    @Data
    public static class PreAggregate {

        /** 单次刷新最多读入行数 */
        private int maxRows = 50_000;
    }

    /**
     * 外部服务集成：订阅推送给 whale-message，导出文件存 whale-service-file。
     *
     * <p>地址为空表示「未部署该服务」，对应功能直接失败关闭并给出可读错误，
     * 不做「静默成功」——订阅没发出去却记成功，比报错更难发现。</p>
     */
    @Data
    public static class Integration {

        /** whale-message 服务基址（如 http://127.0.0.1:8094）；为空时订阅推送不可用 */
        private String messageBaseUrl = "";

        /** whale-service-file 服务基址（如 http://127.0.0.1:8085）；为空时导出不可用 */
        private String fileBaseUrl = "";

        /** 导出文件桶名 */
        private String fileBucket = "bi";

        /** 连接超时（毫秒） */
        private int connectTimeoutMs = 3_000;

        /** 读超时（毫秒） */
        private int readTimeoutMs = 30_000;
    }

    /**
     * 行级数据范围解析：调用 auth 内网 {@code /user/v1/internal/{id}/data-scope}。
     *
     * <p>服务名走注册中心而不是写死地址：BI 与 auth 扩缩容时固定 baseUrl 会打到
     * 已下线实例。缓存只缓存成功结果；失败做短负缓存，避免 auth 抖动时被反复打。</p>
     */
    @Data
    public static class Scope {

        /** auth 服务名（{@code auth-base-url} 为空时走注册中心） */
        private String authServiceName = "whale-service-auth";

        /** auth 固定地址（本地联调/无注册中心场景；留空走服务发现） */
        private String authBaseUrl = "";

        /** 成功结果缓存 TTL（秒），0 表示不缓存 */
        private long cacheTtlSeconds = 300L;

        /** 失败结果负缓存 TTL（秒），0 表示不缓存 */
        private long failureCacheTtlSeconds = 30L;

        /** 缓存条目上限 */
        private int cacheMaxEntries = 1_000;
    }

    /**
     * 导出文件保留期：到期任务连同 whale-file 里的文件一起清掉。
     *
     * <p>{@code retentionDays=0} 表示不清理（本地联调常关），负数按 0 处理——
     * 保留期配置写错时宁可留数据，也不能把刚导出的文件删了。</p>
     */
    @Data
    public static class Export {

        /** 保留天数（从完成时间起算），0 表示不清理 */
        private int retentionDays = 30;

        /** 单轮清理最多处理的任务数（避免一次调度把线程池占满） */
        private int purgeBatchSize = 200;

        /**
         * 卡死判定阈值（分钟）：超过该时长仍停在 PENDING/RUNNING 的任务按中断回收，0 表示不回收。
         *
         * <p>进程重启或线程被 kill 时 {@code run()} 的 finally 不会执行，任务会永久停在
         * RUNNING；前端只能看到一个永远「生成中」的任务。阈值要比最长导出耗时明显大，
         * 默认 30 分钟。</p>
         */
        private int staleMinutes = 30;
    }

    /**
     * 渲染缓存配置（只缓存已发布快照的组件取数结果）。
     */
    @Data
    public static class Cache {

        /** 是否启用渲染缓存 */
        private boolean renderEnabled = true;

        /** 渲染缓存 TTL（秒） */
        private long renderTtlSeconds = 30L;
    }
}
