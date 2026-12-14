package com.bluewhale.map.mapper;

import com.baomidou.mybatisplus.annotation.InterceptorIgnore;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.map.po.MapGeocodeCachePo;
import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Update;

import java.time.LocalDateTime;

/**
 * 解析缓存 Mapper。
 *
 * @author BlueWhale
 */
public interface MapGeocodeCacheMapper extends BaseMapper<MapGeocodeCachePo> {

    /**
     * 命中计数 +1
     *
     * <p>单独一条 UPDATE 而不是「查出来再改回去」：命中计数是纯统计量，
     * 并发下丢几个数无所谓，但为此加锁或重试会拖慢每一次读缓存。</p>
     *
     * <p>调用方按采样率调用（见 {@code MapCacheSupport#countHit}），所以 {@code hit_count}
     * 是采样值：估算真实命中数要乘回采样率。</p>
     *
     * @param id 缓存主键
     * @return 影响行数
     */
    @Update("UPDATE map_geocode_cache SET hit_count = hit_count + 1 WHERE id = #{id}")
    int increaseHit(@Param("id") Long id);

    /**
     * 物理删除已过期超过宽限期的缓存行。
     *
     * <p><b>为什么显式屏蔽租户插件</b>：清理是全局动作，而插件在 {@code TenantContext}
     * 为空时本来就跳过条件（fail-open）；一旦这条链路将来被挂上线程上下文，就会静默退化成
     * 「只清当前租户」。写成显式忽略，行为不再取决于「运行时刚好没有上下文」。</p>
     *
     * <p>{@code LIMIT} 是防爆阀：首次清理可能面对几十万行存量，一条大 DELETE 会长时间持锁
     * 并撑大 undo，调用方按批循环删除。</p>
     *
     * @param cutoff 截止时间（过期时间早于它的行被删）
     * @param limit  单批上限
     * @return 实际删除行数
     */
    @InterceptorIgnore(tenantLine = "true")
    @Delete("DELETE FROM map_geocode_cache WHERE expire_time < #{cutoff} LIMIT #{limit}")
    int deleteExpired(@Param("cutoff") LocalDateTime cutoff, @Param("limit") int limit);
}
