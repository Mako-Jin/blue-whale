package com.bluewhale.map.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.map.entity.MapQuotaUsage;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Update;

import java.time.LocalDate;

/**
 * 供应商日配额用量 Mapper。
 *
 * <p>日表只承担趋势统计，不再做准入判定：准入统一由月度表
 * {@code map_quota_monthly} 完成。因此这里的自增不带 {@code limit_count} 条件。</p>
 *
 * @author BlueWhale
 */
public interface MapQuotaUsageMapper extends BaseMapper<MapQuotaUsage> {

    /**
     * 原子累加一次当日调用量
     *
     * @param tenantId  租户ID
     * @param provider  供应商名
     * @param usageDate 统计日期
     * @return 更新行数（无对应行时为 0）
     */
    @Update("UPDATE map_quota_usage SET used_count = used_count + 1, update_time = NOW() "
            + "WHERE tenant_id = #{tenantId} AND provider = #{provider} AND usage_date = #{usageDate}")
    int incrementDaily(@Param("tenantId") Long tenantId, @Param("provider") String provider,
                       @Param("usageDate") LocalDate usageDate);
}
