package com.bluewhale.farm.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * 作物目录实体，对应表 {@code fm_crop}（平台级共享）。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("fm_crop")
public class CropEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 作物编码 */
    private String cropCode;

    /** 中文名 */
    private String nameZh;

    /** 英文名 */
    private String nameEn;

    /** 适种季 */
    private Integer season;

    /** 全熟秒数 */
    private Integer growSeconds;

    /** 浇水缩短比例 */
    private Double waterBoost;

    /** 收获数量 */
    private Integer yieldAmount;

    /** 苗期颜色 */
    private String leafColor;

    /** 成熟颜色 */
    private String ripeColor;

    /** 植株高度（米） */
    private Double plantHeight;

    /** 茎粗（米） */
    private Double stemWidth;

    /** 叶片数量 */
    private Integer leafCount;

    /** 叶宽（米） */
    private Double leafWidth;

    /** 叶长（米） */
    private Double leafLength;

    /** 果实直径（米，0 表示无果实） */
    private Double fruitSize;

    /** 图标地址 */
    private String iconUrl;

    /** 是否启用 */
    private Integer enabled;

    /** 排序号 */
    private Integer sortNo;

    /** 说明 */
    private String description;
}
