package com.bluewhale.map.provider.tencent;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.map.common.MapErrorCode;
import com.bluewhale.map.common.coord.CoordTransform;
import com.bluewhale.map.common.coord.CoordType;
import com.bluewhale.map.common.coord.GeoPoint;
import com.bluewhale.map.provider.RouteMode;
import com.bluewhale.map.provider.RouteQuery;
import com.bluewhale.map.provider.RouteResult;
import com.bluewhale.map.service.MapProviderSettingsService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;

/**
 * 腾讯路径规划响应解析测试。
 *
 * <p>只测「响应体 → {@link RouteResult}」这一段：字段名（{@code polyline}）、
 * 折线格式（纬度在前 + 前向差分）、耗时量纲（分钟，不换算）三处都错得不报错，
 * 只能靠样例钉住。HTTP 那层由 {@code ProviderHttp} 自己的测试覆盖。</p>
 *
 * @author BlueWhale
 */
class TencentRouteParseTest {

    /** 官方响应结构裁剪版：保留 status/result.routes[].{distance,duration,polyline} */
    private static final String RESPONSE = """
            {
              "status": 0,
              "message": "query ok",
              "result": {
                "routes": [
                  {
                    "mode": "DRIVING",
                    "distance": 1234,
                    "duration": 5,
                    "polyline": [39.98421,116.30753,0,1000,-2000,0]
                  }
                ]
              }
            }
            """;

    /** 折线字段缺失时的响应：里程仍应可用 */
    private static final String RESPONSE_WITHOUT_POLYLINE = """
            {
              "status": 0,
              "message": "query ok",
              "result": {
                "routes": [
                  {"mode": "DRIVING", "distance": 1234, "duration": 5}
                ]
              }
            }
            """;

    /** 坐标比较容差：1e-6 度约 0.1 米，覆盖 GCJ-02 反解迭代误差 */
    private static final double EPS = 1.0E-6;

    /** JSON 解析器 */
    private final ObjectMapper mapper = new ObjectMapper();

    /** 被测供应商；解析不触发外呼，配置服务用空壳即可 */
    private final TencentMapProvider provider = new TencentMapProvider(mock(MapProviderSettingsService.class));

    /** 起终点对本用例不重要，取北京一片区域 */
    private final RouteQuery query = new RouteQuery(
            new GeoPoint(116.307, 39.984, CoordType.WGS84),
            new GeoPoint(116.308, 39.982, CoordType.WGS84),
            RouteMode.DRIVING);

    @Test
    @DisplayName("路径规划：折线三点解出并转 WGS84，耗时按分钟不换算")
    void parseRouteDecodesPolyline() throws Exception {
        RouteResult result = provider.parseRoute(mapper.readTree(RESPONSE), query);

        assertEquals(1234.0, result.distanceMeters());
        assertEquals(5, result.durationMinutes(), "腾讯 duration 就是分钟，再除以 60 会得到 0");
        assertEquals("tencent", result.provider());
        assertEquals(RouteMode.DRIVING, result.mode());
        assertEquals(3, result.polyline().size());

        // 折线点上层只认 WGS84：转回 GCJ-02 应回到供应商给的原始值
        GeoPoint first = CoordTransform.convert(result.polyline().get(0), CoordType.GCJ02);
        assertEquals(116.30753, first.lng(), EPS);
        assertEquals(39.98421, first.lat(), EPS);

        GeoPoint third = CoordTransform.convert(result.polyline().get(2), CoordType.GCJ02);
        assertEquals(116.30853, third.lng(), EPS);
        assertEquals(39.98221, third.lat(), EPS);
    }

    @Test
    @DisplayName("polyline 缺失时降级为空折线，里程与耗时照常返回")
    void parseRouteToleratesMissingPolyline() throws Exception {
        RouteResult result = provider.parseRoute(mapper.readTree(RESPONSE_WITHOUT_POLYLINE), query);

        assertEquals(1234.0, result.distanceMeters());
        assertTrue(result.polyline().isEmpty());
    }

    @Test
    @DisplayName("供应商报错抛 PROVIDER_FAILED；无路线与无结果分别抛对应错误码")
    void parseRouteRejectsFailure() throws Exception {
        BizException failed = assertThrows(BizException.class,
                () -> provider.parseRoute(mapper.readTree("{\"status\":311,\"message\":\"key错误\"}"), query));
        assertEquals(MapErrorCode.PROVIDER_FAILED, failed.getCode());

        BizException noMatch = assertThrows(BizException.class,
                () -> provider.parseRoute(mapper.readTree("{\"status\":347,\"message\":\"no data\"}"), query));
        assertEquals(MapErrorCode.ROUTE_EMPTY, noMatch.getCode());

        BizException empty = assertThrows(BizException.class,
                () -> provider.parseRoute(mapper.readTree("{\"status\":0,\"result\":{\"routes\":[]}}"), query));
        assertEquals(MapErrorCode.ROUTE_EMPTY, empty.getCode());
    }
}
