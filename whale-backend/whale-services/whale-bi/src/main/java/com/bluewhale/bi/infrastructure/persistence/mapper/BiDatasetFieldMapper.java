package com.bluewhale.bi.infrastructure.persistence.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.bi.infrastructure.persistence.po.BiDatasetFieldPo;
import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Param;

/**
 * BI 数据集字段 Mapper。
 *
 * <p>字段元数据是可再生的派生数据，重新发现时<b>物理删除</b>旧行：表上的唯一键是
 * {@code (dataset_id, field_key)}（不含 deleted），逻辑删除会让同名字段无法重新写入。</p>
 *
 * @author BlueWhale
 */
public interface BiDatasetFieldMapper extends BaseMapper<BiDatasetFieldPo> {

    /**
     * 物理删除数据集下的全部字段。
     *
     * @param datasetId 数据集主键
     * @return 影响行数
     */
    @Delete("DELETE FROM bi_dataset_field WHERE dataset_id = #{datasetId}")
    int deletePhysicallyByDatasetId(@Param("datasetId") Long datasetId);
}
