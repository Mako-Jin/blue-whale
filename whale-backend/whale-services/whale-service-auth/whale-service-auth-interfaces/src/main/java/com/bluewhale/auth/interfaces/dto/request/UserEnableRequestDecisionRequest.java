package com.bluewhale.auth.interfaces.dto.request;

import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 审批用户启用申请请求
 *
 * @author BlueWhale
 */
@Data
public class UserEnableRequestDecisionRequest {

    /** 审批意见（可空，最长 255） */
    @Size(max = 255)
    private String remark;
}
