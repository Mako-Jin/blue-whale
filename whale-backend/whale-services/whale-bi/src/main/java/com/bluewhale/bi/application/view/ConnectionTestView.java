package com.bluewhale.bi.application.view;

import lombok.Data;

/**
 * 连接测试结果视图（与前端契约字段一致）。
 *
 * <p>连接失败不抛异常而是 {@code success=false}：试连是表单里的「点一下」动作，
 * 前端需要就地展示失败原因，不适合走业务错误码弹窗。</p>
 *
 * @author BlueWhale
 */
@Data
public class ConnectionTestView {

    /** 是否连接成功 */
    private boolean success;

    /** 结果说明（失败时为失败原因摘要） */
    private String message;

    /** 建连 + {@code SELECT 1} 耗时（毫秒） */
    private long costMs;
}
