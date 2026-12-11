package com.bluewhale.bi.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.bi.domain.model.BiExtractCheck;
import com.bluewhale.bi.domain.repository.BiExtractCheckRepository;
import com.bluewhale.bi.infrastructure.persistence.mapper.BiExtractCheckMapper;
import com.bluewhale.bi.infrastructure.persistence.po.BiExtractCheckPo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * 抽取对账记录仓储实现。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class BiExtractCheckRepositoryImpl implements BiExtractCheckRepository {

    /** 单次查询条数上限 */
    private static final int MAX_LIMIT = 100;

    private final BiExtractCheckMapper checkMapper;

    @Override
    public void insert(BiExtractCheck check) {
        BiExtractCheckPo po = new BiExtractCheckPo();
        po.setTaskId(check.getTaskId());
        po.setDatasetId(check.getDatasetId());
        po.setCheckType(check.getCheckType());
        po.setWatermarkUpper(check.getWatermarkUpper());
        po.setSourceRows(check.getSourceRows());
        po.setTargetRows(check.getTargetRows());
        po.setSourceSum(check.getSourceSum());
        po.setTargetSum(check.getTargetSum());
        po.setMatched(check.isMatched() ? 1 : 0);
        po.setMessage(check.getMessage());
        po.setCheckedAt(check.getCheckedAt());
        checkMapper.insert(po);
        check.setId(po.getId());
        check.setCreateTime(po.getCreateTime());
    }

    @Override
    public List<BiExtractCheck> listByTaskId(Long taskId, int limit) {
        int size = Math.min(Math.max(limit, 1), MAX_LIMIT);
        List<BiExtractCheckPo> records = checkMapper.selectList(new LambdaQueryWrapper<BiExtractCheckPo>()
                .eq(BiExtractCheckPo::getTaskId, taskId)
                .orderByDesc(BiExtractCheckPo::getId)
                .last("LIMIT " + size));
        return records.stream().map(this::toDomain).toList();
    }

    /**
     * 实体转领域对象。
     *
     * @param po 实体
     * @return 对账记录
     */
    private BiExtractCheck toDomain(BiExtractCheckPo po) {
        BiExtractCheck check = new BiExtractCheck();
        check.setId(po.getId());
        check.setTaskId(po.getTaskId());
        check.setDatasetId(po.getDatasetId());
        check.setCheckType(po.getCheckType());
        check.setWatermarkUpper(po.getWatermarkUpper());
        check.setSourceRows(po.getSourceRows() == null ? 0L : po.getSourceRows());
        check.setTargetRows(po.getTargetRows() == null ? 0L : po.getTargetRows());
        check.setSourceSum(po.getSourceSum());
        check.setTargetSum(po.getTargetSum());
        check.setMatched(po.getMatched() != null && po.getMatched() == 1);
        check.setMessage(po.getMessage());
        check.setCheckedAt(po.getCheckedAt());
        check.setCreateTime(po.getCreateTime());
        return check;
    }
}
