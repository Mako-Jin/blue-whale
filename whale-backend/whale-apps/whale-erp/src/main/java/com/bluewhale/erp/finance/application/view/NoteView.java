package com.bluewhale.erp.finance.application.view;

import com.bluewhale.erp.finance.domain.model.Note;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 票据视图。
 *
 * @author BlueWhale
 */
@Data
public class NoteView {

    /** 主键 */
    private Long id;

    /** 票据号码 */
    private String noteNo;

    /** 票据类型 RECEIVABLE / PAYABLE */
    private String noteType;

    /** 往来方名称 */
    private String counterpartyName;

    /** 承兑行 */
    private String bankName;

    /** 票面金额 */
    private BigDecimal faceAmount;

    /** 出票日 */
    private LocalDate issueDate;

    /** 到期日 */
    private LocalDate dueDate;

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param note 票据
     * @return 视图
     */
    public static NoteView of(Note note) {
        NoteView view = new NoteView();
        view.setId(note.getId());
        view.setNoteNo(note.getNoteNo());
        view.setNoteType(note.getNoteType());
        view.setCounterpartyName(note.getCounterpartyName());
        view.setBankName(note.getBankName());
        view.setFaceAmount(note.getFaceAmount());
        view.setIssueDate(note.getIssueDate());
        view.setDueDate(note.getDueDate());
        view.setStatus(note.getStatus());
        view.setRemark(note.getRemark());
        return view;
    }
}
