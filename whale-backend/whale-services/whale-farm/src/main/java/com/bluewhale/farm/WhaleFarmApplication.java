package com.bluewhale.farm;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.client.discovery.EnableDiscoveryClient;

/**
 * 南郊农庄服务启动类。
 *
 * <p>服务端权威地保存作物目录、每个用户固定的 32 块菜畦、粮仓与农事册。
 * 生长进度由服务端时间与季节系数计算，客户端只负责表现；管理员可维护作物目录，
 * 玩家端动态读取，无需发版。</p>
 *
 * @author BlueWhale
 */
@SpringBootApplication
@EnableDiscoveryClient
public class WhaleFarmApplication {

    /**
     * 应用启动入口。
     *
     * @param args 启动命令行参数
     */
    public static void main(String[] args) {
        SpringApplication.run(WhaleFarmApplication.class, args);
    }
}
