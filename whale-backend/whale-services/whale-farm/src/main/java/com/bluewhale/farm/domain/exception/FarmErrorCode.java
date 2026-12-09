package com.bluewhale.farm.domain.exception;

import com.bluewhale.common.core.exception.BizException;

import java.util.Map;

/**
 * 农庄服务业务错误码（HTTP 状态由全局异常处理器映射，业务码随响应体返回）。
 *
 * <p>段位约定：{@code 410xx} 业务校验失败，{@code 414xx} 资源不存在，
 * {@code 419xx} 状态冲突与并发冲突。</p>
 *
 * @author BlueWhale
 */
public final class FarmErrorCode {

    /** 菜畦下标越界 */
    public static final int PLOT_INDEX_INVALID = 41001;

    /** 菜畦已有作物 */
    public static final int PLOT_NOT_EMPTY = 41002;

    /** 作物不存在或已停用 */
    public static final int CROP_UNKNOWN = 41003;

    /** 作物未启用 */
    public static final int CROP_DISABLED = 41004;

    /** 作物不适宜当前季节 */
    public static final int CROP_OUT_OF_SEASON = 41005;

    /** 菜畦为空 */
    public static final int PLOT_EMPTY = 41006;

    /** 该菜畦已经浇过水 */
    public static final int ALREADY_WATERED = 41007;

    /** 作物尚未成熟 */
    public static final int NOT_RIPE = 41008;

    /** 作物已成熟，无需浇水 */
    public static final int ALREADY_RIPE = 41009;

    /** 作物编码格式非法 */
    public static final int CROP_CODE_INVALID = 41010;

    /** 作物参数非法 */
    public static final int CROP_PARAM_INVALID = 41011;

    /** 不能访问或操作自己的农庄 */
    public static final int OWN_FARM_NOT_ALLOWED = 41012;

    /** 没有可偷的收成 */
    public static final int NOTHING_TO_STEAL = 41013;

    /** 这块地本次种植已经偷过了 */
    public static final int ALREADY_STOLEN = 41014;

    /** 这块地本次种植已经帮浇过了 */
    public static final int ALREADY_HELPED_WATERED = 41015;

    /** 今日偷菜次数已用完 */
    public static final int STEAL_LIMIT_REACHED = 41016;

    /** 今日帮浇次数已用完 */
    public static final int HELP_LIMIT_REACHED = 41017;

    /** 作物不存在 */
    public static final int CROP_NOT_FOUND = 41401;

    /** 对方还没有农庄 */
    public static final int FARM_NOT_FOUND = 41402;

    /** 农场版本冲突（并发操作同一农场） */
    public static final int VERSION_CONFLICT = 41901;

    /** 作物编码已存在 */
    public static final int CROP_CODE_CONFLICT = 41902;

    /** 农场已有进度，不能重复导入本地存档 */
    public static final int IMPORT_NOT_ALLOWED = 41903;

    /** 错误码与默认提示语 */
    private static final Map<Integer, String> MESSAGES = Map.ofEntries(
            Map.entry(PLOT_INDEX_INVALID, "菜畦下标非法"),
            Map.entry(PLOT_NOT_EMPTY, "这块菜畦已经种了作物"),
            Map.entry(CROP_UNKNOWN, "作物不存在"),
            Map.entry(CROP_DISABLED, "该作物已停用"),
            Map.entry(CROP_OUT_OF_SEASON, "该作物不适应当前季节"),
            Map.entry(PLOT_EMPTY, "这块菜畦还是空地"),
            Map.entry(ALREADY_WATERED, "这块菜畦已经浇过水了"),
            Map.entry(NOT_RIPE, "作物还没成熟"),
            Map.entry(ALREADY_RIPE, "作物已经成熟，直接收获吧"),
            Map.entry(CROP_CODE_INVALID, "作物编码非法（小写字母开头，可含数字与下划线，长度 2-32）"),
            Map.entry(CROP_PARAM_INVALID, "作物参数非法"),
            Map.entry(OWN_FARM_NOT_ALLOWED, "不能访问自己的农庄，请直接回家"),
            Map.entry(NOTHING_TO_STEAL, "没有可偷的收成"),
            Map.entry(ALREADY_STOLEN, "这块地你已经偷过了"),
            Map.entry(ALREADY_HELPED_WATERED, "这块地已经帮浇过了"),
            Map.entry(STEAL_LIMIT_REACHED, "今日偷菜次数已用完"),
            Map.entry(HELP_LIMIT_REACHED, "今日帮浇次数已用完"),
            Map.entry(CROP_NOT_FOUND, "作物不存在或已删除"),
            Map.entry(FARM_NOT_FOUND, "对方还没有农庄"),
            Map.entry(VERSION_CONFLICT, "农场状态已被更新，请刷新后重试"),
            Map.entry(CROP_CODE_CONFLICT, "作物编码已存在"),
            Map.entry(IMPORT_NOT_ALLOWED, "农场已有进度，不能重复导入本地存档"));

    /**
     * 私有构造器：错误码常量类，禁止实例化。
     */
    private FarmErrorCode() {
    }

    /**
     * 查询错误码默认提示语。
     *
     * @param code 业务错误码
     * @return 默认提示语；未知码返回通用失败文案
     */
    public static String messageOf(int code) {
        return MESSAGES.getOrDefault(code, "农庄操作失败");
    }

    /**
     * 以错误码构造业务异常。
     *
     * @param code 业务错误码
     * @return 业务异常
     */
    public static BizException exception(int code) {
        return new BizException(code, messageOf(code));
    }
}
