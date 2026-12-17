package com.bluewhale.auth.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 接口文档设置实体（对应 {@code sys_api_doc_setting}）。
 *
 * @author BlueWhale
 */
@Data
@TableName("sys_api_doc_setting")
public class SysApiDocSettingPo implements Serializable {

    private static final long serialVersionUID = 1L;

    private Long id;
    /** 设置键 */
    private String settingKey;
    /** 设置值 */
    private String settingValue;
    private LocalDateTime updateTime;
}
