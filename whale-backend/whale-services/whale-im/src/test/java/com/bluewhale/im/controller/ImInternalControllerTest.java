package com.bluewhale.im.controller;

import com.bluewhale.im.dto.InternalNotifyRequest;
import com.bluewhale.im.service.ImNotifyService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.validation.beanvalidation.LocalValidatorFactoryBean;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * {@link ImInternalController} 路径版本化回归：v1 可达、无版本段不可达。
 *
 * <p>standalone MockMvc 不加载 Spring 上下文，需显式挂 {@link ImApiVersionTestSupport#strategy()}，
 * 与运行时「路径第 2 段取版本」的口径一致。</p>
 *
 * @author BlueWhale
 */
class ImInternalControllerTest {

    private final ImNotifyService notifyService = mock(ImNotifyService.class);

    private MockMvc mockMvc;

    /**
     * 构建 standalone MockMvc：注册控制器、校验器与 API 版本策略。
     */
    @BeforeEach
    void setUp() {
        LocalValidatorFactoryBean validator = new LocalValidatorFactoryBean();
        validator.afterPropertiesSet();
        mockMvc = MockMvcBuilders.standaloneSetup(new ImInternalController(notifyService))
                .setValidator(validator)
                .setApiVersionStrategy(ImApiVersionTestSupport.strategy())
                .build();
    }

    @Test
    @DisplayName("POST /im/v1/internal/notify 投递成功并返回投递人数")
    void notifyShouldUseVersionedPath() throws Exception {
        when(notifyService.notify(any(InternalNotifyRequest.class))).thenReturn(2);

        mockMvc.perform(post("/im/v1/internal/notify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"userIds\":[1,2],\"title\":\"Reminder\",\"clientMsgId\":\"n-1\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value(2));

        verify(notifyService).notify(any(InternalNotifyRequest.class));
    }

    @Test
    @DisplayName("旧路径 /im/internal/notify 不再暴露（404）")
    void unversionedPathShouldNotMatch() throws Exception {
        mockMvc.perform(post("/im/internal/notify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"userIds\":[1],\"title\":\"Reminder\"}"))
                .andExpect(status().isNotFound());
    }
}
