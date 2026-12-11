package com.bluewhale.bi.application.view;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 大屏发布版本视图。
 *
 * @author BlueWhale
 */
@Data
public class DashboardVersionView {

    /** 版本号 */
    private int versionNo;

    /** 发布人 */
    private Long publishedBy;

    /** 发布时间 */
    private LocalDateTime publishedAt;

    /** 发布备注 */
    private String remark;
}
