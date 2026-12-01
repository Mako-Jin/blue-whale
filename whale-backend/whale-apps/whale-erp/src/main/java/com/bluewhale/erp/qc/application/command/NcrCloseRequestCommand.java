package com.bluewhale.erp.qc.application.command;

import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 不合格品关闭申请命令。
 *
 * @author BlueWhale
 */
@Data
public class NcrCloseRequestCommand {

    /** 关闭申请人 */
    @Size(max = 64)
    private String requestBy;

    /** 备注 */
    @Size(max = 255)
    private String remark;
}
