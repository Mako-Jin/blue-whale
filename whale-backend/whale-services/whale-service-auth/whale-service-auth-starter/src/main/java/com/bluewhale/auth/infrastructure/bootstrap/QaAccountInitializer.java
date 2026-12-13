package com.bluewhale.auth.infrastructure.bootstrap;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.Ordered;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.util.List;

/**
 * QA 管理员账号启动期供给（本地/联调环境），把「新环境手工建号」变成「起服即有」。
 *
 * <p>为什么不做成 Flyway 迁移：迁移脚本在所有环境（含私有化交付）共享，而本账号需要
 * 已知口令供冒烟脚本登录——明文或固定密文入库等于留后门。因此做成<b>开关 + 环境变量</b>
 * 驱动的启动期动作，默认关闭：</p>
 * <ul>
 *   <li>{@code WHALE_QA_ACCOUNT_ENABLED=true} 时才执行；</li>
 *   <li>用户名/口令分别取自 {@code QA_ADMIN_USER} / {@code QA_ADMIN_PASSWORD}，
 *       与 {@code deploy/backend/.env}、冒烟脚本同一套变量名（不新增约定）；</li>
 *   <li>{@code prod} profile 激活时直接跳过——开关被人误开也不会在生产建号；</li>
 *   <li>幂等：账号已存在且口令一致时一次写都不做，重启无副作用。</li>
 * </ul>
 *
 * <p>落库细节见 {@link QaAccountProvisioner}；只连库不起服时仍可用
 * {@code scripts/dev/provision-qa-account.py}（同一套口径）。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class QaAccountInitializer implements ApplicationRunner, Ordered {

    /** 总开关（默认关闭） */
    static final String PROP_ENABLED = "whale.qa.account.enabled";

    /** 用户名（yml 由 {@code QA_ADMIN_USER} 注入，与冒烟脚本/.env 同名） */
    static final String PROP_USERNAME = "whale.qa.account.username";

    /** 明文口令（yml 由 {@code QA_ADMIN_PASSWORD} 注入；只在内存中编码） */
    static final String PROP_PASSWORD = "whale.qa.account.password";

    /** 角色编码覆盖（默认 super_admin） */
    static final String PROP_ROLE = "whale.qa.account.role-code";

    /** 租户覆盖（默认取角色所属租户） */
    static final String PROP_TENANT = "whale.qa.account.tenant-id";

    /** 账号供给器 */
    private final QaAccountProvisioner provisioner;

    /** 环境抽象：读取开关与环境变量 */
    private final Environment environment;

    /**
     * 启动时执行：按开关供给 QA 账号；任何失败只告警不阻断启动（本地环境不能因种子失败起不来）
     *
     * @param args 应用启动参数（未使用）
     */
    @Override
    public void run(ApplicationArguments args) {
        if (!environment.getProperty(PROP_ENABLED, Boolean.class, Boolean.FALSE)) {
            log.debug("QA 账号供给未开启（{}=false），跳过", PROP_ENABLED);
            return;
        }
        if (isProdProfile()) {
            log.warn("检测到 prod profile，QA 账号供给已跳过（{}=true 也不会在生产建号）", PROP_ENABLED);
            return;
        }
        String username = environment.getProperty(PROP_USERNAME);
        String password = environment.getProperty(PROP_PASSWORD);
        if (!StringUtils.hasText(username) || !StringUtils.hasText(password)) {
            log.warn("QA 账号供给已开启但缺少 {} / {}，跳过（口令只从环境读，仓库不放默认值）",
                    PROP_USERNAME, PROP_PASSWORD);
            return;
        }
        try {
            List<String> actions = provisioner.provision(
                    username.trim(), password, environment.getProperty(PROP_ROLE), tenantOverride());
            if (actions.isEmpty()) {
                log.info("QA 账号 {} 已就绪（口令与库内一致，无需变更）", username);
            } else {
                log.info("QA 账号 {} 供给完成，执行 {} 个动作：{}", username, actions.size(), actions);
            }
        } catch (RuntimeException ex) {
            // 种子失败不能把服务拖死：本地环境照样要能起来看日志、修配置
            log.error("QA 账号 {} 供给失败（服务继续启动）：{}", username, ex.getMessage(), ex);
        }
    }

    /**
     * 紧随内置 admin 口令轮换之后执行（同一批账号语义，避免并发写 sys_user）
     *
     * @return 优先级
     */
    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE + 1;
    }

    /**
     * 解析租户覆盖值；空值或非法值回落角色所属租户（不猜 id）
     *
     * @return 租户覆盖；无覆盖返回 null
     */
    private Long tenantOverride() {
        String raw = environment.getProperty(PROP_TENANT);
        if (!StringUtils.hasText(raw)) {
            return null;
        }
        try {
            return Long.parseLong(raw.trim());
        } catch (NumberFormatException ex) {
            log.warn("{}={} 不是合法租户 id，回落角色所属租户", PROP_TENANT, raw);
            return null;
        }
    }

    /**
     * 判断是否激活 prod profile
     *
     * @return 激活 prod 返回 true
     */
    private boolean isProdProfile() {
        for (String profile : environment.getActiveProfiles()) {
            if ("prod".equals(profile)) {
                return true;
            }
        }
        return false;
    }
}
