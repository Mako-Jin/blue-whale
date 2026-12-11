package com.bluewhale.bi.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.bi.domain.model.BiDatasetField;
import com.bluewhale.bi.domain.model.DatasetFieldType;
import com.bluewhale.bi.domain.repository.BiDatasetFieldRepository;
import com.bluewhale.bi.infrastructure.persistence.mapper.BiDatasetFieldMapper;
import com.bluewhale.bi.infrastructure.persistence.po.BiDatasetFieldPo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * 数据集字段仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class BiDatasetFieldRepositoryImpl implements BiDatasetFieldRepository {

    private final BiDatasetFieldMapper fieldMapper;

    @Override
    public List<BiDatasetField> listByDatasetId(Long datasetId) {
        return fieldMapper.selectList(new LambdaQueryWrapper<BiDatasetFieldPo>()
                        .eq(BiDatasetFieldPo::getDatasetId, datasetId)
                        .orderByAsc(BiDatasetFieldPo::getSortNo)
                        .orderByAsc(BiDatasetFieldPo::getId))
                .stream().map(this::toDomain).toList();
    }

    @Override
    public void replace(Long datasetId, List<BiDatasetField> fields) {
        fieldMapper.deletePhysicallyByDatasetId(datasetId);
        for (BiDatasetField field : fields) {
            BiDatasetFieldPo po = new BiDatasetFieldPo();
            po.setDatasetId(datasetId);
            fill(po, field);
            fieldMapper.insert(po);
            field.setId(po.getId());
            field.setDatasetId(datasetId);
        }
    }

    /**
     * 实体转领域对象。
     *
     * @param po 实体
     * @return 字段
     */
    private BiDatasetField toDomain(BiDatasetFieldPo po) {
        BiDatasetField field = new BiDatasetField();
        field.setId(po.getId());
        field.setDatasetId(po.getDatasetId());
        field.setFieldKey(po.getFieldKey());
        field.setFieldLabel(po.getFieldLabel());
        field.setSqlType(po.getSqlType());
        field.setFieldType(parseType(po.getFieldType()));
        field.setAggDefault(po.getAggDefault());
        field.setFormat(po.getFormat());
        field.setUnit(po.getUnit());
        field.setSensitive(po.getSensitiveFlag() != null && po.getSensitiveFlag() == 1);
        field.setSortNo(po.getSortNo() == null ? 0 : po.getSortNo());
        return field;
    }

    /**
     * 领域对象写入实体。
     *
     * @param po 实体
     * @param field 字段
     */
    private void fill(BiDatasetFieldPo po, BiDatasetField field) {
        po.setFieldKey(field.getFieldKey());
        po.setFieldLabel(field.getFieldLabel());
        po.setSqlType(field.getSqlType());
        po.setFieldType(field.getFieldType() == null
                ? DatasetFieldType.DIMENSION.name() : field.getFieldType().name());
        po.setAggDefault(field.getAggDefault());
        po.setFormat(field.getFormat());
        po.setUnit(field.getUnit());
        po.setSensitiveFlag(field.isSensitive() ? 1 : 0);
        po.setSortNo(field.getSortNo());
    }

    /**
     * 解析字段类型文本。
     *
     * @param value 字段类型文本
     * @return 字段类型；未知值回落为维度
     */
    private DatasetFieldType parseType(String value) {
        if (value == null) {
            return DatasetFieldType.DIMENSION;
        }
        try {
            return DatasetFieldType.valueOf(value);
        } catch (IllegalArgumentException exception) {
            return DatasetFieldType.DIMENSION;
        }
    }
}
