package com.bluewhale.auth.infrastructure.config;

import com.bluewhale.auth.infrastructure.bootstrap.QaAccountProvisioner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

import javax.sql.DataSource;

/**
 * QA 账号供给的组合根装配。
 *
 * <p>{@link QaAccountProvisioner} 需要 {@link JdbcTemplate} 与登录同口径的
 * {@link PasswordEncoder}；这里显式建模板（与 OAuth 授权表的建法一致，
 * 不额外暴露全局 JdbcOperations 单例），便于单测直接注入 mock。</p>
 *
 * @author BlueWhale
 */
@Configuration
public class QaAccountBootstrapConfig {

    /**
     * 声明 QA 账号供给器
     *
     * @param dataSource 数据源（auth 主库）
     * @param passwordEncoder 口令编码器（BCrypt）
     * @return 供给器
     */
    @Bean
    public QaAccountProvisioner qaAccountProvisioner(DataSource dataSource,
                                                     PasswordEncoder passwordEncoder) {
        return new QaAccountProvisioner(new JdbcTemplate(dataSource), passwordEncoder);
    }
}
