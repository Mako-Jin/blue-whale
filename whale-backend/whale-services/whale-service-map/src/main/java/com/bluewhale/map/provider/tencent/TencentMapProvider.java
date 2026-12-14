package com.bluewhale.map.provider.tencent;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.map.common.MapErrorCode;
import com.bluewhale.map.common.coord.CoordTransform;
import com.bluewhale.map.common.coord.CoordType;
import com.bluewhale.map.common.coord.GeoPoint;
import com.bluewhale.map.config.MapProperties;
import com.bluewhale.map.provider.GeocodeQuery;
import com.bluewhale.map.provider.GeocodeResult;
import com.bluewhale.map.provider.MapCapability;
import com.bluewhale.map.provider.MapProvider;
import com.bluewhale.map.provider.Poi;
import com.bluewhale.map.provider.PoiPage;
import com.bluewhale.map.provider.PoiQuery;
import com.bluewhale.map.provider.RegeoQuery;
import com.bluewhale.map.provider.RegeoResult;
import com.bluewhale.map.provider.RouteMode;
import com.bluewhale.map.provider.RouteQuery;
import com.bluewhale.map.provider.RouteResult;
import com.bluewhale.map.provider.support.JsonNodes;
import com.bluewhale.map.provider.support.ProviderHttp;
import com.bluewhale.map.provider.support.RoutePolyline;
import com.bluewhale.map.service.MapProviderSettingsService;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import java.util.ArrayList;
import java.util.List;

/**
 * 腾讯位置服务适配器。
 *
 * <p><b>坐标系</b>：腾讯全系使用 GCJ-02，入参出参都在这里与 WGS84 互转，上层无感知。</p>
 *
 * <p><b>字段陷阱</b>：地理编码返回 {@code address_components}（复数），逆地理返回
 * {@code address_component}（单数）。照文档抄错一个字母就会静默拿到空的省市区，
 * 所以两者各写各的取法，不做「通用组件提取」。</p>
 *
 * <p><b>耗时单位</b>：路径规划的 {@code duration} 是分钟，与高德的秒不同，
 * 在这里就地换算成分钟，避免上层拿到两种量纲。</p>
 *
 * <p><b>折线格式</b>：腾讯的 {@code polyline} 是<b>前向差分压缩</b>的数值数组
 * （纬度在前、首点绝对、其余为相对 i-2 的差分），与高德的 {@code "lng,lat;"} 文本串
 * 没有共性，解析交给 {@link RoutePolyline#decodeTencent}。</p>
 *
 * @author BlueWhale
 */
@Component
public class TencentMapProvider implements MapProvider {

    /** 供应商名（与配置键一致） */
    private static final String NAME = "tencent";

    /** 状态码：成功 */
    private static final int STATUS_OK = 0;

    /** 状态码：无匹配结果 */
    private static final int STATUS_EMPTY = 347;

    /** 地理编码与逆地理共用路径 */
    private static final String PATH_GEOCODER = "/ws/geocoder/v1/";

    /** 地点检索路径 */
    private static final String PATH_PLACE = "/ws/place/v1/search";

    /** 驾车路径 */
    private static final String PATH_DRIVING = "/ws/direction/v1/driving/";

    /** 步行路径 */
    private static final String PATH_WALKING = "/ws/direction/v1/walking/";

    /** 骑行路径 */
    private static final String PATH_CYCLING = "/ws/direction/v1/bicycling/";

    /** 参数名：Key */
    private static final String PARAM_KEY = "key";

    /** 供应商配置服务；每次外呼按运行时配置解析，支持管理页保存后即时生效 */
    private final MapProviderSettingsService settings;

    /** HTTP 客户端；按 Key 与基址签名懒重建 */
    private volatile RestClient client;

    /** 当前客户端对应的配置签名 */
    private volatile String clientSignature;

    /**
     * 注入配置服务
     *
     * @param settings 供应商配置服务
     */
    public TencentMapProvider(MapProviderSettingsService settings) {
        this.settings = settings;
    }

    /**
     * {@inheritDoc}
     */
    @Override
    public String name() {
        return NAME;
    }

    /**
     * {@inheritDoc}
     */
    @Override
    public boolean supports(MapCapability capability) {
        return capability != MapCapability.DISTANCE;
    }

    /**
     * {@inheritDoc}
     */
    @Override
    public boolean configured() {
        MapProperties.ProviderConfig config = settings.effective(NAME);
        return config != null && StringUtils.hasText(config.getKey())
                && StringUtils.hasText(config.getBaseUrl());
    }

