package com.bluewhale.bi.infrastructure.persistence.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.bi.infrastructure.persistence.po.BiPreAggregatePo;
import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Param;

/**
 * 预聚合定义 Mapper。
 *
 * @author BlueWhale
 */
public interface BiPreAggregateMapper extends BaseMapper<BiPreAggregatePo> {

    /**
     * 物理删除预聚合定义。
     *
     * <p>唯一键 {@code uk_bi_pre_aggregate(tenant_id, agg_code, deleted)} 含 {@code deleted}，
     * 逻辑删除会让同编码的旧行累积，重新创建同编码时撞唯一键，因此物理删除。
     * 汇总表由服务端在删除前显式删除，属于可重建的派生数据。</p>
     *
     * @param id 主键
     * @return 影响行数
     */
    @Delete("DELETE FROM bi_pre_aggregate WHERE id = #{id}")
    int deletePhysically(@Param("id") Long id);
}
