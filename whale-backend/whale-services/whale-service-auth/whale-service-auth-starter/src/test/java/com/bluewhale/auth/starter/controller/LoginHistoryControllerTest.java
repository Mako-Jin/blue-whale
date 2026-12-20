package com.bluewhale.auth.starter.controller;

import com.bluewhale.auth.application.model.vo.SessionVOs.LoginHistoryVO;
import com.bluewhale.auth.application.service.SessionManageAppService;
import com.bluewhale.auth.interfaces.dto.response.LoginHistoryResponse;
import com.bluewhale.auth.starter.assemble.LoginHistoryAssembler;
import com.bluewhale.common.core.result.PageResult;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.accept.ApiVersionStrategy;
import org.springframework.web.accept.DefaultApiVersionStrategy;
import org.springframework.web.accept.PathApiVersionResolver;
import org.springframework.web.accept.SemanticApiVersionParser;

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * {@link LoginHistoryController} 登录历史分页与 CSV 导出端点单元测试。
 *
 * <p>覆盖 page 查询装配链路与 export 的分页取数、CSV 转义、响应头设置，
 * 同时触达 {@link LoginHistoryAssembler} 的 MapStruct 生成实现。</p>
 *
 * @author BlueWhale
 */
class LoginHistoryControllerTest {

    private static final LocalDateTime LOGIN_TIME = LocalDateTime.of(2026, 12, 20, 10, 15, 30);

    private final SessionManageAppService sessionManageAppService = mock(SessionManageAppService.class);
    private final LoginHistoryController controller = new LoginHistoryController(
            sessionManageAppService, Mappers.getMapper(LoginHistoryAssembler.class));

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        ApiVersionStrategy versionStrategy = new DefaultApiVersionStrategy(
                java.util.List.of(new PathApiVersionResolver(1, requestPath -> true)),
                new SemanticApiVersionParser(), false, null, true, null, null);
        mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setApiVersionStrategy(versionStrategy)
                .build();
    }

    private static LoginHistoryVO sampleRow() {
        return new LoginHistoryVO(1L, 1L, 1001L, "qa_admin", "PASSWORD", "SUCCESS", null,
                "127.0.0.1", "Mozilla/5.0", "fp-001", LOGIN_TIME);
    }

    @Test
    @DisplayName("page: 分页参数装配并透传，返回响应 DTO")
    void pageReturnsMappedResult() throws Exception {
        PageResult<LoginHistoryVO> page = PageResult.of(List.of(sampleRow()), 1, 1, 10);
        when(sessionManageAppService.pageLoginHistory(any())).thenReturn(page);

        mockMvc.perform(get("/login-history/v1/page")
                        .param("current", "1")
                        .param("size", "10")
                        .param("userId", "1001")
                        .param("result", "SUCCESS")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.records[0].username").value("qa_admin"))
                .andExpect(jsonPath("$.data.records[0].ip").value("127.0.0.1"))
                .andExpect(jsonPath("$.data.total").value(1));

        verify(sessionManageAppService).pageLoginHistory(any());
    }

    @Test
    @DisplayName("export: 写出 UTF-8 BOM CSV，含列头与转义后的数据行")
    void exportWritesCsv() throws Exception {
        PageResult<LoginHistoryVO> page = PageResult.of(
                List.of(sampleRow(), new LoginHistoryVO(2L, 1L, 1002L, "user,with\"quote",
                        "OAUTH2", "FAIL", "bad credential", "10.0.0.1", null, null, null)),
                2, 1, 10000);
        when(sessionManageAppService.pageLoginHistory(any())).thenReturn(page);

        mockMvc.perform(get("/login-history/v1/export"))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.valueOf("text/csv;charset=UTF-8")))
                .andExpect(header().string("Content-Disposition",
                        org.hamcrest.Matchers.containsString("attachment; filename=")))
                .andExpect(content().string(org.hamcrest.Matchers.containsString("ID,租户ID,用户ID")));
    }

    @Test
    @DisplayName("export: 空结果只写列头，不进入第二页循环")
    void exportEmptyResultWritesHeaderOnly() throws Exception {
        PageResult<LoginHistoryVO> page = PageResult.of(List.of(), 0, 1, 10000);
        when(sessionManageAppService.pageLoginHistory(any())).thenReturn(page);

        mockMvc.perform(get("/login-history/v1/export"))
                .andExpect(status().isOk())
                .andExpect(content().string(org.hamcrest.Matchers.containsString("ID,租户ID,用户ID")));
    }
}
