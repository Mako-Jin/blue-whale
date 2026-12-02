package com.bluewhale.archive.mapper;

import com.baomidou.mybatisplus.annotation.InterceptorIgnore;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.archive.entity.ArchiveSequence;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

/**
 * 档号流水 Mapper。
 *
 * <p>按方言选择单语句原子自增：MySQL 用 {@code ON DUPLICATE KEY UPDATE}
 * 配合连接级 {@code LAST_INSERT_ID}，金仓/openGauss 用
 * {@code ON CONFLICT ... RETURNING} 直接取回本次流水号。两者都依赖唯一键
 * {@code uk_tenant_category_year} 行锁，天然支持并发。</p>
 *
 * @author BlueWhale
 */
public interface ArchiveSequenceMapper extends BaseMapper<ArchiveSequence> {

    /**
     * 按「门类编码 + 年度」原子分配一个流水号，并把本次分配值写入连接级 {@code LAST_INSERT_ID}（MySQL）。
     *
     * @param id 主键ID（雪花算法，仅在首次插入时使用）
     * @param categoryCode 门类编码
     * @param year 归档年度
     * @return 受影响行数（插入 1 / 更新 2，仅用于调试）
     */
    @Insert("INSERT INTO archive_sequence (id, category_code, year, current_value, create_time, update_time, deleted) "
            + "VALUES (#{id}, #{categoryCode}, #{year}, LAST_INSERT_ID(1), NOW(), NOW(), 0) "
            + "ON DUPLICATE KEY UPDATE current_value = LAST_INSERT_ID(current_value + 1), update_time = NOW()")
    int allocate(@Param("id") Long id, @Param("categoryCode") String categoryCode, @Param("year") int year);

    /**
     * 读取同一连接上最近一次 {@link #allocate} 分配的流水号（MySQL）。
     *
     * @return 本次分配的流水号
     */
    @Select("SELECT LAST_INSERT_ID()")
    long lastAllocatedValue();

    /**
     * PostgreSQL 系（金仓 / openGauss）原子分配并直接返回本次流水号。
     *
     * <p>单语句 {@code INSERT ... ON CONFLICT ... RETURNING}，无需再读连接变量；
     * 该语句已显式带 {@code tenant_id}，且跳过租户插件改写以保证语法不被破坏。</p>
     *
     * @param id 主键ID（雪花算法，仅在首次插入时使用）
     * @param tenantId 租户ID
     * @param categoryCode 门类编码
     * @param year 归档年度
     * @return 本次分配的流水号
     */
    @Select("INSERT INTO archive_sequence (id, tenant_id, category_code, year, current_value, create_time, update_time, deleted) "
            + "VALUES (#{id}, #{tenantId}, #{categoryCode}, #{year}, 1, NOW(), NOW(), 0) "
            + "ON CONFLICT (tenant_id, category_code, year) DO UPDATE SET "
            + "current_value = archive_sequence.current_value + 1, update_time = NOW() "
            + "RETURNING current_value")
    @InterceptorIgnore(tenantLine = "true")
    Long allocateReturning(@Param("id") Long id, @Param("tenantId") Long tenantId,
                           @Param("categoryCode") String categoryCode, @Param("year") int year);
}
