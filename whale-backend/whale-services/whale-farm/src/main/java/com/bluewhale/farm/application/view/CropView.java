package com.bluewhale.farm.application.view;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 作物视图：玩家端与管理端共用。
 *
 * @author BlueWhale
 */
@Data
public class CropView {

    /** 主键 */
    private Long id;

    /** 作物编码 */
    private String cropCode;

    /** 中文名 */
    private String nameZh;

    /** 英文名 */
    private String nameEn;

    /** 适种季 0–3 */
    private int season;

    /** 全熟秒数 */
    private int growSeconds;

    /** 全熟毫秒（未浇水） */
    private long growMs;

    /** 浇水缩短比例 */
    private double waterBoost;

    /** 收获数量 */
    private int yieldAmount;

    /** 苗期颜色文本 */
    private String leafColor;

    /** 成熟颜色文本 */
    private String ripeColor;

    /** 植株高度（米） */
    private double plantHeight;

    /** 茎粗（米） */
    private double stemWidth;

    /** 叶片数量 */
    private int leafCount;

    /** 叶宽（米） */
    private double leafWidth;

    /** 叶长（米） */
    private double leafLength;

    /** 果实直径（米，0 表示无果实） */
    private double fruitSize;

    /** 苗期颜色整数 */
    private int leaf;

    /** 成熟颜色整数 */
    private int ripe;

    /** 图标地址 */
    private String iconUrl;

    /** 是否启用 */
    private boolean enabled;

    /** 排序号 */
    private int sortNo;

    /** 说明 */
    private String description;

    /** 创建时间 */
    private LocalDateTime createTime;

    /** 更新时间 */
    private LocalDateTime updateTime;
}
