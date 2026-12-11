package com.bluewhale.bi.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.bi.domain.model.BiFolder;
import com.bluewhale.bi.domain.repository.BiFolderRepository;
import com.bluewhale.bi.infrastructure.persistence.mapper.BiFolderMapper;
import com.bluewhale.bi.infrastructure.persistence.po.BiFolderPo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * 目录仓储实现。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class BiFolderRepositoryImpl implements BiFolderRepository {

    private final BiFolderMapper folderMapper;

    @Override
    public List<BiFolder> listAll() {
        return folderMapper.selectList(new LambdaQueryWrapper<BiFolderPo>()
                        .orderByAsc(BiFolderPo::getParentId)
                        .orderByAsc(BiFolderPo::getSortNo)
                        .orderByAsc(BiFolderPo::getId))
                .stream().map(this::toDomain).toList();
    }

    @Override
    public Optional<BiFolder> findById(Long id) {
        return Optional.ofNullable(folderMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<BiFolder> findByCode(String code) {
        if (!StringUtils.hasText(code)) {
            return Optional.empty();
        }
        List<BiFolderPo> records = folderMapper.selectList(new LambdaQueryWrapper<BiFolderPo>()
                .eq(BiFolderPo::getFolderCode, code.trim())
                .last("LIMIT 1"));
        return records.isEmpty() ? Optional.empty() : Optional.of(toDomain(records.get(0)));
    }

    @Override
    public void insert(BiFolder folder) {
        BiFolderPo po = new BiFolderPo();
        fill(po, folder);
        po.setVersion(1L);
        folderMapper.insert(po);
        folder.setId(po.getId());
        folder.setVersion(po.getVersion());
        folder.setCreateTime(po.getCreateTime());
        folder.setUpdateTime(po.getUpdateTime());
    }

    @Override
    public boolean update(BiFolder folder) {
        BiFolderPo po = new BiFolderPo();
        po.setId(folder.getId());
        po.setVersion(folder.getVersion());
        fill(po, folder);
        int rows = folderMapper.updateById(po);
        if (rows == 0) {
            return false;
        }
        folder.setVersion(folder.getVersion() + 1);
        return true;
    }

    @Override
    public void deleteById(Long id) {
        folderMapper.deleteById(id);
    }

    @Override
    public long countChildren(Long parentId) {
        Long total = folderMapper.selectCount(new LambdaQueryWrapper<BiFolderPo>()
                .eq(BiFolderPo::getParentId, parentId));
        return total == null ? 0L : total;
    }

    /**
     * 实体转领域对象。
     *
     * @param po 实体
     * @return 目录
     */
    private BiFolder toDomain(BiFolderPo po) {
        BiFolder folder = new BiFolder();
        folder.setId(po.getId());
        folder.setTenantId(po.getTenantId());
        folder.setParentId(po.getParentId() == null ? 0L : po.getParentId());
        folder.setCode(po.getFolderCode());
        folder.setName(po.getFolderName());
        folder.setSortNo(po.getSortNo() == null ? 0 : po.getSortNo());
        folder.setVersion(po.getVersion() == null ? 1L : po.getVersion());
        folder.setCreateTime(po.getCreateTime());
        folder.setUpdateTime(po.getUpdateTime());
        return folder;
    }

    /**
     * 领域对象写入实体。
     *
     * @param po 实体
     * @param folder 目录
     */
    private void fill(BiFolderPo po, BiFolder folder) {
        po.setParentId(folder.getParentId());
        po.setFolderCode(folder.getCode());
        po.setFolderName(folder.getName());
        po.setSortNo(folder.getSortNo());
    }
}
