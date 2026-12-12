package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.command.OpenAppSaveCommand;
import com.bluewhale.bi.application.command.OpenAppUpdateCommand;
import com.bluewhale.bi.application.service.BiOpenAppService;
import com.bluewhale.bi.application.view.OpenAppSecretView;
import com.bluewhale.bi.application.view.OpenAppView;
import com.bluewhale.bi.config.BiProperties;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.model.BiOpenApp;
import com.bluewhale.bi.domain.repository.BiDatasetRepository;
import com.bluewhale.bi.domain.repository.BiOpenAppRepository;
import com.bluewhale.bi.domain.security.BiSecretCipher;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

/**
 * 开放 API 应用用例实现。
 *
 * <p>AppKey 与 AppSecret 均服务端随机生成；secret 以 AES-256-GCM 密文落库，
 * 明文只在创建 / 轮换响应中出现一次。AppKey 绑定当前租户，调用方不得自报 tenantId。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class BiOpenAppServiceImpl implements BiOpenAppService {

    /** 单页最多返回条数 */
    private static final int MAX_PAGE_SIZE = 200;

    /** 支持的最大数据范围 */
    private static final Set<String> SCOPES = Set.of("TENANT", "ALL");

    /** AppSecret 字节数 */
    private static final int SECRET_BYTES = 32;

    /** 白名单最多数据集数（受命令 4096 字符上限约束） */
    private static final int MAX_DATASETS = 200;

    /** 随机源 */
    private static final SecureRandom RANDOM = new SecureRandom();

    private final BiOpenAppRepository openAppRepository;

    private final BiDatasetRepository datasetRepository;

    private final BiSecretCipher secretCipher;

    private final BiProperties properties;

    @Override
    public PageResult<OpenAppView> page(int current, int size, String keyword, Integer status) {
        TenantContext.requireId();
        int pageNo = Math.max(current, 1);
        int pageSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        List<OpenAppView> records = openAppRepository.page(keyword, status, pageNo, pageSize)
                .stream().map(this::toView).toList();
        return PageResult.of(records, openAppRepository.count(keyword, status), pageNo, pageSize);
    }

    @Override
    public OpenAppView detail(Long id) {
        TenantContext.requireId();
        return toView(requireApp(id));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public OpenAppSecretView create(OpenAppSaveCommand command) {
        TenantContext.requireId();
        String secret = randomSecret();
        BiOpenApp app = new BiOpenApp();
        app.setAppKey(generateAppKey());
        app.setAppName(command.getAppName().trim());
        app.setSecretCipher(secretCipher.encrypt(secret));
        app.setMaxScope(normalizeScope(command.getMaxScope()));
        app.setDatasetWhitelist(normalizeDatasets(command.getDatasetWhitelist()));
        app.setRateLimit(resolveRateLimit(command.getRateLimit()));
        app.setStatus(1);
        app.setDescription(textOrNull(command.getDescription()));
        try {
            openAppRepository.insert(app);
        } catch (DuplicateKeyException exception) {
            throw BiErrorCode.exception(BiErrorCode.OPEN_APP_KEY_CONFLICT);
        }
        return toSecretView(app, secret);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public OpenAppView update(Long id, OpenAppUpdateCommand command) {
        TenantContext.requireId();
        BiOpenApp app = requireApp(id);
        if (app.getVersion() != command.getVersion()) {
            throw BiErrorCode.exception(BiErrorCode.OPEN_APP_VERSION_CONFLICT);
        }
        app.setAppName(command.getAppName().trim());
        app.setMaxScope(normalizeScope(command.getMaxScope()));
        app.setDatasetWhitelist(normalizeDatasets(command.getDatasetWhitelist()));
        app.setRateLimit(resolveRateLimit(command.getRateLimit()));
        if (command.getStatus() != null) {
            app.setStatus(command.getStatus() == 1 ? 1 : 0);
        }
        app.setDescription(textOrNull(command.getDescription()));
        if (!openAppRepository.update(app)) {
            throw BiErrorCode.exception(BiErrorCode.OPEN_APP_VERSION_CONFLICT);
        }
        return toView(app);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void delete(Long id) {
        TenantContext.requireId();
        requireApp(id);
        openAppRepository.deleteById(id);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public OpenAppSecretView rotateSecret(Long id) {
        TenantContext.requireId();
        BiOpenApp app = requireApp(id);
        String secret = randomSecret();
        app.setSecretCipher(secretCipher.encrypt(secret));
        if (!openAppRepository.update(app)) {
            throw BiErrorCode.exception(BiErrorCode.OPEN_APP_VERSION_CONFLICT);
        }
        return toSecretView(app, secret);
    }

    /**
     * 校验并归一化最大数据范围。
     *
     * @param raw 原始值
     * @return 归一化范围
     */
    private String normalizeScope(String raw) {
        String scope = StringUtils.hasText(raw) ? raw.trim().toUpperCase(Locale.ROOT) : "TENANT";
        if (!SCOPES.contains(scope)) {
            throw BiErrorCode.exception(BiErrorCode.OPEN_APP_CONFIG_INVALID, "数据范围只支持 TENANT / ALL");
        }
        return scope;
    }

    /**
     * 归一化数据集白名单（数字主键，去重并校验存在）。
     *
     * <p>只校验「格式 + 存在」不校验权限：白名单是「收窄」而不是「授权」，写错 ID 的后果是
     * 调用方永远拿不到数据（403），所以保存期就把不存在的 ID 拦下来，避免线上排查半天。</p>
     *
     * @param raw 原始白名单
     * @return 归一化白名单；空输入返回 {@code null}
     */
    private String normalizeDatasets(String raw) {
        if (!StringUtils.hasText(raw)) {
            return null;
        }
        Set<String> datasets = new LinkedHashSet<>();
        for (String item : raw.split("[,;\\s]+")) {
            String value = item == null ? "" : item.trim();
            if (value.isEmpty()) {
                continue;
            }
            if (!value.matches("\\d{1,19}")) {
                throw BiErrorCode.exception(BiErrorCode.OPEN_APP_CONFIG_INVALID,
                        "数据集白名单只接受数据集 ID：" + item);
            }
            datasets.add(value);
        }
        if (datasets.isEmpty()) {
            return null;
        }
        if (datasets.size() > MAX_DATASETS) {
            throw BiErrorCode.exception(BiErrorCode.OPEN_APP_CONFIG_INVALID,
                    "数据集白名单最多 " + MAX_DATASETS + " 个");
        }
        Set<Long> ids = new LinkedHashSet<>();
        for (String value : datasets) {
            ids.add(parseDatasetId(value));
        }
        Set<Long> existing = new LinkedHashSet<>();
        for (BiDataset dataset : datasetRepository.listByIds(ids)) {
            existing.add(dataset.getId());
        }
        for (String value : datasets) {
            if (!existing.contains(Long.parseLong(value))) {
                throw BiErrorCode.exception(BiErrorCode.OPEN_APP_CONFIG_INVALID,
                        "数据集白名单包含不存在的数据集：" + value);
            }
        }
        return String.join(",", datasets);
    }

    /**
     * 解析数据集 ID（超出 long 范围按配置非法处理）。
     *
     * @param value 原始文本
     * @return 数据集 ID
     */
    private Long parseDatasetId(String value) {
        try {
            return Long.parseLong(value);
        } catch (NumberFormatException exception) {
            throw BiErrorCode.exception(BiErrorCode.OPEN_APP_CONFIG_INVALID,
                    "数据集 ID 超出范围：" + value);
        }
    }

    /**
     * 解析限流值（未配置回落默认值）。
     *
     * @param rateLimit 限流
     * @return 限流（次/分钟）
     */
    private int resolveRateLimit(Integer rateLimit) {
        return rateLimit == null ? properties.getOpenApi().getDefaultRateLimit() : rateLimit;
    }

    /**
     * 生成 AppKey。
     *
     * @return AppKey
     */
    private String generateAppKey() {
        return "bi_" + UUID.randomUUID().toString().replace("-", "").substring(0, 24);
    }

    /**
     * 生成 AppSecret（32 字节 Base64URL 无填充）。
     *
     * @return AppSecret
     */
    private String randomSecret() {
        byte[] bytes = new byte[SECRET_BYTES];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    /**
     * 按主键加载应用。
     *
     * @param id 主键
     * @return 应用
     */
    private BiOpenApp requireApp(Long id) {
        if (id == null) {
            throw BiErrorCode.exception(BiErrorCode.OPEN_APP_NOT_FOUND);
        }
        return openAppRepository.findById(id)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.OPEN_APP_NOT_FOUND));
    }

    /**
     * 装配应用视图。
     *
     * @param app 应用
     * @return 应用视图
     */
    private OpenAppView toView(BiOpenApp app) {
        OpenAppView view = new OpenAppView();
        view.setId(app.getId());
        view.setAppKey(app.getAppKey());
        view.setAppName(app.getAppName());
        view.setMaxScope(app.getMaxScope());
        view.setDatasetWhitelist(app.getDatasetWhitelist());
        view.setRateLimit(app.getRateLimit());
        view.setStatus(app.getStatus());
        view.setDescription(app.getDescription());
        view.setVersion(app.getVersion());
        view.setUpdateTime(app.getUpdateTime());
        return view;
    }

    /**
     * 装配密钥视图。
     *
     * @param app 应用
     * @param secret 明文密钥
     * @return 密钥视图
     */
    private OpenAppSecretView toSecretView(BiOpenApp app, String secret) {
        OpenAppSecretView view = new OpenAppSecretView();
        view.setId(app.getId());
        view.setAppName(app.getAppName());
        view.setAppKey(app.getAppKey());
        view.setAppSecret(secret);
        return view;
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

