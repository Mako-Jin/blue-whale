package com.bluewhale.bi.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 目录保存命令（新建与编辑共用）。
 *
 * @author BlueWhale
 */
@Data
public class FolderSaveCommand {

    /** 父目录ID（0 或空表示根目录） */
    private Long parentId;

    /** 目录编码：小写字母开头，可含数字与下划线 */
    @NotBlank(message = "目录编码不能为空")
    @Pattern(regexp = "^[a-z][a-z0-9_]{1,63}$", message = "目录编码须小写字母开头，长度 2-64")
    private String code;

    /** 目录名称 */
    @NotBlank(message = "目录名称不能为空")
    @Size(max = 128, message = "目录名称最多 128 个字符")
    private String name;

    /** 排序号（升序） */
    private Integer sortNo;

    /** 读取时的行版本号（编辑必填，乐观锁） */
    private Long version;
}
