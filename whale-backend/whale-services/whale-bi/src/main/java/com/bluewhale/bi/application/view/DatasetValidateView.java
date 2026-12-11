package com.bluewhale.bi.application.view;

import lombok.Data;

import java.util.List;

/**
 * 数据集 SQL 校验 / 字段发现结果视图（与前端契约字段一致）。
 *
 * @author BlueWhale
 */
@Data
public class DatasetValidateView {

    /** 是否通过校验 */
    private boolean valid;

    /** 提示信息（通过时为「校验通过」，失败时由全局异常处理器返回业务错误码） */
    private String message;

    /** 字段发现结果 */
    private List<DatasetFieldView> fields;
}
