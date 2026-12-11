package com.bluewhale.bi.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.BiSubscription;
import com.bluewhale.bi.domain.model.BiSubscriptionRecipient;
import com.bluewhale.bi.domain.repository.BiSubscriptionRepository;
import com.bluewhale.bi.infrastructure.persistence.mapper.BiSubscriptionMapper;
import com.bluewhale.bi.infrastructure.persistence.po.BiSubscriptionPo;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;

/**
 * 订阅仓储实现（MyBatis-Plus，租户级隔离）。
 *
 * <p>渠道落逗号串、接收人落 JSON：两者都只随订阅整体读写，不参与查询条件；
 * 接收人解析失败视为配置损坏直接报错——静默按空接收人推送会变成「订阅成功但没人收到」。</p>
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class BiSubscriptionRepositoryImpl implements BiSubscriptionRepository {

    private final BiSubscriptionMapper mapper;

    /** 配置 JSON 编解码（自带实例，不依赖容器里的 ObjectMapper） */
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Override
    public List<BiSubscription> page(Integer status, int current, int size) {
        Page<BiSubscriptionPo> page = mapper.selectPage(new Page<>(current, size), wrapper(status));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(Integer status) {
        Long total = mapper.selectCount(wrapper(status));
        return total == null ? 0L : total;
    }

    @Override
    public Optional<BiSubscription> findById(Long id) {
        return Optional.ofNullable(mapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<BiSubscription> findByName(String name) {
        if (!StringUtils.hasText(name)) {
            return Optional.empty();
        }
        return Optional.ofNullable(mapper.selectOne(new LambdaQueryWrapper<BiSubscriptionPo>()
                .eq(BiSubscriptionPo::getSubName, name))).map(this::toDomain);
    }

    @Override
    public List<BiSubscription> listSchedulable() {
        return mapper.selectList(new LambdaQueryWrapper<BiSubscriptionPo>()
                        .eq(BiSubscriptionPo::getStatus, 1)
                        .orderByAsc(BiSubscriptionPo::getId))
                .stream().map(this::toDomain).toList();
    }

    @Override
    public void insert(BiSubscription subscription) {
        BiSubscriptionPo po = new BiSubscriptionPo();
        fill(po, subscription);
        mapper.insert(po);
        subscription.setId(po.getId());
        subscription.setCreateTime(po.getCreateTime());
        subscription.setUpdateTime(po.getUpdateTime());
    }

    @Override
    public void update(BiSubscription subscription) {
        BiSubscriptionPo po = new BiSubscriptionPo();
        po.setId(subscription.getId());
        fill(po, subscription);
        mapper.updateById(po);
    }

    @Override
    public void deleteById(Long id) {
        mapper.deleteById(id);
    }

    @Override
    public boolean claimSchedule(Long id, LocalDateTime expected, LocalDateTime next) {
        LambdaUpdateWrapper<BiSubscriptionPo> wrapper = new LambdaUpdateWrapper<>();
        wrapper.set(BiSubscriptionPo::getLastScheduleAt, next).eq(BiSubscriptionPo::getId, id);
        if (expected == null) {
            wrapper.isNull(BiSubscriptionPo::getLastScheduleAt);
        } else {
            wrapper.eq(BiSubscriptionPo::getLastScheduleAt, expected);
        }
        return mapper.update(null, wrapper) > 0;
    }

    /**
     * 构造列表查询条件。
     *
     * @param status 状态过滤（可空）
     * @return 查询条件
     */
    private LambdaQueryWrapper<BiSubscriptionPo> wrapper(Integer status) {
        LambdaQueryWrapper<BiSubscriptionPo> wrapper = new LambdaQueryWrapper<>();
        if (status != null) {
            wrapper.eq(BiSubscriptionPo::getStatus, status);
        }
        wrapper.orderByDesc(BiSubscriptionPo::getId);
        return wrapper;
    }

    /**
     * 实体转领域对象。
     *
     * @param po 实体
     * @return 订阅
     */
    private BiSubscription toDomain(BiSubscriptionPo po) {
        BiSubscription subscription = new BiSubscription();
        subscription.setId(po.getId());
        subscription.setTenantId(po.getTenantId());
        subscription.setName(po.getSubName());
        subscription.setTargetType(po.getTargetType());
        subscription.setChartId(po.getChartId());
        subscription.setDashboardId(po.getDashboardId());
        subscription.setCron(po.getCron());
        subscription.setChannels(readChannels(po.getChannels()));
        subscription.setRecipients(readRecipients(po.getRecipientsJson()));
        subscription.setStatus(po.getStatus() == null ? 0 : po.getStatus());
        subscription.setLastStatus(po.getLastStatus());
        subscription.setLastError(po.getLastError());
        subscription.setLastSendAt(po.getLastSendAt());
        subscription.setLastScheduleAt(po.getLastScheduleAt());
        subscription.setDescription(po.getDescription());
        subscription.setCreateTime(po.getCreateTime());
        subscription.setUpdateTime(po.getUpdateTime());
        return subscription;
    }

    /**
     * 领域对象写入实体。
     *
     * @param po 实体
     * @param subscription 订阅
     */
    private void fill(BiSubscriptionPo po, BiSubscription subscription) {
        po.setTenantId(subscription.getTenantId());
        po.setSubName(subscription.getName());
        po.setTargetType(subscription.getTargetType());
        po.setChartId(subscription.getChartId());
        po.setDashboardId(subscription.getDashboardId());
        po.setCron(subscription.getCron());
        po.setChannels(String.join(",", subscription.getChannels()));
        po.setRecipientsJson(writeJson(subscription.getRecipients()));
        po.setStatus(subscription.getStatus());
        po.setLastStatus(subscription.getLastStatus());
        po.setLastError(subscription.getLastError());
        po.setLastSendAt(subscription.getLastSendAt());
        po.setLastScheduleAt(subscription.getLastScheduleAt());
        po.setDescription(subscription.getDescription());
    }

    /**
     * 解析渠道串。
     *
     * @param channels 逗号分隔渠道
     * @return 渠道列表
     */
    private List<String> readChannels(String channels) {
        if (!StringUtils.hasText(channels)) {
            return new ArrayList<>();
        }
        return Arrays.stream(channels.split(","))
                .map(String::trim)
                .filter(StringUtils::hasText)
                .toList();
    }

    /**
     * 解析接收人 JSON。
     *
     * @param json JSON 文本
     * @return 接收人列表
     */
    private List<BiSubscriptionRecipient> readRecipients(String json) {
        if (!StringUtils.hasText(json)) {
            return new ArrayList<>();
        }
        try {
            List<BiSubscriptionRecipient> recipients = objectMapper.readValue(json,
                    new TypeReference<List<BiSubscriptionRecipient>>() {
                    });
            return recipients == null ? new ArrayList<>() : recipients;
        } catch (Exception exception) {
            throw BiErrorCode.exception(BiErrorCode.SUBSCRIPTION_RECIPIENT_INVALID,
                    "接收人配置解析失败：" + exception.getMessage());
        }
    }

    /**
     * 序列化接收人。
     *
     * @param recipients 接收人列表
     * @return JSON 文本
     */
    private String writeJson(List<BiSubscriptionRecipient> recipients) {
        try {
            return objectMapper.writeValueAsString(recipients == null ? List.of() : recipients);
        } catch (Exception exception) {
            throw BiErrorCode.exception(BiErrorCode.SUBSCRIPTION_RECIPIENT_INVALID,
                    "接收人配置序列化失败：" + exception.getMessage());
        }
    }
}
