package com.bluewhale.map.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.map.common.MapErrorCode;
import com.bluewhale.map.config.MapProperties;
import com.bluewhale.map.config.MapSecretCipher;
import com.bluewhale.map.dto.MapProviderSettingSaveRequest;
import com.bluewhale.map.po.MapProviderSettingPo;
import com.bluewhale.map.po.MapQuotaMonthlyPo;
import com.bluewhale.map.mapper.MapProviderSettingMapper;
import com.bluewhale.map.mapper.MapQuotaMonthlyMapper;
import com.bluewhale.map.service.MapProviderSettingsService;
import com.bluewhale.map.vo.MapProviderSettingVO;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 地图供应商接入配置实现。
 *
 * <p><b>为什么在内存里留一份快照。</b>供应商适配器每次外呼都要拿 Key 与基址，
 * 若每次都查库解密，等于给每个地图请求加一次数据库往返；而配置变更本来就极少见。
 * 因此启动时装载、保存后重载，读路径只碰内存。</p>
 *
 * <p><b>生效优先级</b>：数据库启用行 &gt; 环境变量。数据库行停用（status=0）时
 * 视为未配置，不再回落到环境变量——否则「停用」在页面上无法真正生效。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class MapProviderSettingsServiceImpl implements MapProviderSettingsService {

    /** Key 来源：数据库密文 */
    private static final String SOURCE_DB = "DB";

    /** Key 来源：环境变量 */
    private static final String SOURCE_ENV = "ENV";

    /** Key 来源：未配置 */
    private static final String SOURCE_NONE = "NONE";

    /** 启用状态 */
    private static final int STATUS_ENABLED = 1;

    /** 不限额度标识 */
    private static final int UNLIMITED = 0;

    /** 剩余量「不限」的返回值 */
    private static final int REMAINING_UNLIMITED = -1;

    /** 配置 Mapper */
    private final MapProviderSettingMapper settingMapper;

    /** 月度用量 Mapper */
    private final MapQuotaMonthlyMapper monthlyMapper;

    /** 加解密工具 */
    private final MapSecretCipher cipher;

    /** 服务配置（环境变量与默认值来源） */
    private final MapProperties properties;

    /** 数据库配置快照 */
    private volatile Map<String, MapProviderSettingPo> rows = Map.of();

    /** 生效配置快照 */
    private volatile Map<String, MapProperties.ProviderConfig> resolved = Map.of();

    /** 是否已完成首次装载（Flyway 建表可能晚于本 bean 初始化，首次访问时重试） */
    private volatile boolean loaded;

    /**
     * 启动时尝试装载配置；数据库不可用不阻断启动，回落环境变量
     */
    @PostConstruct
    public void init() {
        ensureLoaded();
    }

    /**
     * 确保配置已装载
     */
    private void ensureLoaded() {
        if (loaded) {
            return;
        }
        synchronized (this) {
            if (!loaded) {
                reload();
            }
        }
    }

    /**
     * {@inheritDoc}
     */
    @Override
    public List<MapProviderSettingVO> list() {
        ensureLoaded();
        List<MapProviderSettingVO> list = new ArrayList<>();
        for (String provider : properties.getProviders().keySet()) {
            list.add(toVo(provider));
        }
        return list;
    }

    /**
     * {@inheritDoc}
     */
    @Override
    public MapProviderSettingVO save(String provider, MapProviderSettingSaveRequest request, Long operatorId) {
        MapProperties.ProviderConfig fallback = properties.getProviders().get(provider);
        if (fallback == null) {
            throw new BizException(MapErrorCode.PROVIDER_SETTING_INVALID, "map.provider.setting.unknown-provider",
                    "未知的地图供应商：" + provider, provider);
        }
        MapProviderSettingPo existing = findRow(provider);
        MapProviderSettingPo entity = existing == null ? new MapProviderSettingPo() : existing;
        entity.setProvider(provider);
        applyApiKey(entity, existing, request.getApiKey());
        entity.setBaseUrl(resolveBaseUrl(existing, fallback, request.getBaseUrl()));
        entity.setMonthlyQuota(resolveMonthlyQuota(existing, fallback, request.getMonthlyQuota()));
        entity.setStatus(resolveStatus(existing, request.getStatus()));
        entity.setVersion(nextVersion(existing));
        entity.setUpdatedBy(operatorId);
        if (existing == null) {
            settingMapper.insert(entity);
        } else {
            settingMapper.updateById(entity);
        }
        reload();
        return toVo(provider);
    }

    /**
     * {@inheritDoc}
     */
    @Override
    public MapProperties.ProviderConfig effective(String provider) {
        ensureLoaded();
        MapProperties.ProviderConfig config = resolved.get(provider);
        return config != null ? config : fallbackOf(provider);
    }

    /**
     * {@inheritDoc}
     */
    @Override
    public void reload() {
        Map<String, MapProviderSettingPo> loaded = new LinkedHashMap<>();
        try {
            for (MapProviderSettingPo row : settingMapper.selectList(null)) {
                if (row != null && StringUtils.hasText(row.getProvider())) {
                    loaded.put(row.getProvider(), row);
                }
            }
        } catch (RuntimeException ex) {
            log.warn("地图供应商配置加载失败，沿用旧快照：{}", ex.getMessage());
            return;
        }
        Map<String, MapProperties.ProviderConfig> snapshot = new LinkedHashMap<>();
        for (String provider : properties.getProviders().keySet()) {
            snapshot.put(provider, resolve(provider, loaded.get(provider)));
        }
        this.rows = Collections.unmodifiableMap(loaded);
        this.resolved = Collections.unmodifiableMap(snapshot);
        this.loaded = true;
    }

    /**
     * 处理 Key：新值加密写入；留空时保留原值（首次配置则回落环境变量）
     *
     * @param entity   待写入实体
     * @param existing 原配置行（可空）
     * @param apiKey   请求中的新 Key（可空）
     */
    private void applyApiKey(MapProviderSettingPo entity, MapProviderSettingPo existing, String apiKey) {
        if (StringUtils.hasText(apiKey)) {
            String trimmed = apiKey.trim();
            entity.setApiKeyCipher(cipher.encrypt(trimmed));
            entity.setApiKeyMasked(MapSecretCipher.mask(trimmed));
        } else if (existing == null) {
            entity.setApiKeyCipher(null);
            entity.setApiKeyMasked(null);
        }
    }

    /**
     * 解析基址：请求值 &gt; 原值 &gt; 环境变量
     *
     * @param existing 原配置行（可空）
     * @param fallback 环境变量配置
     * @param baseUrl  请求中的基址（可空）
     * @return 生效基址
     */
    private String resolveBaseUrl(MapProviderSettingPo existing, MapProperties.ProviderConfig fallback, String baseUrl) {
        if (StringUtils.hasText(baseUrl)) {
            return baseUrl.trim();
        }
        if (existing != null && StringUtils.hasText(existing.getBaseUrl())) {
            return existing.getBaseUrl();
        }
        if (!StringUtils.hasText(fallback.getBaseUrl())) {
            throw new BizException(MapErrorCode.PROVIDER_SETTING_INVALID, "map.provider.setting.base-url-required",
                    "接口基址不能为空");
        }
        return fallback.getBaseUrl();
    }

    /**
     * 解析月度上限：请求值 &gt; 原值 &gt; 环境变量
     *
     * @param existing     原配置行（可空）
     * @param fallback     环境变量配置
     * @param monthlyQuota 请求中的上限（可空）
     * @return 生效上限（0 表示不限）
     */
    private int resolveMonthlyQuota(MapProviderSettingPo existing, MapProperties.ProviderConfig fallback,
                                    Integer monthlyQuota) {
        if (monthlyQuota != null) {
            return monthlyQuota;
        }
        if (existing != null && existing.getMonthlyQuota() != null) {
            return existing.getMonthlyQuota();
        }
        return fallback.getMonthlyQuota();
    }

    /**
     * 解析状态：请求值 &gt; 原值 &gt; 默认启用
     *
     * @param existing 原配置行（可空）
     * @param status   请求中的状态（可空）
     * @return 状态
     */
    private int resolveStatus(MapProviderSettingPo existing, Integer status) {
        if (status != null) {
            return status;
        }
        if (existing != null && existing.getStatus() != null) {
            return existing.getStatus();
        }
        return STATUS_ENABLED;
    }

    /**
     * 计算下一版本号
     *
     * @param existing 原配置行（可空）
     * @return 版本号
     */
    private int nextVersion(MapProviderSettingPo existing) {
        if (existing == null) {
            return 1;
        }
        return existing.getVersion() == null ? 1 : existing.getVersion() + 1;
    }

    /**
     * 合并数据库行与环境变量，得到某供应商的生效配置
     *
     * @param provider 供应商名
     * @param row      数据库行（可空）
     * @return 生效配置
     */
    private MapProperties.ProviderConfig resolve(String provider, MapProviderSettingPo row) {
        MapProperties.ProviderConfig config = fallbackOf(provider);
        if (config == null || row == null) {
            return config;
        }
        if (row.getStatus() != null && row.getStatus() != STATUS_ENABLED) {
            // 停用即视为未配置：不再回落环境变量，否则页面上的「停用」形同虚设
            config.setKey(null);
            return config;
        }
        if (StringUtils.hasText(row.getBaseUrl())) {
            config.setBaseUrl(row.getBaseUrl());
        }
        if (row.getMonthlyQuota() != null) {
            config.setMonthlyQuota(row.getMonthlyQuota());
        }
        String key = cipher.decrypt(row.getApiKeyCipher());
        if (StringUtils.hasText(key)) {
            config.setKey(key);
        }
        return config;
    }

    /**
     * 按环境变量复制一份默认配置
     *
     * @param provider 供应商名
     * @return 配置副本；未知供应商返回 {@code null}
     */
    private MapProperties.ProviderConfig fallbackOf(String provider) {
        MapProperties.ProviderConfig source = properties.getProviders().get(provider);
        if (source == null) {
            return null;
        }
        MapProperties.ProviderConfig copy = new MapProperties.ProviderConfig();
        copy.setKey(source.getKey());
        copy.setBaseUrl(source.getBaseUrl());
        copy.setMonthlyQuota(source.getMonthlyQuota());
        copy.setConnectTimeoutMillis(source.getConnectTimeoutMillis());
        copy.setReadTimeoutMillis(source.getReadTimeoutMillis());
        return copy;
    }

    /**
     * 组装供应商视图
     *
     * @param provider 供应商名
     * @return 视图
     */
    private MapProviderSettingVO toVo(String provider) {
        MapProviderSettingPo row = rows.get(provider);
        MapProperties.ProviderConfig config = effective(provider);
        MapProviderSettingVO vo = new MapProviderSettingVO();
        vo.setProvider(provider);
        vo.setBaseUrl(config == null ? null : config.getBaseUrl());
        vo.setConfigured(config != null && StringUtils.hasText(config.getKey())
                && StringUtils.hasText(config.getBaseUrl()));
        vo.setMonthlyQuota(config == null ? UNLIMITED : config.getMonthlyQuota());
        vo.setStatus(row == null || row.getStatus() == null ? STATUS_ENABLED : row.getStatus());
        vo.setVersion(row == null || row.getVersion() == null ? 0 : row.getVersion());
        vo.setUpdatedBy(row == null ? null : row.getUpdatedBy());
        vo.setUpdateTime(row == null ? null : row.getUpdateTime());
        applyKeySource(vo, row);
        int limit = vo.getMonthlyQuota();
        int used = usedThisMonth(provider);
        vo.setUsedThisMonth(used);
        vo.setMonthlyLimit(limit);
        vo.setMonthlyRemaining(limit == UNLIMITED ? REMAINING_UNLIMITED : Math.max(limit - used, 0));
        return vo;
    }

    /**
     * 填充 Key 来源与脱敏值
     *
     * @param vo  视图
     * @param row 数据库行（可空）
     */
    private void applyKeySource(MapProviderSettingVO vo, MapProviderSettingPo row) {
        if (row != null && row.getStatus() != null && row.getStatus() == STATUS_ENABLED
                && StringUtils.hasText(row.getApiKeyCipher()) && cipher.decrypt(row.getApiKeyCipher()) != null) {
            vo.setKeyMasked(row.getApiKeyMasked());
            vo.setKeySource(SOURCE_DB);
            return;
        }
        MapProperties.ProviderConfig source = properties.getProviders().get(vo.getProvider());
        if (source != null && StringUtils.hasText(source.getKey())) {
            vo.setKeyMasked(MapSecretCipher.mask(source.getKey()));
            vo.setKeySource(SOURCE_ENV);
            return;
        }
        vo.setKeySource(SOURCE_NONE);
    }

    /**
     * 查询某供应商本月已用次数
     *
     * @param provider 供应商名
     * @return 已用次数
     */
    private int usedThisMonth(String provider) {
        try {
            MapQuotaMonthlyPo row = monthlyMapper.selectOne(new LambdaQueryWrapper<MapQuotaMonthlyPo>()
                    .eq(MapQuotaMonthlyPo::getProvider, provider)
                    .eq(MapQuotaMonthlyPo::getUsageMonth, YearMonth.now().toString())
                    .last("LIMIT 1"));
            return row == null || row.getUsedCount() == null ? 0 : row.getUsedCount();
        } catch (RuntimeException ex) {
            log.debug("月度用量查询失败：provider={}，原因={}", provider, ex.getMessage());
            return 0;
        }
    }

    /**
     * 查询某供应商的数据库配置行
     *
     * @param provider 供应商名
     * @return 配置行；不存在返回 {@code null}
     */
    private MapProviderSettingPo findRow(String provider) {
        return settingMapper.selectOne(new LambdaQueryWrapper<MapProviderSettingPo>()
                .eq(MapProviderSettingPo::getProvider, provider)
                .last("LIMIT 1"));
    }
}