    /**
     * {@inheritDoc}
     */
    @Override
    public GeocodeResult geocode(GeocodeQuery query) {
        MultiValueMap<String, String> params = baseParams();
        params.add("address", query.address());
        if (query.city() != null) {
            params.add("region", query.city());
        }
        JsonNode root = ProviderHttp.get(client(), NAME, PATH_GEOCODER, params);
        JsonNode result = requireResult(root, MapErrorCode.GEOCODE_EMPTY);
        GeoPoint point = toWgs84(result.get("location"), MapErrorCode.GEOCODE_EMPTY);
        JsonNode comp = result.get("address_components");
        return new GeocodeResult(point, JsonNodes.text(result, "title"),
                JsonNodes.text(comp, "province"), JsonNodes.text(comp, "city"),
                JsonNodes.text(comp, "district"), JsonNodes.text(result, "adcode"),
                JsonNodes.text(result, "level"), NAME);
    }

    /**
     * {@inheritDoc}
     */
    @Override
    public RegeoResult regeo(RegeoQuery query) {
        GeoPoint gcj = CoordTransform.convert(query.point(), CoordType.GCJ02);
        MultiValueMap<String, String> params = baseParams();
        params.add("location", gcj.lat() + "," + gcj.lng());
        params.add("get_poi", "0");
        params.add("radius", String.valueOf(query.radiusMeters()));
        JsonNode root = ProviderHttp.get(client(), NAME, PATH_GEOCODER, params);
        JsonNode result = requireResult(root, MapErrorCode.REGEO_EMPTY);
        JsonNode comp = result.get("address_component");
        return new RegeoResult(JsonNodes.text(result, "address"),
                JsonNodes.text(comp, "province"), JsonNodes.text(comp, "city"),
                JsonNodes.text(comp, "district"), JsonNodes.text(result.get("ad_info"), "adcode"),
                JsonNodes.text(comp, "street"), JsonNodes.text(comp, "street_number"), NAME);
    }

    /**
     * {@inheritDoc}
     */
    @Override
    public PoiPage searchPoi(PoiQuery query) {
        MultiValueMap<String, String> params = baseParams();
        params.add("keyword", query.keyword());
        params.add("boundary", "region(" + (query.city() == null ? "全国" : query.city()) + ",0)");
        params.add("page_index", String.valueOf(query.page()));
        params.add("page_size", String.valueOf(query.size()));
        JsonNode root = ProviderHttp.get(client(), NAME, PATH_PLACE, params);
        requireStatus(root, MapErrorCode.PROVIDER_FAILED);
        List<Poi> items = new ArrayList<>();
        for (JsonNode node : JsonNodes.items(root, "data")) {
            items.add(new Poi(JsonNodes.text(node, "id"), JsonNodes.text(node, "title"),
                    JsonNodes.text(node, "address"), toWgs84(node.get("location"), MapErrorCode.POI_EMPTY),
                    JsonNodes.text(node.get("ad_info"), "adcode"), JsonNodes.text(node, "category"),
                    JsonNodes.number(node, "_distance")));
        }
        Double total = JsonNodes.number(root, "count");
        return new PoiPage(items, total == null ? items.size() : total.intValue(),
                query.page(), query.size(), NAME);
    }

    /**
     * {@inheritDoc}
     */
    @Override
    public RouteResult route(RouteQuery query) {
        GeoPoint from = CoordTransform.convert(query.origin(), CoordType.GCJ02);
        GeoPoint to = CoordTransform.convert(query.destination(), CoordType.GCJ02);
        MultiValueMap<String, String> params = baseParams();
        params.add("from", from.lat() + "," + from.lng());
        params.add("to", to.lat() + "," + to.lng());
        JsonNode root = ProviderHttp.get(client(), NAME, pathOf(query.mode()), params);
        return parseRoute(root, query);
    }

    /**
     * 解析路径规划响应。
     *
     * <p>包内可见而非私有：折线是「纬度在前 + 前向差分压缩」的数值数组，与高德的文本串
     * 完全两套格式，最容易抄错且错了不报错（画出来是一条错的线）。拆出来才能拿官方样例
     * 直接断言，不必为它起 HTTP 桩。</p>
     *
     * @param root  响应根节点
     * @param query 原始查询（回填出行方式与供应商名）
     * @return 路径规划结果
     */
    RouteResult parseRoute(JsonNode root, RouteQuery query) {
        requireStatus(root, MapErrorCode.ROUTE_EMPTY);
        JsonNode routes = JsonNodes.child(root, "result", "routes");
        JsonNode first = routes == null || !routes.isArray() || routes.isEmpty() ? null : routes.get(0);
        if (first == null) {
            throw new BizException(MapErrorCode.ROUTE_EMPTY, "map.provider.tencent.route-empty",
                    "tencent 未返回可用路线");
        }
        Double distance = JsonNodes.number(first, "distance");
        Double duration = JsonNodes.number(first, "duration");
        // 腾讯的 duration 单位是分钟，与高德的秒不同，这里不再除 60
        List<GeoPoint> polyline = RoutePolyline.toWgs84(
                RoutePolyline.decodeTencent(first.get("polyline"), RoutePolyline.MAX_POINTS));
        return new RouteResult(distance == null ? 0 : distance, duration == null ? 0 : duration.intValue(),
                query.mode(), NAME, polyline);
    }

