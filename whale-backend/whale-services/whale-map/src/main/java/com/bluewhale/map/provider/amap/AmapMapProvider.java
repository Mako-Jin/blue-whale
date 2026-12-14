package com.bluewhale.map.provider.amap;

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
 * 高德地图适配器。
 *
 * <p><b>为什么第二家是高德</b>：它和腾讯同为 GCJ-02，转换口径一致，出问题时不会把
 * 「坐标系算错」和「供应商差异」混在一起；同时它的路径规划在国内覆盖较好，
 * 适合作为 {@code ROUTE} 能力的首选。</p>
 *
 * <p><b>数字都是字符串</b>：高德把 {@code distance}、{@code duration}、{@code count}
 * 一律返回成字符串，且空字段可能是字面量 {@code "[]"}。取数统一走 {@link JsonNodes}，
 * 它已把这类空值折成 {@code null}。</p>
 *
 * <p><b>耗时单位</b>：高德返回秒，这里换算成分钟，与腾讯适配器保持一致。</p>
 *
 * @author BlueWhale
 */
@Component
public class AmapMapProvider implements MapProvider {

    /** 供应商名（与配置键一致） */
    private static final String NAME = "amap";

    /** 状态码：成功（高德用字符串表达） */
    private static final String STATUS_OK = "1";

    /** 地理编码路径 */
    private static final String PATH_GEOCODE = "/v3/geocode/geo";

    /** 逆地理路径 */
    private static final String PATH_REGEO = "/v3/geocode/regeo";

    /** 地点检索路径 */
    private static final String PATH_PLACE = "/v3/place/text";

    /** 驾车路径 */
    private static final String PATH_DRIVING = "/v3/direction/driving";

    /** 步行路径 */
    private static final String PATH_WALKING = "/v3/direction/walking";

    /** 骑行路径 */
    private static final String PATH_CYCLING = "/v3/direction/bicycling";

    /** 参数名：Key */
    private static final String PARAM_KEY = "key";

