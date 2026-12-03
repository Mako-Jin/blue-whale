package com.bluewhale.map.mapper;

import com.baomidou.mybatisplus.annotation.InterceptorIgnore;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.map.entity.MapQuotaMonthly;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Update;

/**
 * 供应商月度配额用量 Mapper。
 *
 * <p>表无 tenant_id，屏蔽租户插件。</p>
 *
 * @author BlueWhale
 */
@InterceptorIgnore(tenantLine = "true")
public interface MapQuotaMonthlyMapper extends BaseMapper<MapQuotaMonthly> {

    /**
     * 原子占用一次月度配额。
     *
     * <p>{@code used_count < limitCount} 写在 WHERE 里靠数据库原子更新做准入判定，
     * 先查后改在并发下会一起通过检查。{@code limitCount = 0} 表示不限，单独放行。
     * 上限随配置实时变化，因此每次占用都顺带刷新 {@code limit_count}，页面读数不会滞后。</p>
     *
     * @param provider   供应商名
     * @param usageMonth 统计月份（YYYY-MM）
     * @param limitCount 本月上限（0 表示不限）
     * @return 占位成功返回 1，超配额返回 0
     */
    @Update("UPDATE map_quota_monthly SET used_count = used_count + 1, limit_count = #{limitCount}, "
            + "update_time = NOW() WHERE provider = #{provider} AND usage_month = #{usageMonth} "
            + "AND (#{limitCount} = 0 OR used_count < #{limitCount})")
    int tryConsume(@Param("provider") String provider, @Param("usageMonth") String usageMonth,
                   @Param("limitCount") int limitCount);
}
