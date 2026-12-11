package com.bluewhale.bi.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.bi.domain.model.BiExtractRun;
import com.bluewhale.bi.domain.repository.BiExtractRunRepository;
import com.bluewhale.bi.infrastructure.persistence.mapper.BiExtractRunMapper;
import com.bluewhale.bi.infrastructure.persistence.po.BiExtractRunPo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * 抽取运行明细仓储实现。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class BiExtractRunRepositoryImpl implements BiExtractRunRepository {

    /** 单次查询条数上限 */
    private static final int MAX_LIMIT = 100;

    private final BiExtractRunMapper runMapper;

    @Override
    public void insert(BiExtractRun run) {
        BiExtractRunPo po = new BiExtractRunPo();
        po.setTaskId(run.getTaskId());
        po.setDatasetId(run.getDatasetId());
        po.setTriggerType(run.getTriggerType());
        po.setExtractMode(run.getExtractMode());
        po.setStatus(run.getStatus());
        po.setReadRows(run.getReadRows());
        po.setWrittenRows(run.getWrittenRows());
        po.setWatermarkBefore(run.getWatermarkBefore());
        po.setWatermarkAfter(run.getWatermarkAfter());
        po.setCostMs(run.getCostMs());
        po.setErrorMessage(run.getErrorMessage());
        po.setStartedAt(run.getStartedAt());
        po.setFinishedAt(run.getFinishedAt());
        runMapper.insert(po);
        run.setId(po.getId());
        run.setCreateTime(po.getCreateTime());
    }

    @Override
    public List<BiExtractRun> listByTaskId(Long taskId, int limit) {
        int size = Math.min(Math.max(limit, 1), MAX_LIMIT);
        List<BiExtractRunPo> records = runMapper.selectList(new LambdaQueryWrapper<BiExtractRunPo>()
                .eq(BiExtractRunPo::getTaskId, taskId)
                .orderByDesc(BiExtractRunPo::getId)
                .last("LIMIT " + size));
        return records.stream().map(this::toDomain).toList();
    }

    /**
     * 实体转领域对象。
     *
     * @param po 实体
     * @return 运行明细
     */
    private BiExtractRun toDomain(BiExtractRunPo po) {
        BiExtractRun run = new BiExtractRun();
        run.setId(po.getId());
        run.setTaskId(po.getTaskId());
        run.setDatasetId(po.getDatasetId());
        run.setTriggerType(po.getTriggerType());
        run.setExtractMode(po.getExtractMode());
        run.setStatus(po.getStatus());
        run.setReadRows(po.getReadRows() == null ? 0L : po.getReadRows());
        run.setWrittenRows(po.getWrittenRows() == null ? 0L : po.getWrittenRows());
        run.setWatermarkBefore(po.getWatermarkBefore());
        run.setWatermarkAfter(po.getWatermarkAfter());
        run.setCostMs(po.getCostMs() == null ? 0L : po.getCostMs());
        run.setErrorMessage(po.getErrorMessage());
        run.setStartedAt(po.getStartedAt());
        run.setFinishedAt(po.getFinishedAt());
        run.setCreateTime(po.getCreateTime());
        return run;
    }
}
