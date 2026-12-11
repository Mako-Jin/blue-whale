package com.bluewhale.bi.application.command;

import com.bluewhale.bi.domain.model.PreAggregateMeasure;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

/**
 * 预聚合新增 / 编辑命令。
 *
 * <p>维度与度量由服务端按数据集字段校验；度量只接受可二次汇总的聚合
 * （SUM / COUNT / MAX / MIN），AVG 与 COUNT_DISTINCT 在汇总结果上无法正确合并。</p>
 *
 * @author BlueWhale
 */
@Data
public class PreAggregateSaveCommand {

    /** 数据集主键 */
    @NotNull(message = "数据集不能为空")
    private Long datasetId;

    /** 预聚合编码（租户内唯一） */
    @NotBlank(message = "编码不能为空")
    @Pattern(regexp = "^[A-Za-z][A-Za-z0-9_]{1,63}$", message = "编码必须是字母开头的 2-64 位标识符")
    private String code;

    /** 预聚合名称 */
    @NotBlank(message = "名称不能为空")
    @Size(max = 128, message = "名称最多 128 个字符")
    private String name;

    /** 维度字段键 */
    private List<String> dimensions;

    /** 度量字段与聚合方式 */
    private List<PreAggregateMeasure> measures;

    /** 刷新方式：MANUAL 手动 / CRON 定时 */
    @Pattern(regexp = "^(MANUAL|CRON)$", message = "刷新方式取值为 MANUAL 或 CRON")
    private String refreshMode;

    /** 定时刷新表达式 */
    @Size(max = 64, message = "调度表达式最多 64 个字符")
    private String cron;

    /** 状态：1 启用 / 0 停用 */
    private Integer status;

    /** 说明 */
    @Size(max = 500, message = "说明最多 500 个字符")
    private String description;
}
