package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.command.FolderSaveCommand;
import com.bluewhale.bi.domain.model.BiFolder;
import com.bluewhale.bi.domain.repository.BiDashboardRepository;
import com.bluewhale.bi.domain.repository.BiFolderRepository;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.tenant.TenantContext;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.when;

/**
 * 目录树用例测试：父目录校验、移动防环、删除引用保护。
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
class BiFolderServiceImplTest {

    @Mock
    private BiFolderRepository folderRepository;

    @Mock
    private BiDashboardRepository dashboardRepository;

    @InjectMocks
    private BiFolderServiceImpl folderService;

    @BeforeEach
    void setUp() {
        TenantContext.set(1L);
    }

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    @Test
    void shouldRejectMissingParent() {
        FolderSaveCommand command = command(99L, "ops");
        when(folderRepository.findByCode("ops")).thenReturn(Optional.empty());
        when(folderRepository.findById(99L)).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class, () -> folderService.create(command));
        assertTrue(exception.getMessage().contains("父目录"));
    }

    @Test
    void shouldRejectMovingIntoDescendant() {
        BiFolder parent = folder(10L, 0L);
        BiFolder child = folder(20L, 10L);
        when(folderRepository.findById(10L)).thenReturn(Optional.of(parent));
        when(folderRepository.findById(20L)).thenReturn(Optional.of(child));

        FolderSaveCommand command = command(20L, "ops");
        command.setVersion(1L);

        BizException exception = assertThrows(BizException.class, () -> folderService.update(10L, command));
        assertTrue(exception.getMessage().contains("子目录"));
    }

    @Test
    void shouldRejectDeleteWithChildren() {
        when(folderRepository.findById(10L)).thenReturn(Optional.of(folder(10L, 0L)));
        when(folderRepository.countChildren(10L)).thenReturn(1L);

        BizException exception = assertThrows(BizException.class, () -> folderService.delete(10L));
        assertTrue(exception.getMessage().contains("子目录"));
    }

    @Test
    void shouldRejectDeleteWithDashboardReference() {
        when(folderRepository.findById(10L)).thenReturn(Optional.of(folder(10L, 0L)));
        when(folderRepository.countChildren(10L)).thenReturn(0L);
        when(dashboardRepository.countByFolderId(10L)).thenReturn(2L);

        BizException exception = assertThrows(BizException.class, () -> folderService.delete(10L));
        assertTrue(exception.getMessage().contains("大屏"));
    }

    /**
     * 构造目录命令。
     *
     * @param parentId 父目录
     * @param code 编码
     * @return 命令
     */
    private FolderSaveCommand command(Long parentId, String code) {
        FolderSaveCommand command = new FolderSaveCommand();
        command.setParentId(parentId);
        command.setCode(code);
        command.setName("运维看板");
        command.setSortNo(0);
        return command;
    }

    /**
     * 构造目录。
     *
     * @param id 主键
     * @param parentId 父目录
     * @return 目录
     */
    private BiFolder folder(Long id, long parentId) {
        BiFolder folder = new BiFolder();
        folder.setId(id);
        folder.setParentId(parentId);
        folder.setCode("folder_" + id);
        folder.setName("目录 " + id);
        folder.setSortNo(0);
        folder.setVersion(1L);
        return folder;
    }
}
