package com.bluewhale.twin.controller;

import com.bluewhale.common.core.result.Result;
import com.bluewhale.common.web.WebHeaders;
import com.bluewhale.twin.dto.TwinNotifyDeptVO;
import com.bluewhale.twin.support.TwinUserDirectoryClient;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 接收人检索控制器单测：验证部门树懒加载端点把 parentId 与租户ID正确透传给底层客户端。
 *
 * <p>只测 Web 适配层的参数接线（client 的切片逻辑由 TwinUserDirectoryClientTest 覆盖），
 * 避免为了一个转发端点起完整 Spring 上下文。</p>
 *
 * @author BlueWhale
 */
class TwinNotifyRecipientControllerTest {

    private final TwinUserDirectoryClient client = mock(TwinUserDirectoryClient.class);

    private final TwinNotifyRecipientController controller = new TwinNotifyRecipientController(client);

    @Test
    @DisplayName("懒加载端点透传 parentId 与租户ID")
    void departmentChildren_should_pass_parent_and_tenant() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader(WebHeaders.TENANT_ID, "7");
        List<TwinNotifyDeptVO> children = List.of(TwinNotifyDeptVO.builder()
                .id("11").name("设备科").hasChildren(false).build());
        when(client.departmentChildren(7L, 10L)).thenReturn(children);

        Result<List<TwinNotifyDeptVO>> result = controller.departmentChildren(10L, request);

        assertThat(result.getCode()).isZero();
        assertThat(result.getData()).containsExactly(children.get(0));
        verify(client).departmentChildren(7L, 10L);
    }

    @Test
    @DisplayName("parentId 为空时透传 null（取根节点）")
    void departmentChildren_should_allow_null_parent() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        when(client.departmentChildren(null, null)).thenReturn(List.of());

        Result<List<TwinNotifyDeptVO>> result = controller.departmentChildren(null, request);

        assertThat(result.getData()).isEmpty();
        verify(client).departmentChildren(null, null);
    }
}
