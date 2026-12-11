package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.command.FolderSaveCommand;
import com.bluewhale.bi.application.service.BiFolderService;
import com.bluewhale.bi.application.view.FolderView;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.BiFolder;
import com.bluewhale.bi.domain.repository.BiDashboardRepository;
import com.bluewhale.bi.domain.repository.BiFolderRepository;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * 目录树用例实现。
 *
 * <p><b>禁止环</b>：移动目录时沿新父目录向上回溯，一旦遇到自身即拒绝；同时限制最大层级，
 * 避免深层嵌套导致前端树渲染与逐级查询放大。删除时先查子目录再查大屏引用，不级联删除。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class BiFolderServiceImpl implements BiFolderService {

    /** 最大层级（根目录算第 1 层） */
    private static final int MAX_DEPTH = 5;

    /** 回溯最大步数（防御历史脏数据形成环） */
    private static final int MAX_WALK = 32;

    /** 根目录父节点 */
    private static final long ROOT_PARENT = 0L;

    private final BiFolderRepository folderRepository;

    private final BiDashboardRepository dashboardRepository;

    @Override
    public List<FolderView> list() {
        TenantContext.requireId();
        return folderRepository.listAll().stream().map(this::toView).toList();
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public FolderView create(FolderSaveCommand command) {
        TenantContext.requireId();
        if (folderRepository.findByCode(command.getCode()).isPresent()) {
            throw BiErrorCode.exception(BiErrorCode.FOLDER_CODE_CONFLICT);
        }
        long parentId = parentOf(command.getParentId());
        if (parentId != ROOT_PARENT) {
            BiFolder parent = folderRepository.findById(parentId)
                    .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.FOLDER_NOT_FOUND, "父目录不存在"));
            requireDepth(depthOf(parent) + 1);
        }
        BiFolder folder = new BiFolder();
        folder.setParentId(parentId);
        folder.setCode(command.getCode().trim());
        folder.setName(command.getName().trim());
        folder.setSortNo(command.getSortNo() == null ? 0 : command.getSortNo());
        try {
            folderRepository.insert(folder);
        } catch (DuplicateKeyException exception) {
            throw BiErrorCode.exception(BiErrorCode.FOLDER_CODE_CONFLICT);
        }
        return toView(folder);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public FolderView update(Long id, FolderSaveCommand command) {
        TenantContext.requireId();
        BiFolder folder = requireFolder(id);
        if (command.getVersion() == null || folder.getVersion() != command.getVersion()) {
            throw BiErrorCode.exception(BiErrorCode.FOLDER_VERSION_CONFLICT);
        }
        long parentId = parentOf(command.getParentId());
        if (parentId == folder.getId()) {
            throw BiErrorCode.exception(BiErrorCode.FOLDER_CONFIG_INVALID, "父目录不能是自身");
        }
        if (parentId != ROOT_PARENT) {
            BiFolder parent = folderRepository.findById(parentId)
                    .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.FOLDER_NOT_FOUND, "父目录不存在"));
            if (isSelfOrDescendant(parent, folder.getId())) {
                throw BiErrorCode.exception(BiErrorCode.FOLDER_CONFIG_INVALID, "不能移动到自身或其子目录下");
            }
            requireDepth(depthOf(parent) + 1);
        }
        if (!folder.getCode().equals(command.getCode()) && folderRepository.findByCode(command.getCode()).isPresent()) {
            throw BiErrorCode.exception(BiErrorCode.FOLDER_CODE_CONFLICT);
        }
        folder.setParentId(parentId);
        folder.setCode(command.getCode().trim());
        folder.setName(command.getName().trim());
        folder.setSortNo(command.getSortNo() == null ? folder.getSortNo() : command.getSortNo());
        if (!folderRepository.update(folder)) {
            throw BiErrorCode.exception(BiErrorCode.FOLDER_VERSION_CONFLICT);
        }
        return toView(folder);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void delete(Long id) {
        TenantContext.requireId();
        requireFolder(id);
        if (folderRepository.countChildren(id) > 0) {
            throw BiErrorCode.exception(BiErrorCode.FOLDER_HAS_CHILDREN);
        }
        long referenced = dashboardRepository.countByFolderId(id);
        if (referenced > 0) {
            throw BiErrorCode.exception(BiErrorCode.FOLDER_IN_USE, referenced + " 块大屏仍在该目录下");
        }
        folderRepository.deleteById(id);
    }

    /**
     * 计算目录层级（根目录为 1）。
     *
     * @param folder 目录
     * @return 层级
     * @throws BizException 历史数据成环
     */
    private int depthOf(BiFolder folder) {
        int depth = 1;
        Set<Long> visited = new HashSet<>();
        visited.add(folder.getId());
        long parentId = folder.getParentId();
        while (parentId != ROOT_PARENT && depth < MAX_WALK) {
            if (!visited.add(parentId)) {
                throw BiErrorCode.exception(BiErrorCode.FOLDER_CONFIG_INVALID, "目录结构存在环，请先修复");
            }
            BiFolder parent = folderRepository.findById(parentId).orElse(null);
            if (parent == null) {
                break;
            }
            depth++;
            parentId = parent.getParentId();
        }
        return depth;
    }

    /**
     * 判断候选父目录是否为自身或其后代。
     *
     * @param candidate 候选父目录
     * @param selfId 当前目录主键
     * @return 是否形成环
     */
    private boolean isSelfOrDescendant(BiFolder candidate, Long selfId) {
        BiFolder current = candidate;
        int steps = 0;
        while (current != null && steps < MAX_WALK) {
            if (current.getId().equals(selfId)) {
                return true;
            }
            long parentId = current.getParentId();
            if (parentId == ROOT_PARENT) {
                return false;
            }
            current = folderRepository.findById(parentId).orElse(null);
            steps++;
        }
        return false;
    }

    /**
     * 校验层级上限。
     *
     * @param depth 目标层级
     * @throws BizException 超过上限
     */
    private void requireDepth(int depth) {
        if (depth > MAX_DEPTH) {
            throw BiErrorCode.exception(BiErrorCode.FOLDER_CONFIG_INVALID,
                    "目录最多 " + MAX_DEPTH + " 层");
        }
    }

    /**
     * 归一化父目录主键。
     *
     * @param parentId 原始父目录主键
     * @return 父目录主键（空为根）
     */
    private long parentOf(Long parentId) {
        return parentId == null || parentId <= 0 ? ROOT_PARENT : parentId;
    }

    /**
     * 装配目录视图。
     *
     * @param folder 目录
     * @return 目录视图
     */
    private FolderView toView(BiFolder folder) {
        FolderView view = new FolderView();
        view.setId(folder.getId());
        view.setParentId(folder.getParentId());
        view.setCode(folder.getCode());
        view.setName(folder.getName());
        view.setSortNo(folder.getSortNo());
        view.setVersion(folder.getVersion());
        view.setUpdateTime(folder.getUpdateTime());
        return view;
    }

    /**
     * 按主键加载目录。
     *
     * @param id 主键
     * @return 目录
     * @throws BizException 不存在
     */
    private BiFolder requireFolder(Long id) {
        if (id == null) {
            throw BiErrorCode.exception(BiErrorCode.FOLDER_NOT_FOUND);
        }
        return folderRepository.findById(id)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.FOLDER_NOT_FOUND));
    }
}
