package com.bluewhale.map.provider.support;

import com.bluewhale.map.common.coord.CoordTransform;
import com.bluewhale.map.common.coord.CoordType;
import com.bluewhale.map.common.coord.GeoPoint;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;

/**
 * 路线折线点串的解析与归一。
 *
 * <p><b>为什么单独拎出来</b>：两家供应商的折线格式毫无共性——高德给的是
 * {@code "lng,lat;lng,lat"} 这样的文本，腾讯给的是<b>前向差分压缩</b>的数值数组。
 * 硬塞进一个方法里会立刻长出「是不是数组」的分支判断，索性各写各的，对外只暴露
 * 「WGS84 点列表」这一种结果。</p>
 *
 * <p><b>腾讯的压缩格式</b>（官方《polyline 坐标解压》）：数值型一维数组，顺序是
 * <b>纬度在前</b> {@code [lat1, lng1, lat2, lng2, ...]}；只有第一个点是绝对坐标，
 * 之后每个值是「相对前两个位置的差分」，解压时除以 1e6 再累加。
 * 注意两点：这里的纬度在前，与高德文本串的「经度在前」正好相反；差分是相对
 * <b>i-2</b> 而非 i-1，所以必须顺序累加，不能并行。</p>
 *
 * @author BlueWhale
 */
public final class RoutePolyline {

    /** 折线点数上限：一条长途路线的原始点串可达数千点，全量回传会把响应体撑到数百 KB */
    public static final int MAX_POINTS = 2000;

    /** 腾讯前向差分的缩放因子（差值单位为 1e-6 度） */
    private static final double DELTA_SCALE = 1_000_000.0;

    /** 每个坐标点占两个数组元素（纬度、经度） */
    private static final int AXES_PER_POINT = 2;

    /**
     * 私有构造器：工具类，禁止实例化
     */
    private RoutePolyline() {
    }

    /**
     * 解压腾讯的前向差分折线点串。
     *
     * <p>非法点（缺值、非数值、经纬度越界）跳过而不是抛异常：一条路线的折线画不出来
     * 不该让整个路径规划失败，里程与耗时仍然有价值。</p>
     *
     * @param flat     响应中的 {@code polyline} 节点（数值数组）
     * @param maxPoints 保留的最大点数（超出时等距抽样，保留首尾）
     * @return GCJ-02 坐标点列表；点串缺失或不足两个元素时返回空列表
     */
    public static List<GeoPoint> decodeTencent(JsonNode flat, int maxPoints) {
        if (flat == null || !flat.isArray() || flat.size() < AXES_PER_POINT) {
            return List.of();
        }
        int size = flat.size() - flat.size() % AXES_PER_POINT;
        double[] values = new double[size];
        for (int i = 0; i < size; i++) {
            JsonNode node = flat.get(i);
            if (node == null || !node.isNumber()) {
                return List.of();
            }
            values[i] = node.asDouble();
        }
        // 差分相对 i-2 累加：values[0]/[1] 已是绝对坐标，从第 2 个元素起逐位还原
        for (int i = AXES_PER_POINT; i < size; i++) {
            values[i] = values[i - AXES_PER_POINT] + values[i] / DELTA_SCALE;
        }
        int count = size / AXES_PER_POINT;
        List<GeoPoint> points = new ArrayList<>(Math.min(count, Math.max(maxPoints, 1)));
        for (int i = 0; i < count; i++) {
            double lat = values[i * AXES_PER_POINT];
            double lng = values[i * AXES_PER_POINT + 1];
            if (valid(lat, lng)) {
                points.add(new GeoPoint(lng, lat, CoordType.GCJ02));
            }
        }
        return sample(points, maxPoints);
    }

    /**
     * 等距抽样到指定点数，保留首尾两点。
     *
     * <p><b>为什么抽样而不是截断</b>：截断会让路线在地图上停在半路，用户以为没算完；
     * 抽样至少保证终点还在，形状略有简化但整条线是连续的。</p>
     *
     * @param points    原始点列表
     * @param maxPoints 目标点数上限
     * @return 抽样后的不可变列表
     */
    public static List<GeoPoint> sample(List<GeoPoint> points, int maxPoints) {
        if (points == null || points.isEmpty()) {
            return List.of();
        }
        if (maxPoints <= 1 || points.size() <= maxPoints) {
            return List.copyOf(points);
        }
        int last = points.size() - 1;
        List<GeoPoint> result = new ArrayList<>(maxPoints);
        for (int i = 0; i < maxPoints; i++) {
            result.add(points.get((int) Math.round((double) i * last / (maxPoints - 1))));
        }
        return result;
    }

    /**
     * 把折线点统一转到 WGS84。
     *
     * <p>只转抽剩下的点：供应商给的原始点串可能有数千个，逐点做 5 次迭代的
     * GCJ-02 反解没有必要。</p>
     *
     * @param points 原始点列表（任意坐标系）
     * @return WGS84 点列表
     */
    public static List<GeoPoint> toWgs84(List<GeoPoint> points) {
        if (points == null || points.isEmpty()) {
            return List.of();
        }
        List<GeoPoint> converted = new ArrayList<>(points.size());
        for (GeoPoint point : points) {
            converted.add(point.type() == CoordType.WGS84
                    ? point
                    : CoordTransform.convert(point, CoordType.WGS84));
        }
        return converted;
    }

    /**
     * 判断经纬度是否落在合法区间
     *
     * @param lat 纬度
     * @param lng 经度
     * @return 是否合法
     */
    private static boolean valid(double lat, double lng) {
        return Double.isFinite(lat) && Double.isFinite(lng)
                && lat >= -90.0 && lat <= 90.0
                && lng >= -180.0 && lng <= 180.0;
    }
}
