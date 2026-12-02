package com.bluewhale.pay.integration;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.pay.dto.PayInternalCreateRequest;
import com.bluewhale.pay.enums.PayOrderStatus;
import com.bluewhale.pay.mapper.PayNotifyTaskMapper;
import com.bluewhale.pay.mapper.PayOrderMapper;
import com.bluewhale.pay.mapper.PayTransactionMapper;
import com.bluewhale.pay.po.PayNotifyTaskPo;
import com.bluewhale.pay.po.PayOrderPo;
import com.bluewhale.pay.po.PayTransactionPo;
import com.bluewhale.pay.service.PayOrderService;
import com.bluewhale.pay.service.PayRefundService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cloud.client.discovery.DiscoveryClient;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mysql.MySQLContainer;

import java.math.BigDecimal;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 支付并发/幂等集成测试（B3）：真 MySQL 容器 + 真 Flyway，复刻
 * {@code scripts/pay-concurrency-smoke.py} 的断言口径。
 *
 * <p>覆盖：同一支付单并发支付只成功一次、流水与通知各一条；
 * 并发全额退款只成功一次且累计退款额不翻倍；已全额退款再退被拒。</p>
 *
 * <p>本机无 Docker 时由 {@code disabledWithoutDocker=true} 自动跳过；
 * GitHub Actions runner 有 Docker，会随 {@code mvn verify} 自动回归。</p>
 *
 * @author BlueWhale
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE, properties = {
        "spring.cloud.nacos.discovery.enabled=false",
        "spring.cloud.nacos.discovery.register-enabled=false",
        "spring.cloud.nacos.config.enabled=false",
        "spring.cloud.nacos.config.import-check.enabled=false",
        "spring.cloud.service-registry.auto-registration.enabled=false",
        "whale.i18n.enabled=false",
        "logging.level.com.bluewhale=warn"
})
@Testcontainers(disabledWithoutDocker = true)
class PayConcurrencyIntegrationTest {

    /** 并发线程数：覆盖连接池争用与条件更新竞争 */
    private static final int CONCURRENCY = 8;

    /** 测试租户 */
    private static final long TENANT_ID = 1L;

    @Container
    static final MySQLContainer MYSQL = new MySQLContainer("mysql:8.4")
            .withDatabaseName("bluewhale_pay")
            .withUsername("whale_test")
            .withPassword("whale_test");

    @DynamicPropertySource
    static void datasource(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", MYSQL::getJdbcUrl);
        registry.add("spring.datasource.username", MYSQL::getUsername);
        registry.add("spring.datasource.password", MYSQL::getPassword);
        registry.add("spring.flyway.enabled", () -> "true");
        registry.add("spring.datasource.hikari.maximum-pool-size", () -> "20");
    }

    /** 通知投递走服务发现；测试里没有注册中心，返回空实例即可 */
    @MockitoBean
    private DiscoveryClient discoveryClient;

    @Autowired
    private PayOrderService payOrderService;

    @Autowired
    private PayRefundService payRefundService;

    @Autowired
    private PayOrderMapper payOrderMapper;

    @Autowired
    private PayTransactionMapper payTransactionMapper;

    @Autowired
    private PayNotifyTaskMapper payNotifyTaskMapper;

    @BeforeEach
    void bindTenant() {
        TenantContext.set(TENANT_ID);
    }

    @AfterEach
    void clearTenant() {
        TenantContext.clear();
    }

    @Test
    @DisplayName("并发支付：只有一个请求成功，流水与通知各一条")
    void concurrentPayShouldSucceedOnce() throws Exception {
        PayOrderPo order = createOrder();

        int success = runConcurrently(CONCURRENCY, () -> payOrderService.payByOrderNo(order.getOrderNo()));

        assertEquals(1, success, "并发支付应只有一个事务命中条件更新");
        PayOrderPo paid = payOrderMapper.selectById(order.getId());
        assertEquals(PayOrderStatus.PAID.code(), paid.getStatus(), "唯一成功者应把支付单推进为 PAID");
        assertEquals(0, new BigDecimal("0.00").compareTo(paid.getRefundAmount()), "退款额应保持为 0");
        assertEquals(1, countTransactions(order, "PAY"), "支付流水只能有一条");
        assertEquals(1, countNotifyTasks(order.getOrderNo(), "PAID"), "支付通知任务只能有一条");
    }

