package com.bluewhale.oa.attendance.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

/**
 * 考勤日汇总实体，对应表 {@code oa_att_daily}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("oa_att_daily")
public class AttendanceDailyEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 用户ID */
    private Long userId;

    /** 用户姓名快照 */
    private String userName;

    /** 考勤日期 */
    private LocalDate workDate;

    /** 考勤组ID */
    private Long groupId;

    /** 班次编码快照 */
    private String shiftCode;

    /** 上班时间快照 */
    private LocalTime shiftStart;

    /** 下班时间快照 */
    private LocalTime shiftEnd;

    /** 最早上班打卡 */
    private LocalDateTime firstIn;

    /** 最晚下班打卡 */
    private LocalDateTime lastOut;

    /** 迟到分钟 */
    private Integer lateMinutes;

    /** 早退分钟 */
    private Integer earlyMinutes;

    /** 是否缺卡 */
    /**
     * 是否缺卡。
     *
     * <p>{@code absent} 是 JSqlParser 的关键字，会导致租户插件解析 SQL 失败，
     * 因此生成 SQL 时统一加反引号（MySQL 与金仓均接受）。</p>
     */
    @TableField("`absent`")
    private Integer absent;

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;
}
