package com.bluewhale.auth.interfaces.dto.request;

import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 提交用户启用申请请求
 *
 * @author BlueWhale
 */
@Data
public class UserEnableRequestCreateRequest {

    /** 申请理由（可空，最长 255） */
    @Size(max = 255)
    private String reason;
}
