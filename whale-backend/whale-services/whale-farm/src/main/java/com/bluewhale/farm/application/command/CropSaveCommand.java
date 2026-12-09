package com.bluewhale.farm.application.command;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 管理端作物新增 / 编辑命令。
 *
 * @author BlueWhale
 */
@Data
public class CropSaveCommand {

    /** 作物编码：小写字母开头，可含数字与下划线 */
    @NotBlank(message = "作物编码不能为空")
    @Pattern(regexp = "^[a-z][a-z0-9_]{1,31}$", message = "作物编码须小写字母开头，长度 2-32")
    private String cropCode;

    /** 中文名 */
    @NotBlank(message = "中文名不能为空")
    @Size(max = 64, message = "中文名最多 64 个字符")
    private String nameZh;

    /** 英文名 */
    @NotBlank(message = "英文名不能为空")
    @Size(max = 64, message = "英文名最多 64 个字符")
    private String nameEn;

    /** 适种季 0–3 */
    @NotNull(message = "适种季不能为空")
    @Min(value = 0, message = "适种季取值为 0-3")
    @Max(value = 3, message = "适种季取值为 0-3")
    private Integer season;

    /** 全熟秒数 */
    @NotNull(message = "生长秒数不能为空")
    @Min(value = 1, message = "生长秒数至少 1 秒")
    @Max(value = 86400, message = "生长秒数最多 86400 秒")
    private Integer growSeconds;

    /** 浇水缩短比例 */
    @NotNull(message = "浇水缩短比例不能为空")
    @DecimalMin(value = "0", message = "浇水缩短比例取值为 0-0.9")
    @DecimalMax(value = "0.9", message = "浇水缩短比例取值为 0-0.9")
    private Double waterBoost;

    /** 收获数量 */
    @NotNull(message = "收获数量不能为空")
    @Min(value = 1, message = "收获数量至少 1")
    @Max(value = 999, message = "收获数量最多 999")
    private Integer yieldAmount;

    /** 苗期颜色 */
    @NotBlank(message = "苗期颜色不能为空")
    @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "颜色须为 #RRGGBB")
    private String leafColor;

    /** 成熟颜色 */
    @NotBlank(message = "成熟颜色不能为空")
    @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "颜色须为 #RRGGBB")
    private String ripeColor;

    /** 植株高度（米） */
    @NotNull(message = "植株高度不能为空")
    @DecimalMin(value = "0.2", message = "植株高度取值为 0.2-2.0 米")
    @DecimalMax(value = "2.0", message = "植株高度取值为 0.2-2.0 米")
    private Double plantHeight;

    /** 茎粗（米） */
    @NotNull(message = "茎粗不能为空")
    @DecimalMin(value = "0.02", message = "茎粗取值为 0.02-0.20 米")
    @DecimalMax(value = "0.20", message = "茎粗取值为 0.02-0.20 米")
    private Double stemWidth;

    /** 叶片数量 */
    @NotNull(message = "叶片数量不能为空")
    @Min(value = 1, message = "叶片数量取值为 1-8")
    @Max(value = 8, message = "叶片数量取值为 1-8")
    private Integer leafCount;

    /** 叶宽（米） */
    @NotNull(message = "叶宽不能为空")
    @DecimalMin(value = "0.05", message = "叶宽取值为 0.05-0.60 米")
    @DecimalMax(value = "0.60", message = "叶宽取值为 0.05-0.60 米")
    private Double leafWidth;

    /** 叶长（米） */
    @NotNull(message = "叶长不能为空")
    @DecimalMin(value = "0.10", message = "叶长取值为 0.10-1.00 米")
    @DecimalMax(value = "1.00", message = "叶长取值为 0.10-1.00 米")
    private Double leafLength;

    /** 果实直径（米，0 表示无果实） */
    @NotNull(message = "果实直径不能为空")
    @DecimalMin(value = "0", message = "果实直径取值为 0-1.00 米")
    @DecimalMax(value = "1.00", message = "果实直径取值为 0-1.00 米")
    private Double fruitSize;

    /** 图标地址 */
    @Size(max = 512, message = "图标地址最多 512 个字符")
    private String iconUrl;

    /** 是否启用；新增缺省为 true，编辑缺省保持原值 */
    private Boolean enabled;

    /** 排序号 */
    @Min(value = 0, message = "排序号不能为负数")
    private Integer sortNo;

    /** 说明 */
    @Size(max = 500, message = "说明最多 500 个字符")
    private String description;
}
