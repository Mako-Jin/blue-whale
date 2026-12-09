package com.bluewhale.farm.domain.model;

import java.time.LocalDateTime;

/**
 * 四季值对象：0 春 / 1 夏 / 2 秋 / 3 冬。
 *
 * <p>服务端按公历月份划分季节，客户端不再自行判定，避免本地时钟与服务器不一致。</p>
 *
 * @author BlueWhale
 */
public final class Season {

    /** 春季 */
    public static final int SPRING = 0;

    /** 夏季 */
    public static final int SUMMER = 1;

    /** 秋季 */
    public static final int AUTUMN = 2;

    /** 冬季 */
    public static final int WINTER = 3;

    /**
     * 私有构造器：值对象工具类，禁止实例化。
     */
    private Season() {
    }

    /**
     * 按给定时间计算季节。
     *
     * <p>3–5 月春、6–8 月夏、9–11 月秋、12–2 月冬。</p>
     *
     * @param now 服务端当前时间
     * @return 季节下标
     */
    public static int of(LocalDateTime now) {
        int month = now.getMonthValue();
        if (month >= 3 && month <= 5) {
            return SPRING;
        }
        if (month >= 6 && month <= 8) {
            return SUMMER;
        }
        if (month >= 9 && month <= 11) {
            return AUTUMN;
        }
        return WINTER;
    }
}
