package com.bluewhale.mail.mapper;

import com.baomidou.mybatisplus.annotation.InterceptorIgnore;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.mail.entity.MailAccount;
import org.apache.ibatis.annotations.Select;

import java.util.List;

/**
 * 邮箱账号 Mapper。
 *
 * <p>不标注 {@code @Mapper}：由 starter 的 {@code @MapperScan("com.bluewhale.**.mapper")} 统一扫描。</p>
 *
 * @author BlueWhale
 */
public interface MailAccountMapper extends BaseMapper<MailAccount> {

    /**
     * 跨租户扫描待同步账号（定时任务入口）。
     *
     * <p>定时线程没有请求租户上下文，必须显式屏蔽租户拦截器一次性取出全部账号，
     * 再逐账号切换 {@code TenantContext} 后同步；否则只会同步默认租户的数据。
     * 原生 SQL 不会被逻辑删除插件改写，因此条件里显式带 {@code deleted = 0}。</p>
     *
     * @return 启用且参与同步的账号
     */
    @InterceptorIgnore(tenantLine = "true")
    @Select("SELECT * FROM mail_account WHERE deleted = 0 AND status = 1 AND sync_enabled = 1 ORDER BY id")
    List<MailAccount> selectSyncTargetsAcrossTenants();
}
