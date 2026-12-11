package com.bluewhale.bi;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.client.discovery.EnableDiscoveryClient;

/**
 * 自建 BI 服务启动类。
 *
 * <p>服务端权威地保存数据源、数据集与（后续）图表/大屏定义：数据集 SQL 经 AST 白名单
 * 校验后，由服务端拼装带租户条件的只读查询模板，业务库只给只读账号，做到「配置在 BI、
 * 数据不出域」。</p>
 *
 * @author BlueWhale
 */
@SpringBootApplication
@EnableDiscoveryClient
public class WhaleBiApplication {

    /**
     * 应用启动入口。
     *
     * @param args 启动命令行参数
     */
    public static void main(String[] args) {
        SpringApplication.run(WhaleBiApplication.class, args);
    }
}
