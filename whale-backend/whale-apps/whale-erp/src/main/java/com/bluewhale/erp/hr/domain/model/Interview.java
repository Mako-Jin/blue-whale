package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 招聘面试记录。
 *
 * <p>不变量：候选人、面试官与面试时间非空；轮次从 1 开始且同一候选人下唯一；
 * 结果仅 PENDING / PASS / FAIL；评分在 0–100 之间。</p>
 *
 * @author BlueWhale
 */
@Data
public class Interview {

    /** 主键 */
    private Long id;

    /** 候选人主键 */
    private Long candidateId;

    /** 面试轮次（从 1 开始） */
    private Integer roundNo;

    /** 面试官 */
    private String interviewer;

    /** 面试时间 */
    private LocalDateTime interviewTime;

    /** 结果：PENDING / PASS / FAIL */
    private String result;

    /** 面试评分（0-100） */
    private Integer score;

    /** 面试评语 */
    private String comment;

    /**
     * 新建面试记录。
     *
     * @param candidateId   候选人主键
     * @param roundNo       面试轮次
     * @param interviewer   面试官
     * @param interviewTime 面试时间
     * @param result        面试结果（为空按 PENDING）
     * @param score         评分
     * @param comment       评语
     * @return 面试记录
     */
    public static Interview create(Long candidateId, Integer roundNo, String interviewer,
                                   LocalDateTime interviewTime, String result, Integer score,
                                   String comment) {
        if (candidateId == null) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_RECRUIT_INVALID, "面试候选人不能为空");
        }
        if (roundNo == null || roundNo < 1) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_RECRUIT_INVALID, "面试轮次必须从 1 开始");
        }
        Interview interview = new Interview();
        interview.setCandidateId(candidateId);
        interview.setRoundNo(roundNo);
        interview.setInterviewer(requireText(interviewer, "面试官"));
        if (interviewTime == null) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_RECRUIT_INVALID, "面试时间不能为空");
        }
        interview.setInterviewTime(interviewTime);
        interview.setResult(normalizeResult(result));
        interview.setScore(requireScore(score));
        interview.setComment(comment);
        return interview;
    }

    /**
     * 规范化并校验面试结果。
     *
     * @param result 结果
     * @return 结果
     */
    private static String normalizeResult(String result) {
        if (result == null || result.isBlank()) {
            return HrStatus.INTERVIEW_PENDING;
        }
        if (!HrStatus.INTERVIEW_PENDING.equals(result)
                && !HrStatus.INTERVIEW_PASS.equals(result)
                && !HrStatus.INTERVIEW_FAIL.equals(result)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_RECRUIT_INVALID,
                    "面试结果仅支持 PENDING / PASS / FAIL");
        }
        return result;
    }

    /**
     * 校验评分区间。
     *
     * @param score 评分
     * @return 评分
     */
    private static Integer requireScore(Integer score) {
        if (score != null && (score < 0 || score > 100)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_RECRUIT_INVALID, "面试评分必须在 0–100 之间");
        }
        return score;
    }

    /**
     * 校验文本非空。
     *
     * @param value 文本
     * @param field 字段名
     * @return 去空格后的文本
     */
    private static String requireText(String value, String field) {
        if (value == null || value.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_RECRUIT_INVALID, field + "不能为空");
        }
        return value.trim();
    }
}
