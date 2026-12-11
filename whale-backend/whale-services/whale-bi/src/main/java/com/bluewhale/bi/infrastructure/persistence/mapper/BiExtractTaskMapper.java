package com.bluewhale.bi.infrastructure.persistence.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.bi.infrastructure.persistence.po.BiExtractTaskPo;
import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Param;

/**
 * 抽取任务 Mapper。
 *
 * @author BlueWhale
 */
public interface BiExtractTaskMapper extends BaseMapper<BiExtractTaskPo> {

    /**
     * 物理删除任务。
     *
     * <p>任务与数据集的关系由唯一键 {@code uk_bi_extract_task(tenant_id, dataset_id, deleted)}
     * 保证一对一；逻辑删除会让 {@code deleted=1} 的行累积，第二次重建任务（数据集
     * EXTRACT → DIRECT → EXTRACT）会撞唯一键，因此这里物理删除。运行与对账记录是
     * 仅追加的历史日志，不随任务删除。</p>
     *
     * @param id 主键
     * @return 影响行数
     */
    @Delete("DELETE FROM bi_extract_task WHERE id = #{id}")
    int deletePhysically(@Param("id") Long id);
}
