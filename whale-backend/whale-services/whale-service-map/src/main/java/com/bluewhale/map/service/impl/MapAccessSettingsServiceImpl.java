package com.bluewhale.map.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.map.common.MapErrorCode;
import com.bluewhale.map.dto.MapAccessSettingSaveRequest;
import com.bluewhale.map.po.MapAccessSettingPo;
import com.bluewhale.map.mapper.MapAccessSettingMapper;
import com.bluewhale.map.service.MapAccessSettingsService;
import com.bluewhale.map.vo.MapAccessSettingVO;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * 地图服务调用方 IP 白名单实现。
 *
 * <p><b>空名单为什么放行。</b>白名单是「收紧」手段，首次部署时数据库里没有配置，
 * 若把空名单当成拒绝，服务会在地图配置完成之前就整体不可用。空即不限制，
 * 管理员填了第一条规则之后才开始拦截。</p>
 *
 * <p>规则支持单个 IPv4/IPv6 地址与 CIDR 网段（如 {@code 10.0.0.0/8}），
 * 以 {@code #} 开头的行视为注释。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class MapAccessSettingsServiceImpl implements MapAccessSettingsService {

    /** 只接受 IP 字面量，避免对配置内容做 DNS 解析 */
    private static final Pattern IP_LITERAL = Pattern.compile("[0-9a-fA-F:.]+");

    /** 配置 Mapper */
    private final MapAccessSettingMapper accessMapper;

    /** 生效规则快照 */
    private volatile List<IpRule> rules = List.of();

    /** 是否已完成首次装载（Flyway 建表可能晚于本 bean 初始化，首次访问时重试） */
    private volatile boolean loaded;

    /**
     * 启动时尝试装载规则；数据库不可用时不阻断启动（按不限制处理）
     */
    @PostConstruct
    public void init() {
        ensureLoaded();
    }

    /**
     * 确保规则已装载
     */
    private void ensureLoaded() {
        if (loaded) {
            return;
        }
        synchronized (this) {
            if (!loaded) {
                try {
                    refreshRules();
                } catch (RuntimeException ex) {
                    log.warn("地图 IP 白名单加载失败，暂不限制访问：{}", ex.getMessage());
                }
            }
        }
    }

    /**
     * {@inheritDoc}
     */
    @Override
    public MapAccessSettingVO get() {
        MapAccessSettingPo row = findRow();
        MapAccessSettingVO vo = new MapAccessSettingVO();
        String text = row == null ? null : row.getIpWhitelist();
        vo.setIpWhitelist(text);
        vo.setRuleCount(parseAll(text, false).size());
        vo.setUpdatedBy(row == null ? null : row.getUpdatedBy());
        vo.setUpdateTime(row == null ? null : row.getUpdateTime());
        return vo;
    }

    /**
     * {@inheritDoc}
     */
    @Override
    public MapAccessSettingVO save(MapAccessSettingSaveRequest request, Long operatorId) {
        String text = request.getIpWhitelist() == null ? "" : request.getIpWhitelist().trim();
        // 保存前做一次严格校验：一条写错的网段会让整个调用方被挡在门外
        parseAll(text, true);
        MapAccessSettingPo row = findRow();
        if (row == null) {
            row = new MapAccessSettingPo();
            row.setIpWhitelist(text);
            row.setUpdatedBy(operatorId);
            accessMapper.insert(row);
        } else {
            row.setIpWhitelist(text);
            row.setUpdatedBy(operatorId);
            accessMapper.updateById(row);
        }
        refreshRules();
        return get();
    }

    /**
     * {@inheritDoc}
     */
    @Override
    public boolean allowed(String clientIp) {
        ensureLoaded();
        List<IpRule> snapshot = rules;
        if (snapshot.isEmpty()) {
            return true;
        }
        if (!StringUtils.hasText(clientIp)) {
            return false;
        }
        try {
            byte[] address = InetAddress.getByName(normalize(clientIp)).getAddress();
            for (IpRule rule : snapshot) {
                if (rule.matches(address)) {
                    return true;
                }
            }
            return false;
        } catch (UnknownHostException ex) {
            log.debug("无法解析调用方 IP：{}", clientIp);
            return false;
        }
    }

    /**
     * 从数据库重载规则
     */
    private void refreshRules() {
        MapAccessSettingPo row = findRow();
        this.rules = List.copyOf(parseAll(row == null ? null : row.getIpWhitelist(), false));
        this.loaded = true;
    }

    /**
     * 查询单行配置
     *
     * @return 配置行；不存在返回 {@code null}
     */
    private MapAccessSettingPo findRow() {
        return accessMapper.selectOne(new LambdaQueryWrapper<MapAccessSettingPo>().last("LIMIT 1"));
    }

    /**
     * 解析多行白名单
     *
     * @param text   原始文本
     * @param strict 是否对非法行抛错（保存时严格，加载时跳过）
     * @return 规则列表
     */
    private static List<IpRule> parseAll(String text, boolean strict) {
        List<IpRule> parsed = new ArrayList<>();
        if (!StringUtils.hasText(text)) {
            return parsed;
        }
        for (String line : text.split("\\R")) {
            String value = line.trim();
            if (value.isEmpty() || value.startsWith("#")) {
                continue;
            }
            try {
                parsed.add(parseRule(value));
            } catch (RuntimeException ex) {
                if (strict) {
                    throw new BizException(MapErrorCode.ACCESS_SETTING_INVALID, "map.access.invalid-rule",
                            "IP 白名单存在无法解析的规则：" + value, value);
                }
                log.warn("忽略无法解析的 IP 白名单规则：{}", value);
            }
        }
        return parsed;
    }

    /**
     * 解析单条 IP/CIDR 规则
     *
     * @param value 规则文本
     * @return 规则
     */
    private static IpRule parseRule(String value) {
        int slash = value.indexOf('/');
        String ipPart = slash < 0 ? value : value.substring(0, slash);
        if (!IP_LITERAL.matcher(ipPart).matches()) {
            throw new IllegalArgumentException("not an ip literal");
        }
        byte[] address;
        try {
            address = InetAddress.getByName(ipPart).getAddress();
        } catch (UnknownHostException ex) {
            throw new IllegalArgumentException("unresolvable ip", ex);
        }
        int prefix = slash < 0 ? address.length * 8 : Integer.parseInt(value.substring(slash + 1));
        if (prefix < 0 || prefix > address.length * 8) {
            throw new IllegalArgumentException("invalid prefix");
        }
        return new IpRule(address, prefix);
    }

    /**
     * 去掉 IPv6 方括号与端口
     *
     * @param clientIp 原始 IP
     * @return 规整后的 IP
     */
    private static String normalize(String clientIp) {
        String value = clientIp.trim();
        if (value.startsWith("[")) {
            int end = value.indexOf(']');
            if (end > 0) {
                value = value.substring(1, end);
            }
        }
        return value;
    }

    /**
     * 一条白名单规则：网络地址 + 前缀长度。
     *
     * @param network 网络地址字节
     * @param prefix  前缀长度（位）
     */
    private record IpRule(byte[] network, int prefix) {

        /**
         * 判断地址是否命中本规则
         *
         * @param address 待判断地址
         * @return 命中返回 {@code true}
         */
        boolean matches(byte[] address) {
            if (address.length != network.length) {
                return false;
            }
            int fullBytes = prefix / 8;
            int remainingBits = prefix % 8;
            for (int i = 0; i < fullBytes; i++) {
                if (address[i] != network[i]) {
                    return false;
                }
            }
            if (remainingBits > 0) {
                int mask = 0xFF << (8 - remainingBits) & 0xFF;
                return (address[fullBytes] & mask) == (network[fullBytes] & mask);
            }
            return true;
        }
    }
}