    /**
     * 组装带 Key 的公共参数
     *
     * @return 参数表
     */
    private MultiValueMap<String, String> baseParams() {
        MultiValueMap<String, String> params = new LinkedMultiValueMap<>();
        MapProperties.ProviderConfig config = settings.effective(NAME);
        params.add(PARAM_KEY, config == null ? "" : config.getKey());
        return params;
    }

    /**
     * 取当前可用的 HTTP 客户端。
     *
     * <p>配置在管理页保存后会被重载，这里用 Key 与基址签名判断是否需要重建客户端，
     * 避免每个请求都新建连接池。</p>
     *
     * @return REST 客户端
     * @throws BizException 供应商未配置时抛出
     */
    private RestClient client() {
        MapProperties.ProviderConfig config = settings.effective(NAME);
        if (config == null || !StringUtils.hasText(config.getKey())
                || !StringUtils.hasText(config.getBaseUrl())) {
            throw new BizException(MapErrorCode.PROVIDER_UNAVAILABLE, "map.provider.tencent.not-configured",
                    "tencent 未配置 Key");
        }
        String signature = config.getKey() + "|" + config.getBaseUrl() + "|"
                + config.getConnectTimeoutMillis() + "|" + config.getReadTimeoutMillis();
        if (!signature.equals(clientSignature)) {
            synchronized (this) {
                if (!signature.equals(clientSignature)) {
                    this.client = ProviderHttp.build(config);
                    this.clientSignature = signature;
                }
            }
        }
        return this.client;
    }

    /**
     * 校验状态码，允许无结果错误码透传
     *
     * @param root      响应根节点
     * @param emptyCode 无结果时使用的错误码
     */
    private void requireStatus(JsonNode root, int emptyCode) {
        JsonNode status = root.get("status");
        int code = status == null ? -1 : status.asInt(-1);
        if (code == STATUS_EMPTY) {
            throw new BizException(emptyCode, "map.provider.tencent.no-match", "tencent 未匹配到结果");
        }
        if (code != STATUS_OK) {
            String message = JsonNodes.text(root, "message");
            throw new BizException(MapErrorCode.PROVIDER_FAILED, "map.provider.tencent.status-failed",
                    "tencent 返回 status=" + code + "，" + message, code, message);
        }
    }

    /**
     * 校验状态码并取出 {@code result} 节点
     *
     * @param root      响应根节点
     * @param emptyCode 无结果时使用的错误码
     * @return result 节点
     */
    private JsonNode requireResult(JsonNode root, int emptyCode) {
        requireStatus(root, emptyCode);
        JsonNode result = root.get("result");
        if (result == null || result.isNull()) {
            throw new BizException(emptyCode, "map.provider.tencent.no-result", "tencent 未返回结果");
        }
        return result;
    }

    /**
     * 把腾讯的 GCJ-02 坐标点转为 WGS84
     *
     * @param node     含 {@code lng}/{@code lat} 的节点
     * @param errorCode 坐标缺失时使用的错误码
     * @return WGS84 坐标点
     */
    private GeoPoint toWgs84(JsonNode node, int errorCode) {
        Double lng = JsonNodes.number(node, "lng");
        Double lat = JsonNodes.number(node, "lat");
        if (lng == null || lat == null) {
            throw new BizException(errorCode, "map.provider.tencent.coord-missing", "tencent 返回结果缺少坐标");
        }
        return CoordTransform.convert(new GeoPoint(lng, lat, CoordType.GCJ02), CoordType.WGS84);
    }

    /**
     * 出行方式映射到腾讯路径
     *
     * @param mode 出行方式
     * @return 接口路径
     */
    private String pathOf(RouteMode mode) {
        return switch (mode) {
            case DRIVING -> PATH_DRIVING;
            case WALKING -> PATH_WALKING;
            case CYCLING -> PATH_CYCLING;
        };
    }
}
