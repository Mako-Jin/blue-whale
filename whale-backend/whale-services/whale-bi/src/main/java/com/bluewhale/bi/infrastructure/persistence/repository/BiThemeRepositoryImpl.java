package com.bluewhale.bi.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.bi.domain.model.BiTheme;
import com.bluewhale.bi.domain.repository.BiThemeRepository;
import com.bluewhale.bi.infrastructure.persistence.mapper.BiThemeMapper;
import com.bluewhale.bi.infrastructure.persistence.po.BiThemePo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * 主题仓储实现。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class BiThemeRepositoryImpl implements BiThemeRepository {

    private final BiThemeMapper themeMapper;

    @Override
    public List<BiTheme> page(String keyword, Integer status, int current, int size) {
        Page<BiThemePo> page = themeMapper.selectPage(new Page<>(current, size), wrapper(keyword, status));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(String keyword, Integer status) {
        Long total = themeMapper.selectCount(wrapper(keyword, status));
        return total == null ? 0L : total;
    }

    @Override
    public Optional<BiTheme> findById(Long id) {
        return Optional.ofNullable(themeMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<BiTheme> findByCode(String code) {
        if (!StringUtils.hasText(code)) {
            return Optional.empty();
        }
        List<BiThemePo> records = themeMapper.selectList(new LambdaQueryWrapper<BiThemePo>()
                .eq(BiThemePo::getThemeCode, code.trim())
                .last("LIMIT 1"));
        return records.isEmpty() ? Optional.empty() : Optional.of(toDomain(records.get(0)));
    }

    @Override
    public List<BiTheme> listEnabled() {
        return themeMapper.selectList(new LambdaQueryWrapper<BiThemePo>()
                        .eq(BiThemePo::getStatus, 1)
                        .orderByDesc(BiThemePo::getIsDefault)
                        .orderByAsc(BiThemePo::getThemeCode))
                .stream().map(this::toDomain).toList();
    }

    @Override
    public void insert(BiTheme theme) {
        BiThemePo po = new BiThemePo();
        fill(po, theme);
        po.setVersion(1L);
        themeMapper.insert(po);
        theme.setId(po.getId());
        theme.setVersion(po.getVersion());
        theme.setCreateTime(po.getCreateTime());
        theme.setUpdateTime(po.getUpdateTime());
    }

    @Override
    public boolean update(BiTheme theme) {
        BiThemePo po = new BiThemePo();
        po.setId(theme.getId());
        po.setVersion(theme.getVersion());
        fill(po, theme);
        int rows = themeMapper.updateById(po);
        if (rows == 0) {
            return false;
        }
        theme.setVersion(theme.getVersion() + 1);
        return true;
    }

    @Override
    public void deleteById(Long id) {
        themeMapper.deleteById(id);
    }

    @Override
    public void clearDefault(Long keepId) {
        LambdaUpdateWrapper<BiThemePo> wrapper = new LambdaUpdateWrapper<BiThemePo>()
                .set(BiThemePo::getIsDefault, 0)
                .eq(BiThemePo::getIsDefault, 1);
        if (keepId != null) {
            wrapper.ne(BiThemePo::getId, keepId);
        }
        themeMapper.update(null, wrapper);
    }

    /**
     * 构造列表查询条件。
     *
     * @param keyword 关键字（编码/名称）
     * @param status 状态过滤
     * @return 查询条件
     */
    private LambdaQueryWrapper<BiThemePo> wrapper(String keyword, Integer status) {
        LambdaQueryWrapper<BiThemePo> wrapper = new LambdaQueryWrapper<>();
        if (status != null) {
            wrapper.eq(BiThemePo::getStatus, status);
        }
        if (StringUtils.hasText(keyword)) {
            String like = keyword.trim();
            wrapper.and(inner -> inner.like(BiThemePo::getThemeCode, like)
                    .or().like(BiThemePo::getThemeName, like));
        }
        wrapper.orderByDesc(BiThemePo::getIsDefault).orderByAsc(BiThemePo::getThemeCode);
        return wrapper;
    }

    /**
     * 实体转领域对象。
     *
     * @param po 实体
     * @return 主题
     */
    private BiTheme toDomain(BiThemePo po) {
        BiTheme theme = new BiTheme();
        theme.setId(po.getId());
        theme.setTenantId(po.getTenantId());
        theme.setCode(po.getThemeCode());
        theme.setName(po.getThemeName());
        theme.setTokensJson(po.getTokensJson());
        theme.setDefault(po.getIsDefault() != null && po.getIsDefault() == 1);
        theme.setStatus(po.getStatus() == null ? 1 : po.getStatus());
        theme.setDescription(po.getDescription());
        theme.setVersion(po.getVersion() == null ? 1L : po.getVersion());
        theme.setCreateTime(po.getCreateTime());
        theme.setUpdateTime(po.getUpdateTime());
        return theme;
    }

    /**
     * 领域对象写入实体。
     *
     * @param po 实体
     * @param theme 主题
     */
    private void fill(BiThemePo po, BiTheme theme) {
        po.setThemeCode(theme.getCode());
        po.setThemeName(theme.getName());
        po.setTokensJson(theme.getTokensJson());
        po.setIsDefault(theme.isDefault() ? 1 : 0);
        po.setStatus(theme.getStatus());
        po.setDescription(theme.getDescription());
    }
}