    /** 折线点数量上限：超出只取前 N 个，避免一条长途路线把响应撑到几 MB */
    private static final int MAX_POLYLINE_POINTS = 2000;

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
    public AmapMapProvider(MapProviderSettingsService settings) {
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
            params.add("city", query.city());
        }
        JsonNode root = ProviderHttp.get(client(), NAME, PATH_GEOCODE, params);
        requireOk(root);
        List<JsonNode> geocodes = JsonNodes.items(root, "geocodes");
        if (geocodes.isEmpty()) {
            throw new BizException(MapErrorCode.GEOCODE_EMPTY, "map.provider.amap.address-not-found",
                    "amap 未匹配到地址");
        }
        JsonNode first = geocodes.get(0);
        GeoPoint point = parseLngLat(JsonNodes.text(first, "location"), MapErrorCode.GEOCODE_EMPTY);
        return new GeocodeResult(point, JsonNodes.text(first, "formatted_address"),
                JsonNodes.text(first, "province"), JsonNodes.text(first, "city"),
                JsonNodes.text(first, "district"), JsonNodes.text(first, "adcode"),
                JsonNodes.text(first, "level"), NAME);
    }

    /**
     * {@inheritDoc}
     *
     * <p><b>街道与门牌在嵌套对象里</b>：高德的 {@code addressComponent} 没有平铺的
     * {@code street} / {@code street_number}，两者在 {@code addressComponent.streetNumber}
     * 这个对象下的 {@code street} 与 {@code number}。按平铺字段取会恒为 {@code null}
     * （{@code JsonNodes.text} 对对象节点取不到文本），而且 {@code extensions=all}
     * <b>不会</b>把它拍平——{@code base} 已经包含这段信息，加大响应体没用。</p>
     */
    @Override
    public RegeoResult regeo(RegeoQuery query) {
        GeoPoint gcj = CoordTransform.convert(query.point(), CoordType.GCJ02);
        MultiValueMap<String, String> params = baseParams();
        params.add("location", gcj.lng() + "," + gcj.lat());
        params.add("radius", String.valueOf(query.radiusMeters()));
        params.add("extensions", "base");
        JsonNode root = ProviderHttp.get(client(), NAME, PATH_REGEO, params);
        requireOk(root);
        JsonNode regeocode = root.get("regeocode");
        String formatted = JsonNodes.text(regeocode, "formatted_address");
        if (formatted == null) {
            throw new BizException(MapErrorCode.REGEO_EMPTY, "map.provider.amap.address-not-found",
                    "amap 未匹配到地址");
        }
        JsonNode comp = JsonNodes.child(regeocode, "addressComponent");
        JsonNode street = JsonNodes.child(comp, "streetNumber");
        return new RegeoResult(formatted, JsonNodes.text(comp, "province"), JsonNodes.text(comp, "city"),
                JsonNodes.text(comp, "district"), JsonNodes.text(comp, "adcode"),
                JsonNodes.text(street, "street"), JsonNodes.text(street, "number"), NAME);
    }

    /**
     * {@inheritDoc}
     */
    @Override
    public PoiPage searchPoi(PoiQuery query) {
        MultiValueMap<String, String> params = baseParams();
        params.add("keywords", query.keyword());
        params.add("city", query.city() == null ? "" : query.city());
        params.add("page", String.valueOf(query.page()));
        params.add("offset", String.valueOf(query.size()));
        JsonNode root = ProviderHttp.get(client(), NAME, PATH_PLACE, params);
        requireOk(root);
        List<Poi> items = new ArrayList<>();
        for (JsonNode node : JsonNodes.items(root, "pois")) {
            items.add(new Poi(JsonNodes.text(node, "id"), JsonNodes.text(node, "name"),
                    JsonNodes.text(node, "address"),
                    parseLngLat(JsonNodes.text(node, "location"), MapErrorCode.POI_EMPTY),
                    JsonNodes.text(node, "adcode"), JsonNodes.text(node, "type"),
                    JsonNodes.number(node, "distance")));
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
        params.add("origin", from.lng() + "," + from.lat());
        params.add("destination", to.lng() + "," + to.lat());
        JsonNode root = ProviderHttp.get(client(), NAME, pathOf(query.mode()), params);
        requireOk(root);
        List<JsonNode> paths = JsonNodes.items(JsonNodes.child(root, "route"), "paths");
        if (paths.isEmpty()) {
            throw new BizException(MapErrorCode.ROUTE_EMPTY, "map.provider.amap.route-empty",
                    "amap 未返回可用路线");
        }
        JsonNode first = paths.get(0);
        Double distance = JsonNodes.number(first, "distance");
        Double seconds = JsonNodes.number(first, "duration");
        int minutes = seconds == null ? 0 : (int) Math.ceil(seconds / 60.0);
        return new RouteResult(distance == null ? 0 : distance, minutes, query.mode(), NAME,
                parsePolyline(JsonNodes.text(first, "polyline")));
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
            throw new BizException(MapErrorCode.PROVIDER_UNAVAILABLE, "map.provider.amap.not-configured",
                    "amap 未配置 Key");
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
     * 校验高德状态码
     *
     * @param root 响应根节点
     */
    private void requireOk(JsonNode root) {
        String status = JsonNodes.text(root, "status");
        if (!STATUS_OK.equals(status)) {
            String infocode = JsonNodes.text(root, "infocode");
            throw new BizException(MapErrorCode.PROVIDER_FAILED, "map.provider.amap.status-failed",
                    "amap 返回 status=" + status + "，infocode=" + infocode, status, infocode);
        }
    }

    /**
     * 解析 {@code lng,lat} 坐标串并转为 WGS84
     *
     * @param text      坐标串
     * @param errorCode 解析失败使用的错误码
     * @return WGS84 坐标点
     */
    private GeoPoint parseLngLat(String text, int errorCode) {
        GeoPoint gcj = JsonNodes.parseLngLat(text, CoordType.GCJ02);
        if (gcj == null) {
            throw new BizException(errorCode, "map.provider.amap.coord-missing", "amap 返回结果缺少坐标");
        }
        return CoordTransform.convert(gcj, CoordType.WGS84);
    }

    /**
     * 解析高德折线串（{@code lng,lat;lng,lat;...}）
     *
     * @param text 折线串
     * @return 折线点列表（WGS84）
     */
    private List<GeoPoint> parsePolyline(String text) {
        if (text == null || text.isBlank()) {
            return List.of();
        }
        String[] points = text.split(";");
        int limit = Math.min(points.length, MAX_POLYLINE_POINTS);
        List<GeoPoint> result = new ArrayList<>(limit);
        for (int i = 0; i < limit; i++) {
            GeoPoint gcj = JsonNodes.parseLngLat(points[i], CoordType.GCJ02);
            if (gcj != null) {
                result.add(CoordTransform.convert(gcj, CoordType.WGS84));
            }
        }
        return result;
    }

    /**
     * 出行方式映射到高德路径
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
