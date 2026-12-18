package com.bluewhale.agent.support.facts;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

/**
 * 接口事实采集器测试：路径扫描与资源清单权限码读取。
 *
 * @author BlueWhale
 */
class EndpointFactCollectorTest {

    /**
     * 从 Flyway 资源种子读取绑定权限码（v1 行、路径变量归一化、AUTHENTICATED 无权限码）。
     *
     * @param root 临时仓库根
     * @throws IOException 写文件失败
     */
    @Test
    @DisplayName("ENDPOINT 事实的 permission 取自资源清单，非 PERMISSION 为空串")
    void shouldResolvePermissionFromResourceManifest(@TempDir Path root) throws IOException {
        write(root.resolve("whale-backend/whale-apps/whale-demo/src/main/java/com/demo/controller/DemoController.java"), """
                package com.demo.controller;

                import org.springframework.web.bind.annotation.GetMapping;
                import org.springframework.web.bind.annotation.PostMapping;
                import org.springframework.web.bind.annotation.RequestMapping;
                import org.springframework.web.bind.annotation.RestController;

                @RestController
                @RequestMapping(path = "/demo/v{version}", version = "1")
                public class DemoController {
                    @GetMapping("/page")
                    public String page() {
                        return "";
                    }

                    @PostMapping("/{id:\\\\d+}/run")
                    public String run() {
                        return "";
                    }

                    @GetMapping("/open")
                    public String open() {
                        return "";
                    }
                }
                """);
        write(root.resolve("whale-backend/whale-services/whale-service-auth/whale-service-auth-starter/"
                + "src/main/resources/db/migration/V99__demo_manifest.sql"), """
                INSERT INTO sys_resource (id, resource_key) VALUES (1, 'x');
                INSERT INTO sys_resource (id, resource_key, resource_type, service_name, http_method, path_pattern,
                    resource_name, access_mode, visibility)
                SELECT 'whale-demo:GET:/demo/v1/page' AS resource_key, 'API' AS resource_type,
                    'whale-demo' AS service_name, 'GET' AS http_method, '/demo/v1/page' AS path_pattern,
                    '分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
                UNION ALL
                SELECT 'whale-demo:POST:/demo/v1/{id:\\\\d+}/run' AS resource_key, 'API' AS resource_type,
                    'whale-demo' AS service_name, 'POST' AS http_method, '/demo/v1/{id:\\\\d+}/run' AS path_pattern,
                    '执行' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
                UNION ALL
                SELECT 'whale-demo:GET:/demo/v1/open' AS resource_key, 'API' AS resource_type,
                    'whale-demo' AS service_name, 'GET' AS http_method, '/demo/v1/open' AS path_pattern,
                    '公开' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility;
                INSERT INTO sys_resource_permission (resource_id, perm_code)
                SELECT 'whale-demo:GET:/demo/v1/page' AS resource_key, 'sys:demo:list' AS perm_code
                UNION ALL
                SELECT 'whale-demo:POST:/demo/v1/{id:\\\\d+}/run' AS resource_key, 'sys:demo:run' AS perm_code;
                """);

        List<FactRecord> facts = new EndpointFactCollector().collect(root);

        assertEquals(3, facts.size());
        FactRecord page = find(facts, "GET /demo/v{version}/page");
        assertNotNull(page);
        assertEquals("whale-demo", page.value().get("module"));
        assertEquals("sys:demo:list", page.value().get("permission"));
        FactRecord run = find(facts, "POST /demo/v{version}/{id:\\\\d+}/run");
        assertNotNull(run);
        assertEquals("sys:demo:run", run.value().get("permission"));
        FactRecord open = find(facts, "GET /demo/v{version}/open");
        assertNotNull(open);
        assertEquals("", open.value().get("permission"));
    }

    /**
     * 资源种子采用 v2 行（含 parent_key、可空方法/路径）并带治理状态补丁更新。
     *
     * @param root 临时仓库根
     * @throws IOException 写文件失败
     */
    @Test
    @DisplayName("资源清单 v2 行与 UPDATE 治理状态补丁可被索引读取")
    void shouldApplyV2RowsAndAccessModePatch(@TempDir Path root) throws IOException {
        write(root.resolve("whale-backend/whale-services/whale-service-auth/whale-service-auth-starter/"
                + "src/main/resources/db/migration/V99__demo_v2.sql"), """
                INSERT INTO sys_resource (id, resource_key, resource_type, parent_key, service_name, http_method,
                    path_pattern, resource_name, access_mode, visibility)
                SELECT 'whale-demo:GET:/demo/v1/a' AS resource_key, 'API' AS resource_type,
                    NULL AS parent_key, 'whale-demo' AS service_name, 'GET' AS http_method,
                    '/demo/v1/a' AS path_pattern, 'A' AS resource_name,
                    'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
                UNION ALL
                SELECT 'whale-demo:GET:/demo/v1/b' AS resource_key, 'API' AS resource_type,
                    NULL AS parent_key, 'whale-demo' AS service_name, 'GET' AS http_method,
                    '/demo/v1/b' AS path_pattern, 'B' AS resource_name,
                    'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility;
                UPDATE sys_resource SET access_mode = 'PERMISSION'
                WHERE resource_key IN ('whale-demo:GET:/demo/v1/a');
                INSERT INTO sys_resource_permission (resource_id, perm_code)
                SELECT 'whale-demo:GET:/demo/v1/a' AS resource_key, 'sys:demo:read' AS perm_code;
                """);

        EndpointPermissionIndex index = EndpointPermissionIndex.load(root);

        assertEquals("sys:demo:read", index.permissionFor("whale-demo", "GET", "/demo/v1/a"));
        assertEquals("", index.permissionFor("whale-demo", "GET", "/demo/v1/b"));
        assertEquals("", index.permissionFor("whale-demo", "GET", "/demo/v1/unknown"));
    }

    /**
     * 写文件（自动创建父目录）。
     *
     * @param file 目标文件
     * @param text 文本内容
     * @throws IOException 写文件失败
     */
    private static void write(Path file, String text) throws IOException {
        Files.createDirectories(file.getParent());
        Files.writeString(file, text, StandardCharsets.UTF_8);
    }

    /**
     * 按事实键查找记录。
     *
     * @param facts   事实列表
     * @param factKey 事实键
     * @return 事实记录；不存在返回 null
     */
    private static FactRecord find(List<FactRecord> facts, String factKey) {
        for (FactRecord fact : facts) {
            if (factKey.equals(fact.factKey())) {
                return fact;
            }
        }
        return null;
    }
}
