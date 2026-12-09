package com.bluewhale.farm.domain.model;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 作物目录项（管理员维护，平台级共享）。
 *
 * @author BlueWhale
 */
@Data
public class Crop {

    /** 主键 */
    private Long id;

    /** 作物编码（平台内唯一） */
    private String cropCode;

    /** 中文名 */
    private String nameZh;

    /** 英文名 */
    private String nameEn;

    /** 适种季：0 春 / 1 夏 / 2 秋 / 3 冬 */
    private int season;

    /** 未浇水时全熟所需秒数 */
    private int growSeconds;

    /** 浇水一次缩短的比例 */
    private double waterBoost;

    /** 收获数量 */
    private int yieldAmount;

    /** 苗期颜色（#RRGGBB） */
    private String leafColor;

    /** 成熟颜色（#RRGGBB） */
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

    /** 图标地址（可空） */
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

    /**
     * 未浇水时全熟所需毫秒。
     *
     * @return 毫秒数
     */
    public long growMs() {
        return Math.round(growSeconds * 1000.0);
    }

    /**
     * 苗期颜色的 RGB 整数。
     *
     * @return 0xRRGGBB
     */
    public int leafRgb() {
        return rgb(leafColor);
    }

    /**
     * 成熟颜色的 RGB 整数。
     *
     * @return 0xRRGGBB
     */
    public int ripeRgb() {
        return rgb(ripeColor);
    }

    /**
     * 把 #RRGGBB 文本转成整数。
     *
     * @param hex 颜色文本
     * @return RGB 整数；非法时返回白色
     */
    private int rgb(String hex) {
        if (hex == null || hex.length() != 7 || hex.charAt(0) != '#') {
            return 0xFFFFFF;
        }
        try {
            return Integer.parseInt(hex.substring(1), 16);
        } catch (NumberFormatException exception) {
            return 0xFFFFFF;
        }
    }
}
