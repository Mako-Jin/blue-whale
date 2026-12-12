package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.service.BiQueryAuditService;
import com.bluewhale.bi.application.support.QueryAuditEntry;
import com.bluewhale.bi.domain.model.BiQueryLog;
import com.bluewhale.bi.domain.repository.BiQueryLogRepository;
import com.bluewhale.common.context.RequestContextHolder;
import com.bluewhale.common.tenant.TenantContext;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;

/**
 * 查询审计写入实现。
 *
 * <p>所有摘要统一用 SHA-256（十六进制 64 字符），审计表不保存 SQL 与参数原文。
 * 租户上下文在写入前显式切换，写完后恢复，避免污染调用线程（嵌入/开放通道）。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class BiQueryAuditServiceImpl implements BiQueryAuditService {

    /** 拦截原因最大长度（与表字段一致） */
    private static final int MAX_REASON_LENGTH = 255;

    /** 用户代理最大长度（与表字段一致） */
    private static final int MAX_USER_AGENT_LENGTH = 512;

    /** IP 最大长度（与表字段一致） */
    private static final int MAX_IP_LENGTH = 64;

    private final BiQueryLogRepository queryLogRepository;

    /** 参数摘要序列化器（服务内自持） */
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Override
    public void record(QueryAuditEntry entry) {
        write(entry, null);
    }

    @Override
    public void recordBlocked(QueryAuditEntry entry, String reason) {
        write(entry, StringUtils.hasText(reason) ? reason : "未指明原因的拦截");
    }

    /**
     * 组装并写入审计日志（失败只记日志）。
     *
     * @param entry 审计条目
     * @param blockedReason 拦截原因（为空表示放行）
     */
    private void write(QueryAuditEntry entry, String blockedReason) {
        if (entry == null || entry.getTenantId() == null) {
            log.warn("BI 查询审计跳过：租户未知, channel={}, blocked={}",
                    entry == null ? null : entry.getChannel(), blockedReason);
            return;
        }
        BiQueryLog record = new BiQueryLog();
        record.setTenantId(entry.getTenantId());
        record.setUserId(entry.getUserId() == null ? RequestContextHolder.getUserId() : entry.getUserId());
        record.setDashboardId(entry.getDashboardId());
        record.setChartId(entry.getChartId());
        record.setDatasetId(entry.getDatasetId());
        record.setShareCode(entry.getShareCode());
        record.setChannel(entry.getChannel());
        record.setCostMs(entry.getCostMs());
        record.setRowCount(entry.getRowCount());
        record.setParamsDigest(sha256(paramsJson(entry.getParams())));
        record.setScopeDigest(sha256(scopeText(entry)));
        record.setClientIp(truncate(entry.getClientIp(), MAX_IP_LENGTH));
        record.setUserAgent(truncate(entry.getUserAgent(), MAX_USER_AGENT_LENGTH));
        record.setAnonymous(entry.isAnonymous());
        record.setBlockedReason(truncate(blockedReason, MAX_REASON_LENGTH));
        record.setSqlDigest(sha256(entry.getSql()));
        Long previous = TenantContext.get();
        TenantContext.set(entry.getTenantId());
        try {
            queryLogRepository.insert(record);
        } catch (RuntimeException exception) {
            log.error("BI 查询审计写入失败：channel={}, datasetId={}, dashboardId={}",
                    entry.getChannel(), entry.getDatasetId(), entry.getDashboardId(), exception);
        } finally {
            TenantContext.set(previous);
        }
    }

    /**
     * 序列化参数（空参数返回 {@code null}）。
     *
     * @param params 参数
     * @return JSON 文本
     */
    private String paramsJson(List<Object> params) {
        if (params == null || params.isEmpty()) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(params);
        } catch (JsonProcessingException exception) {
            return String.valueOf(params);
        }
    }

    /**
     * 组装数据范围摘要原文。
     *
     * @param entry 审计条目
     * @return 摘要原文；范围缺失返回 {@code null}
     */
    private String scopeText(QueryAuditEntry entry) {
        if (!StringUtils.hasText(entry.getScopeType())) {
            return null;
        }
        String text = entry.getScopeType().trim().toUpperCase(java.util.Locale.ROOT)
                + ":tenant=" + entry.getTenantId();
        if (StringUtils.hasText(entry.getScopeKey())) {
            text = text + ":" + entry.getScopeKey().trim();
        }
        return text;
    }

    /**
     * 计算 SHA-256 十六进制摘要。
     *
     * @param value 原文
     * @return 摘要；原文为空返回 {@code null}
     */
    private String sha256(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            log.error("BI 查询审计摘要失败：SHA-256 不可用", exception);
            return null;
        }
    }

    /**
     * 截断超长文本。
     *
     * @param value 原文
     * @param maxLength 最大长度
     * @return 截断后的文本
     */
    private String truncate(String value, int maxLength) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.length() <= maxLength ? trimmed : trimmed.substring(0, maxLength);
    }
}
