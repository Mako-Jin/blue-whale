package com.bluewhale.file.service;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.file.config.FileProperties;
import com.bluewhale.file.domain.file.repository.TenantQuotaRepository;
import com.bluewhale.file.domain.model.vo.TenantQuotaSetting;
import com.bluewhale.file.model.result.FileQuotaSettingsResult;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * 租户差异化配额设置：租户覆盖表优先，无记录或表不可用时回落全局配置。
 *
 * <p>配额覆盖表是「增强项」而不是上传链路的依赖项：查询失败时按全局配置放行，
 * 只输出告警，避免一个设置表故障让所有租户无法上传。全局默认租户/桶上限本身
 * 为 0（不限），因此降级不会无声收紧或放开既有行为。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class TenantQuotaService {

    private final TenantQuotaRepository tenantQuotaRepository;
    private final FileProperties fileProperties;

    /**
     * 查询当前租户的生效设置
     *
     * @return 设置与来源（全局 / 租户覆盖）
     */
    public FileQuotaSettingsResult currentSettings() {
        Long tenantId = TenantContext.get();
        long tenantBytes = fileProperties.getQuota().getTenantBytes();
        long bucketBytes = fileProperties.getQuota().getBucketBytes();
        if (tenantId == null) {
            return new FileQuotaSettingsResult(null, tenantBytes, bucketBytes,
                    FileQuotaSettingsResult.SOURCE_GLOBAL);
        }
        return tenantQuotaRepository.findByTenantId(tenantId)
                .map(setting -> new FileQuotaSettingsResult(tenantId, setting.tenantBytes(),
                        setting.bucketBytes(), FileQuotaSettingsResult.SOURCE_OVERRIDE))
                .orElseGet(() -> new FileQuotaSettingsResult(tenantId, tenantBytes, bucketBytes,
                        FileQuotaSettingsResult.SOURCE_GLOBAL));
    }

    /**
     * 取生效的租户配额：预检与仓储临界区共用，避免口径漂移
     *
     * @return 租户配额字节数；{@code <=0} 不限
     */
    public long effectiveTenantBytes() {
        Long tenantId = TenantContext.get();
        if (tenantId == null) {
            return fileProperties.getQuota().getTenantBytes();
        }
        try {
            return tenantQuotaRepository.findByTenantId(tenantId)
                    .map(TenantQuotaSetting::tenantBytes)
                    .orElseGet(() -> fileProperties.getQuota().getTenantBytes());
        } catch (RuntimeException ex) {
            log.warn("租户配额设置读取失败，按全局配置放行: tenantId={}", tenantId, ex);
            return fileProperties.getQuota().getTenantBytes();
        }
    }

    /**
     * 取生效的单桶配额，容错口径同 {@link #effectiveTenantBytes()}
     *
     * @return 单桶配额字节数；{@code <=0} 不限
     */
    public long effectiveBucketBytes() {
        Long tenantId = TenantContext.get();
        if (tenantId == null) {
            return fileProperties.getQuota().getBucketBytes();
        }
        try {
            return tenantQuotaRepository.findByTenantId(tenantId)
                    .map(TenantQuotaSetting::bucketBytes)
                    .orElseGet(() -> fileProperties.getQuota().getBucketBytes());
        } catch (RuntimeException ex) {
            log.warn("桶配额设置读取失败，按全局配置放行: tenantId={}", tenantId, ex);
            return fileProperties.getQuota().getBucketBytes();
        }
    }

    /**
     * 保存当前租户的配额覆盖设置
     *
     * @param tenantBytes 租户配额；{@code <=0} 表示不限
     * @param bucketBytes 单桶配额；{@code <=0} 表示不限
     * @return 保存后的生效设置
     */
    public FileQuotaSettingsResult save(long tenantBytes, long bucketBytes) {
        if (tenantBytes < 0 || bucketBytes < 0) {
            throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "file.quota.settings.negative",
                    "配额不能为负数");
        }
        Long tenantId = TenantContext.requireId();
        tenantQuotaRepository.save(new TenantQuotaSetting(tenantId, tenantBytes, bucketBytes));
        return currentSettings();
    }
}
