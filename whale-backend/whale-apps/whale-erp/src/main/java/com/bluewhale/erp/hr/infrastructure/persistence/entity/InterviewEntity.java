package com.bluewhale.erp.hr.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDateTime;

/**
 * 招聘面试记录实体，对应表 {@code erp_hr_interview}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_hr_interview")
public class InterviewEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 候选人主键 */
    private Long candidateId;

    /** 面试轮次 */
    private Integer roundNo;

    /** 面试官 */
    private String interviewer;

    /** 面试时间 */
    private LocalDateTime interviewTime;

    /** 结果 */
    private String result;

    /** 面试评分 */
    private Integer score;

    /** 面试评语 */
    private String comment;
}
