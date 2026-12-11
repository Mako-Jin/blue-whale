package com.bluewhale.bi.infrastructure.query;

import com.bluewhale.bi.config.BiProperties;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.BiDatasource;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * JDBC URL 拼装器：URL 只能由服务端生成。
 *
 * <p>禁止用户传入完整 URL 或 query 参数——{@code allowLoadLocalInfile}、{@code autoDeserialize}
 * 这类驱动参数一旦可控，就等于把服务端文件系统与反序列化链交给调用方。因此这里只接受
 * host / port / dbName 三个片段，逐项校验后套固定模板。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class BiJdbcUrlBuilder {

    /** 固定连接参数：禁用 SSL 自动升级与公钥检索，时区与字符集显式声明 */
    private static final String URL_PARAMS = "?useUnicode=true&characterEncoding=utf8"
            + "&connectionCollation=utf8mb4_general_ci&serverTimezone=Asia/Shanghai"
            + "&useSSL=false&allowPublicKeyRetrieval=false"
            + "&connectTimeout=5000&socketTimeout=15000&tcpKeepAlive=true";

    /** 主机允许的字符集（不支持 IPv6 字面量与 Unix socket） */
    private static final Pattern HOST_PATTERN = Pattern.compile("^[A-Za-z0-9._-]{1,128}$");

    /** 库名允许的字符集 */
    private static final Pattern DB_NAME_PATTERN = Pattern.compile("^[A-Za-z0-9_$-]{1,64}$");

    /** 链路本地地址前缀（云元数据服务常用 169.254.169.254） */
    private static final String LINK_LOCAL_PREFIX = "169.254.";

    /** 云厂商元数据主机名 */
    private static final String METADATA_HOST = "metadata.google.internal";

    /** M0 唯一支持的方言 */
    private static final String MYSQL = "MYSQL";

    private final BiProperties properties;

    /**
     * 拼装 MySQL JDBC URL。
     *
     * @param datasource 数据源配置
     * @return JDBC URL
     * @throws com.bluewhale.common.core.exception.BizException 主机/端口/库名/方言不合法
     */
    public String build(BiDatasource datasource) {
        ensureSupportedType(datasource.getType(), datasource.getDialect());
        String host = validateHost(datasource.getHost());
        int port = validatePort(datasource.getPort());
        String dbName = validateDbName(datasource.getDatabaseName());
        return "jdbc:mysql://" + host + ":" + port + "/" + dbName + URL_PARAMS;
    }

    /**
     * 校验方言：M0 只支持 MySQL。
     *
     * @param type 数据源类型
     * @param dialect SQL 方言
     * @throws com.bluewhale.common.core.exception.BizException 非 MySQL
     */
    private void ensureSupportedType(String type, String dialect) {
        String normalizedType = StringUtils.hasText(type) ? type.trim().toUpperCase(Locale.ROOT) : MYSQL;
        String normalizedDialect = StringUtils.hasText(dialect)
                ? dialect.trim().toUpperCase(Locale.ROOT) : MYSQL;
        if (!MYSQL.equals(normalizedType) || !MYSQL.equals(normalizedDialect)) {
            throw BiErrorCode.exception(BiErrorCode.DATASOURCE_CONFIG_INVALID, "M0 仅支持 MYSQL 数据源");
        }
    }

    /**
     * 校验主机是否在白名单内且非受限地址。
     *
     * @param host 主机
     * @return 归一化主机名
     * @throws com.bluewhale.common.core.exception.BizException 不合法或不在白名单
     */
    private String validateHost(String host) {
        String normalized = host == null ? "" : host.trim().toLowerCase(Locale.ROOT);
        if (!HOST_PATTERN.matcher(normalized).matches()) {
            throw BiErrorCode.exception(BiErrorCode.DATASOURCE_HOST_FORBIDDEN, "主机为空或包含非法字符");
        }
        if (normalized.startsWith(LINK_LOCAL_PREFIX) || METADATA_HOST.equals(normalized)) {
            throw BiErrorCode.exception(BiErrorCode.DATASOURCE_HOST_FORBIDDEN, "禁止访问链路本地/云元数据地址");
        }
        List<String> allowedHosts = properties.getDatasource().getAllowedHosts();
        boolean allowed = allowedHosts != null && allowedHosts.stream()
                .filter(StringUtils::hasText)
                .map(item -> item.trim().toLowerCase(Locale.ROOT))
                .anyMatch(normalized::equals);
        if (!allowed) {
            throw BiErrorCode.exception(BiErrorCode.DATASOURCE_HOST_FORBIDDEN,
                    "主机 " + normalized + " 未在 whale.bi.datasource.allowed-hosts 中登记");
        }
        return normalized;
    }

    /**
     * 校验端口范围。
     *
     * @param port 端口
     * @return 端口
     * @throws com.bluewhale.common.core.exception.BizException 越界
     */
    private int validatePort(int port) {
        if (port < 1 || port > 65535) {
            throw BiErrorCode.exception(BiErrorCode.DATASOURCE_CONFIG_INVALID, "端口取值 1-65535");
        }
        return port;
    }

    /**
     * 校验库名。
     *
     * @param dbName 库名
     * @return 库名
     * @throws com.bluewhale.common.core.exception.BizException 非法
     */
    private String validateDbName(String dbName) {
        String normalized = dbName == null ? "" : dbName.trim();
        if (!DB_NAME_PATTERN.matcher(normalized).matches()) {
            throw BiErrorCode.exception(BiErrorCode.DATASOURCE_CONFIG_INVALID, "库名只允许字母、数字、下划线、$ 与 -");
        }
        return normalized;
    }
}
