package com.bluewhale.erp.hr.application.view;

import com.bluewhale.erp.hr.domain.model.Position;
import lombok.Data;

/**
 * 岗位职级视图。
 *
 * @author BlueWhale
 */
@Data
public class PositionView {

    /** 主键 */
    private Long id;

    /** 岗位编码 */
    private String positionCode;

    /** 岗位名称 */
    private String positionName;

    /** 职级 */
    private String jobLevel;

    /** 职级序列 */
    private String jobFamily;

    /** 所属组织编码 */
    private String orgCode;

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param position 岗位
     * @return 视图
     */
    public static PositionView of(Position position) {
        PositionView view = new PositionView();
        view.setId(position.getId());
        view.setPositionCode(position.getPositionCode());
        view.setPositionName(position.getPositionName());
        view.setJobLevel(position.getJobLevel());
        view.setJobFamily(position.getJobFamily());
        view.setOrgCode(position.getOrgCode());
        view.setStatus(position.getStatus());
        view.setRemark(position.getRemark());
        return view;
    }
}
