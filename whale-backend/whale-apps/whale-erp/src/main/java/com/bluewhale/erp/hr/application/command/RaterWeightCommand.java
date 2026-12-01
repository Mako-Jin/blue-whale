package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 配置 360 评估人权重命令。
 *
 * @author BlueWhale
 */
@Data
public class RaterWeightCommand {

    /** 自评权重 */
    @NotNull
    private BigDecimal selfWeight;

    /** 上级评估权重 */
    @NotNull
    private BigDecimal managerWeight;

    /** 同事评估权重 */
    @NotNull
    private BigDecimal peerWeight;
}