    @Test
    @DisplayName("并发全额退款：只成功一次，累计退款额不翻倍，重复退款被拒")
    void concurrentRefundShouldSucceedOnce() throws Exception {
        PayOrderPo order = createOrder();
        payOrderService.payByOrderNo(order.getOrderNo());

        int success = runConcurrently(2, () -> payRefundService.refundFull(order.getId(), "并发退款用例"));

        assertEquals(1, success, "并发全额退款只应有一笔成功");
        PayOrderPo refunded = payOrderMapper.selectById(order.getId());
        assertEquals(PayOrderStatus.REFUNDED.code(), refunded.getStatus(), "全额退款后支付单应为 REFUNDED");
        assertEquals(0, order.getAmount().compareTo(refunded.getRefundAmount()), "累计退款额不应翻倍");
        assertEquals(1, countTransactions(order, "REFUND"), "退款流水只能有一条");
        assertEquals(1, countNotifyTasks(order.getOrderNo(), "REFUNDED"), "退款通知任务只能有一条");

        assertThrows(RuntimeException.class,
                () -> payRefundService.refundFull(order.getId(), "重复退款"),
                "已全额退款后再退必须被拒");
    }

    /**
     * 建一张待支付单。
     *
     * @return 支付单
     */
    private PayOrderPo createOrder() {
        PayInternalCreateRequest request = new PayInternalCreateRequest();
        request.setOrderNo("IT-" + UUID.randomUUID().toString().replace("-", "").substring(0, 16));
        request.setBizType("MALL_ORDER");
        request.setAmount(new BigDecimal("100.00"));
        request.setCurrency("CNY");
        request.setChannel("MOCK");
        request.setNotifyUrl("whale-mall/mall/internal/order/paid");
        request.setRemark("B3 并发集成用例");
        return payOrderMapper.selectById(payOrderService.createInternal(request).getId());
    }

    /**
     * 执行并发任务并返回成功次数（业务异常视为竞争失败）。
     *
     * @param threads     并发线程数
     * @param action      被测动作
     * @return 成功次数
     * @throws Exception 线程等待异常
     */
    private int runConcurrently(int threads, Runnable action) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch start = new CountDownLatch(1);
        AtomicInteger success = new AtomicInteger();
        try {
            for (int i = 0; i < threads; i++) {
                pool.execute(() -> {
                    TenantContext.set(TENANT_ID);
                    try {
                        ready.countDown();
                        start.await(10, TimeUnit.SECONDS);
                        action.run();
                        success.incrementAndGet();
                    } catch (RuntimeException ex) {
                        // 竞争失败是预期路径：条件更新未命中
                    } catch (InterruptedException ex) {
                        Thread.currentThread().interrupt();
                    } finally {
                        TenantContext.clear();
                    }
                });
            }
            assertTrue(ready.await(10, TimeUnit.SECONDS), "并发线程未全部就绪");
            start.countDown();
        } finally {
            pool.shutdown();
            assertTrue(pool.awaitTermination(60, TimeUnit.SECONDS), "并发任务未在 60s 内结束");
        }
        return success.get();
    }

    /**
     * 统计指定类型的流水条数。
     *
     * @param order 支付单
     * @param type  流水类型
     * @return 条数
     */
    private long countTransactions(PayOrderPo order, String type) {
        return payTransactionMapper.selectCount(new LambdaQueryWrapper<PayTransactionPo>()
                .eq(PayTransactionPo::getOrderId, order.getId())
                .eq(PayTransactionPo::getType, type));
    }

    /**
     * 统计指定事件的业务通知任务条数。
     *
     * @param orderNo 业务单号
     * @param event   事件
     * @return 条数
     */
    private long countNotifyTasks(String orderNo, String event) {
        return payNotifyTaskMapper.selectCount(new LambdaQueryWrapper<PayNotifyTaskPo>()
                .eq(PayNotifyTaskPo::getBizOrderNo, orderNo)
                .eq(PayNotifyTaskPo::getEvent, event));
    }
}
