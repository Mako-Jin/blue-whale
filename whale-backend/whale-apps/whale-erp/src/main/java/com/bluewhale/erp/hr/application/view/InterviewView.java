package com.bluewhale.erp.hr.application.view;

import com.bluewhale.erp.hr.domain.model.Interview;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 招聘面试记录视图。
 *
 * @author BlueWhale
 */
@Data
public class InterviewView {

    /** 主键 */
    private Long id;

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

    /**
     * 由领域对象构建视图。
     *
     * @param interview 面试记录
     * @return 视图
     */
    public static InterviewView of(Interview interview) {
        InterviewView view = new InterviewView();
        view.setId(interview.getId());
        view.setCandidateId(interview.getCandidateId());
        view.setRoundNo(interview.getRoundNo());
        view.setInterviewer(interview.getInterviewer());
        view.setInterviewTime(interview.getInterviewTime());
        view.setResult(interview.getResult());
        view.setScore(interview.getScore());
        view.setComment(interview.getComment());
        return view;
    }
}
