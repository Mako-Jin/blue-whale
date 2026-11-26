package com.bluewhale.pay.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.pay.mapper.stat.PayCurrencyAmountPo;
import com.bluewhale.pay.po.PayTransactionPo;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 支付/退款流水 Mapper。
 *
 * <p>流水表只追加不修改（每次支付或退款成功追一行），所以"今天退了多少"只能从这里取：
 * {@code pay_order.refund_amount} 是累计值，回答不了按天的问题。</p>
 *
 * @author BlueWhale
 */
@Mapper
public interface PayTransactionMapper extends BaseMapper<PayTransactionPo> {

    /**
     * 时间窗内成功退款金额，按币种分组（度支殿概览 T5.3）
     *
     * <p>{@code amount} 是原币金额，必须带 {@code currency} 分组：跨币种求和
     * 得到的数字没有含义，牌面也只能展示一种币种。</p>
     *
     * @param tenantId 租户 ID
     * @param from 起始时刻（含）
     * @param to 截止时刻（不含）
     * @return 每个币种一行（笔数 + 金额）；无数据时为空列表
     */
    @Select("SELECT currency AS currency, COUNT(*) AS orders, COALESCE(SUM(amount), 0) AS amount "
            + "FROM pay_transaction "
            + "WHERE tenant_id = #{tenantId} AND deleted = 0 "
            + "AND type = 'REFUND' AND status = 'SUCCESS' "
            + "AND create_time >= #{from} AND create_time < #{to} "
            + "GROUP BY currency")
    List<PayCurrencyAmountPo> sumRefundBetween(@Param("tenantId") Long tenantId,
                                               @Param("from") LocalDateTime from,
                                               @Param("to") LocalDateTime to);

    /**
     * 时间窗内支付失败的流水笔数（度支殿概览 T5.3）
     *
     * <p>只看 {@code type = 'PAY'}：退款失败是另一件事且量级小得多，
     * 混在一起会把渠道故障的信号稀释掉。</p>
     *
     * @param tenantId 租户 ID
     * @param from 起始时刻（含）
     * @param to 截止时刻（不含）
     * @return 失败笔数
     */
    @Select("SELECT COUNT(*) FROM pay_transaction "
            + "WHERE tenant_id = #{tenantId} AND deleted = 0 "
            + "AND type = 'PAY' AND status = 'FAILED' "
            + "AND create_time >= #{from} AND create_time < #{to}")
    long countFailedPayBetween(@Param("tenantId") Long tenantId,
                               @Param("from") LocalDateTime from,
                               @Param("to") LocalDateTime to);
}
