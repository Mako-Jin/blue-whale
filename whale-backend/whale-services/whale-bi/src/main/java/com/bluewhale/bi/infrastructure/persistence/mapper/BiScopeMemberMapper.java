package com.bluewhale.bi.infrastructure.persistence.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.bi.infrastructure.persistence.po.BiScopeMemberPo;
import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Param;

/**
 * BI 数据集范围映射 Mapper。
 *
 * <p>映射是纯配置数据，删除走<b>物理删除</b>：唯一键是
 * {@code (dataset_id, subject_type, subject_id, scope_value)}，逻辑删除会让
 * 「删掉再加回来」永远撞唯一键。</p>
 *
 * @author BlueWhale
 */
public interface BiScopeMemberMapper extends BaseMapper<BiScopeMemberPo> {

    /**
     * 物理删除单条映射。
     *
     * @param id 主键
     * @return 影响行数
     */
    @Delete("DELETE FROM bi_scope_member WHERE id = #{id}")
    int deletePhysicallyById(@Param("id") Long id);

    /**
     * 物理删除数据集下的全部映射。
     *
     * @param datasetId 数据集主键
     * @return 影响行数
     */
    @Delete("DELETE FROM bi_scope_member WHERE dataset_id = #{datasetId}")
    int deletePhysicallyByDatasetId(@Param("datasetId") Long datasetId);
}
