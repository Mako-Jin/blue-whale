package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.command.ThemeSaveCommand;
import com.bluewhale.bi.application.service.BiThemeService;
import com.bluewhale.bi.application.view.ThemeView;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.BiTheme;
import com.bluewhale.bi.domain.repository.BiDashboardRepository;
import com.bluewhale.bi.domain.repository.BiThemeRepository;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.tenant.TenantContext;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;

/**
 * 主题用例实现。
 *
 * <p><b>默认主题唯一</b>：切换默认时先写新主题再清除其他主题标记；默认主题不允许停用，
 * 也不允许直接删除，必须先切换默认，避免「首次打开大屏没有主题可用」。</p>
 *
 * <p><b>引用保护</b>：被大屏引用的主题禁止删除，返回引用数量提示，不做级联清空。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class BiThemeServiceImpl implements BiThemeService {

    /** 单页最多返回条数 */
    private static final int MAX_PAGE_SIZE = 200;

    /** 状态：启用 */
    private static final int STATUS_ENABLED = 1;

    /** 状态：停用 */
    private static final int STATUS_DISABLED = 0;

    /** 空 token 默认值 */
    private static final String EMPTY_TOKENS = "{}";

    private final BiThemeRepository themeRepository;

    private final BiDashboardRepository dashboardRepository;

    /** token JSON 解析器（服务内自持） */
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Override
    public PageResult<ThemeView> page(int current, int size, String keyword, Integer status) {
        TenantContext.requireId();
        int pageNo = Math.max(current, 1);
        int pageSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        List<ThemeView> records = themeRepository.page(keyword, status, pageNo, pageSize)
                .stream().map(this::toView).toList();
        return PageResult.of(records, themeRepository.count(keyword, status), pageNo, pageSize);
    }

    @Override
    public List<ThemeView> options() {
        TenantContext.requireId();
        return themeRepository.listEnabled().stream().map(this::toView).toList();
    }

    @Override
    public ThemeView detail(Long id) {
        TenantContext.requireId();
        return toView(requireTheme(id));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ThemeView create(ThemeSaveCommand command) {
        TenantContext.requireId();
        if (themeRepository.findByCode(command.getCode()).isPresent()) {
            throw BiErrorCode.exception(BiErrorCode.THEME_CODE_CONFLICT);
        }
        BiTheme theme = new BiTheme();
        theme.setCode(command.getCode().trim());
        theme.setName(command.getName().trim());
        theme.setTokensJson(normalizeTokens(command.getTokensJson()));
        theme.setDefault(Boolean.TRUE.equals(command.getIsDefault()));
        theme.setStatus(command.getStatus() == null ? STATUS_ENABLED : command.getStatus());
        theme.setDescription(textOrNull(command.getDescription()));
        requireUsableDefault(theme);
        try {
            themeRepository.insert(theme);
        } catch (DuplicateKeyException exception) {
            throw BiErrorCode.exception(BiErrorCode.THEME_CODE_CONFLICT);
        }
        if (theme.isDefault()) {
            themeRepository.clearDefault(theme.getId());
        }
        return toView(theme);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ThemeView update(Long id, ThemeSaveCommand command) {
        TenantContext.requireId();
        BiTheme theme = requireTheme(id);
        if (command.getVersion() == null || theme.getVersion() != command.getVersion()) {
            throw BiErrorCode.exception(BiErrorCode.THEME_VERSION_CONFLICT);
        }
        if (!theme.getCode().equals(command.getCode()) && themeRepository.findByCode(command.getCode()).isPresent()) {
            throw BiErrorCode.exception(BiErrorCode.THEME_CODE_CONFLICT);
        }
        theme.setCode(command.getCode().trim());
        theme.setName(command.getName().trim());
        theme.setTokensJson(normalizeTokens(command.getTokensJson()));
        theme.setDefault(Boolean.TRUE.equals(command.getIsDefault()));
        theme.setStatus(command.getStatus() == null ? theme.getStatus() : command.getStatus());
        theme.setDescription(textOrNull(command.getDescription()));
        requireUsableDefault(theme);
        if (!themeRepository.update(theme)) {
            throw BiErrorCode.exception(BiErrorCode.THEME_VERSION_CONFLICT);
        }
        if (theme.isDefault()) {
            themeRepository.clearDefault(theme.getId());
        }
        return toView(theme);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void delete(Long id) {
        TenantContext.requireId();
        BiTheme theme = requireTheme(id);
        if (theme.isDefault()) {
            throw BiErrorCode.exception(BiErrorCode.THEME_CONFIG_INVALID, "默认主题不可删除，请先切换默认主题");
        }
        long referenced = dashboardRepository.countByThemeId(id);
        if (referenced > 0) {
            throw BiErrorCode.exception(BiErrorCode.THEME_IN_USE, referenced + " 块大屏正在使用该主题");
        }
        themeRepository.deleteById(id);
    }

    /**
     * 校验主题可用性：默认主题必须启用。
     *
     * @param theme 主题
     * @throws BizException 配置非法
     */
    private void requireUsableDefault(BiTheme theme) {
        if (theme.isDefault() && theme.getStatus() == STATUS_DISABLED) {
            throw BiErrorCode.exception(BiErrorCode.THEME_CONFIG_INVALID, "默认主题必须处于启用状态");
        }
    }

    /**
     * 校验并规范化 token JSON（必须是对象）。
     *
     * @param tokensJson 原始 token JSON
     * @return 规范化后的 JSON；空输入返回 {@code {}}
     * @throws BizException JSON 非法
     */
    private String normalizeTokens(String tokensJson) {
        if (!StringUtils.hasText(tokensJson)) {
            return EMPTY_TOKENS;
        }
        try {
            JsonNode node = objectMapper.readTree(tokensJson);
            if (node == null || !node.isObject()) {
                throw BiErrorCode.exception(BiErrorCode.THEME_CONFIG_INVALID, "主题 token 必须是 JSON 对象");
            }
            return objectMapper.writeValueAsString(node);
        } catch (JsonProcessingException exception) {
            throw BiErrorCode.exception(BiErrorCode.THEME_CONFIG_INVALID, "主题 token 不是合法 JSON");
        }
    }

    /**
     * 装配主题视图。
     *
     * @param theme 主题
     * @return 主题视图
     */
    private ThemeView toView(BiTheme theme) {
        ThemeView view = new ThemeView();
        view.setId(theme.getId());
        view.setCode(theme.getCode());
        view.setName(theme.getName());
        view.setTokensJson(theme.getTokensJson());
        view.setDefaultTheme(theme.isDefault());
        view.setStatus(theme.getStatus());
        view.setDescription(theme.getDescription());
        view.setVersion(theme.getVersion());
        view.setCreateTime(theme.getCreateTime());
        view.setUpdateTime(theme.getUpdateTime());
        return view;
    }

    /**
     * 按主键加载主题。
     *
     * @param id 主键
     * @return 主题
     * @throws BizException 不存在
     */
    private BiTheme requireTheme(Long id) {
        if (id == null) {
            throw BiErrorCode.exception(BiErrorCode.THEME_NOT_FOUND);
        }
        return themeRepository.findById(id)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.THEME_NOT_FOUND));
    }

    /**
     * 文本归一化（空白返回 {@code null}）。
     *
     * @param value 原始文本
     * @return 去空白文本或 {@code null}
     */
    private String textOrNull(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }
}
