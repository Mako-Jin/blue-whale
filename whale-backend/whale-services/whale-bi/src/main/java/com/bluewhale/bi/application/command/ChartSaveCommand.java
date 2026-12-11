package com.bluewhale.bi.application.command;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 图表新增 / 编辑命令（字段名与前端契约一致）。
 *
 * <p>槽位、样式、过滤都是 JSON 文本：服务端解析后走白名单校验，再序列化落库，
 * 因此前端多传的未知字段不会进入数据库。</p>
 *
 * @author BlueWhale
 */
@Data
public class ChartSaveCommand {

    /** 图表编码：小写字母开头，可含数字与下划线 */
    @NotBlank(message = "图表编码不能为空")
    @Pattern(regexp = "^[a-z][a-z0-9_]{1,63}$", message = "图表编码须小写字母开头，长度 2-64")
    private String code;

    /** 图表名称 */
    @NotBlank(message = "图表名称不能为空")
    @Size(max = 128, message = "图表名称最多 128 个字符")
    private String name;

    /** 所属数据集 */
    @NotNull(message = "数据集不能为空")
    private Long datasetId;

    /** 图表类型编码 */
    @NotBlank(message = "图表类型不能为空")
    @Size(max = 32, message = "图表类型编码最多 32 个字符")
    private String chartType;

    /** 槽位 JSON（维度/度量/排序） */
    @Size(max = 8000, message = "槽位配置最多 8000 个字符")
    private String slotJson;

    /** 样式 JSON（白名单 key） */
    @Size(max = 4000, message = "样式配置最多 4000 个字符")
    private String styleJson;

    /** 过滤条件 JSON */
    @Size(max = 4000, message = "过滤条件最多 4000 个字符")
    private String filterJson;

    /** TOP N（空表示不限） */
    @Min(value = 1, message = "TOP N 最小为 1")
    @Max(value = 1000, message = "TOP N 最大为 1000")
    private Integer topN;

    /** 说明 */
    @Size(max = 500, message = "说明最多 500 个字符")
    private String description;
}
