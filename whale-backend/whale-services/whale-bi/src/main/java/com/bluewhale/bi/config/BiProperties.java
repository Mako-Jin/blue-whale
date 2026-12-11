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
}
