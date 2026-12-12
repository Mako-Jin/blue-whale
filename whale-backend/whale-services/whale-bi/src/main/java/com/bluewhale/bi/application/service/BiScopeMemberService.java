package com.bluewhale.bi.application.service;

import com.bluewhale.bi.application.command.ScopeMemberSaveCommand;
import com.bluewhale.bi.application.view.ScopeMemberView;

import java.util.List;

/**
 * CUSTOM 行级范围映射用例。
 *
 * <p>映射只对 {@code scope_type=CUSTOM} 的数据集生效：其他范围类型下有映射也不会被读取，
 * 因此保存映射时直接拒绝，避免「配了却不生效」的排查成本。</p>
 *
 * @author BlueWhale
 */
public interface BiScopeMemberService {

    /**
     * 查询数据集下的全部映射。
     *
     * @param datasetId 数据集主键
     * @return 映射列表
     */
    List<ScopeMemberView> list(Long datasetId);

    /**
     * 新增映射。
     *
     * @param command 保存命令
     * @return 新建的映射
     */
    ScopeMemberView create(ScopeMemberSaveCommand command);

    /**
     * 编辑映射。
     *
     * @param id 映射主键
     * @param command 保存命令
     * @return 更新后的映射
     */
    ScopeMemberView update(Long id, ScopeMemberSaveCommand command);

    /**
     * 删除映射。
     *
     * @param id 映射主键
     */
    void delete(Long id);
}
