package com.bluewhale.mes.masterdata.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * MES 车间主数据
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("mes_md_workshop")
public class MesWorkshop extends MesMasterDataEntity {

    /** 车间位置 */
    private String address;

    /** 车间负责人 */
    private String managerName;

    /**
     * 归属部门 ID（auth 部门树）。
     *
     * <p>数据范围只认这一处映射：产线、工作中心、班组都由车间派生。
     * 为空表示未归属，仅全量范围可见。</p>
     */
    private Long deptId;
}
