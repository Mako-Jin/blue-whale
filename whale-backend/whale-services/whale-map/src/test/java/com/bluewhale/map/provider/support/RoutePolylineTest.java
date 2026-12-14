package com.bluewhale.map.provider.support;

import com.bluewhale.map.common.coord.CoordTransform;
import com.bluewhale.map.common.coord.CoordType;
import com.bluewhale.map.common.coord.GeoPoint;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 折线点串解析测试。
 *
 * <p>以腾讯官方《polyline 坐标解压》给出的样例为基准：{@code [50.243916,127.496637,-345,-1828,
 * 19867,-26154]}。样例只有 3 个点，但足以钉死三件事：纬度在前、首点是绝对值、差分相对 i-2。</p>
 *
 * @author BlueWhale
 */
class RoutePolylineTest {

    /** 坐标比较容差：1e-9 度约 0.1 毫米，只用来吸收浮点误差 */
    private static final double EPS = 1.0E-9;

    /** JSON 解析器 */
    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    @DisplayName("腾讯折线：纬度在前，首点绝对，其余按 i-2 差分累加")
    void decodeTencentOfficialSample() throws Exception {
        JsonNode flat = mapper.readTree("[50.243916,127.496637,-345,-1828,19867,-26154]");
        List<GeoPoint> points = RoutePolyline.decodeTencent(flat, RoutePolyline.MAX_POINTS);

        assertEquals(3, points.size());
        assertPoint(points.get(0), 127.496637, 50.243916);
        // 第 2 点 = 第 1 点 + (-345/1e6, -1828/1e6)
        assertPoint(points.get(1), 127.494809, 50.243571);
        // 第 3 点 = 第 2 点 + (19867/1e6, -26154/1e6)，不是相对第 1 点
        assertPoint(points.get(2), 127.468655, 50.263438);
        assertEquals(CoordType.GCJ02, points.get(0).type(), "供应商原始点声明为 GCJ-02，转换由调用方负责");
    }

    @Test
    @DisplayName("点串缺失、不足一对或含非数值时返回空列表，不抛异常")
    void decodeTencentToleratesBadInput() throws Exception {
        assertTrue(RoutePolyline.decodeTencent(null, 10).isEmpty());
        assertTrue(RoutePolyline.decodeTencent(mapper.readTree("[]"), 10).isEmpty());
        assertTrue(RoutePolyline.decodeTencent(mapper.readTree("[39.9]"), 10).isEmpty());
        assertTrue(RoutePolyline.decodeTencent(mapper.readTree("[\"39.9\",\"116.3\"]"), 10).isEmpty());
    }

    @Test
    @DisplayName("越界点被跳过，后续点仍按差分链还原")
    void decodeTencentSkipsOutOfRangePoint() throws Exception {
        // 第 2 点与第 1 点重合，第 3 点纬度 +100 度（越界）
        List<GeoPoint> points = RoutePolyline.decodeTencent(
                mapper.readTree("[39.9,116.3,0,0,100000000,0]"), RoutePolyline.MAX_POINTS);
        assertEquals(2, points.size());
        assertPoint(points.get(0), 116.3, 39.9);
        assertPoint(points.get(1), 116.3, 39.9);
    }

    @Test
    @DisplayName("点数超限时等距抽样，首尾必须保留")
    void sampleKeepsEndpoints() {
        List<GeoPoint> points = IntStream.range(0, 3000)
                .mapToObj(i -> new GeoPoint(116.0 + i * 1.0E-5, 39.0, CoordType.GCJ02))
                .toList();

        List<GeoPoint> sampled = RoutePolyline.sample(points, RoutePolyline.MAX_POINTS);

        assertEquals(RoutePolyline.MAX_POINTS, sampled.size());
        assertEquals(points.get(0), sampled.get(0));
        assertEquals(points.get(points.size() - 1), sampled.get(sampled.size() - 1));
    }

    @Test
    @DisplayName("未超限时原样返回；空列表与 null 返回空")
    void sampleKeepsSmallList() {
        List<GeoPoint> points = List.of(new GeoPoint(116.404, 39.915, CoordType.GCJ02));
        assertEquals(points, RoutePolyline.sample(points, 10));
        assertTrue(RoutePolyline.sample(List.of(), 10).isEmpty());
        assertTrue(RoutePolyline.sample(null, 10).isEmpty());
    }

    @Test
    @DisplayName("转 WGS84 后往返一次能回到原点，且不改动已是 WGS84 的点")
    void toWgs84ConvertsOnce() {
        GeoPoint gcj = new GeoPoint(116.404, 39.915, CoordType.GCJ02);
        GeoPoint wgs = new GeoPoint(116.404, 39.915, CoordType.WGS84);

        List<GeoPoint> converted = RoutePolyline.toWgs84(List.of(gcj, wgs));

        assertEquals(CoordType.WGS84, converted.get(0).type());
        assertEquals(wgs, converted.get(1), "已是 WGS84 的点不应再被偏移一次");
        GeoPoint back = CoordTransform.convert(converted.get(0), CoordType.GCJ02);
        assertEquals(gcj.lng(), back.lng(), 1.0E-6);
        assertEquals(gcj.lat(), back.lat(), 1.0E-6);
    }

    /**
     * 断言坐标点（注意入参顺序是经度在前，与腾讯折线的纬度在前相反）
     *
     * @param point 实际点
     * @param lng   期望经度
     * @param lat   期望纬度
     */
    private void assertPoint(GeoPoint point, double lng, double lat) {
        assertEquals(lng, point.lng(), EPS);
        assertEquals(lat, point.lat(), EPS);
    }
}
