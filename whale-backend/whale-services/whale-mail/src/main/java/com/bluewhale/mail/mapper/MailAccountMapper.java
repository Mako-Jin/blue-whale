package com.bluewhale.mail.mapper;

import com.baomidou.mybatisplus.annotation.InterceptorIgnore;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.mail.po.MailAccountPo;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.util.List;

/**
 * 邮箱账号 Mapper。
 *
 * <p>不标注 {@code @Mapper}：由 starter 的 {@code @MapperScan("com.bluewhale.**.mapper")} 统一扫描。</p>
 *
 * @author BlueWhale
 */
public interface MailAccountMapper extends BaseMapper<MailAccountPo> {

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
    List<MailAccountPo> selectSyncTargetsAcrossTenants();

    /**
     * 抢占账号的同步租约（多实例互斥）。
     *
     * <p>单条 UPDATE 完成「判断 + 占用」：无人持有、租约已过期、或持有者就是自己时
     * 才能抢占成功。返回 1 表示抢到，0 表示别的实例正在同步这个账号。</p>
     *
     * @param accountId 账号ID
     * @param owner 实例标识
     * @param leaseSeconds 租约时长（秒）
     * @return 影响行数：1 表示抢占成功
     */
    @Update("""
            UPDATE mail_account
               SET sync_lease_owner = #{owner},
                   sync_lease_until = DATE_ADD(NOW(), INTERVAL #{leaseSeconds} SECOND)
             WHERE id = #{accountId}
               AND deleted = 0
               AND (sync_lease_until IS NULL OR sync_lease_until < NOW() OR sync_lease_owner = #{owner})
            """)
    int claimSyncLease(@Param("accountId") Long accountId,
                       @Param("owner") String owner,
                       @Param("leaseSeconds") int leaseSeconds);

    /**
     * 释放自己持有的同步租约。
     *
     * <p>条件里带 {@code sync_lease_owner = #{owner}}：租约过期后可能已被别的实例抢走，
     * 此时绝不能把别人的锁清掉。</p>
     *
     * @param accountId 账号ID
     * @param owner 实例标识
     * @return 影响行数
     */
    @Update("""
            UPDATE mail_account
               SET sync_lease_owner = NULL, sync_lease_until = NULL
             WHERE id = #{accountId} AND sync_lease_owner = #{owner}
            """)
    int releaseSyncLease(@Param("accountId") Long accountId, @Param("owner") String owner);
}
