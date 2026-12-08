package com.bluewhale.im.support.content;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * 位置消息处理器：{@code LOCATION}。
 *
 * <p>只接受经纬度与可选的名称、地址；经纬度必须落在合法区间，避免脏坐标进入前端地图组件。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class LocationContentTypeHandler implements ContentTypeHandler {

    /** 纬度上限 */
    private static final double MAX_LATITUDE = 90D;

    /** 经度上限 */
    private static final double MAX_LONGITUDE = 180D;

    /** 地点名称最大长度 */
    private static final int MAX_NAME_LENGTH = 64;

    /** 地址最大长度 */
    private static final int MAX_ADDRESS_LENGTH = 255;

    private final ObjectMapper objectMapper;

    @Override
    public boolean supports(String contentType) {
        return "LOCATION".equals(contentType);
    }

    @Override
    public boolean clientSendable() {
        return true;
    }

    @Override
    public String normalize(String contentType, String content) {
        JsonNode node = JsonContentSupport.parseObject(objectMapper, content);
        Double latitude = JsonContentSupport.decimal(node, "latitude");
        Double longitude = JsonContentSupport.decimal(node, "longitude");
        if (latitude == null || longitude == null
                || Math.abs(latitude) > MAX_LATITUDE || Math.abs(longitude) > MAX_LONGITUDE) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.location.coordinate-invalid", "位置坐标超出合法范围");
        }
        ObjectNode normalized = objectMapper.createObjectNode();
        normalized.put("latitude", latitude);
        normalized.put("longitude", longitude);
        JsonContentSupport.putText(normalized, "name", JsonContentSupport.text(node, "name"), MAX_NAME_LENGTH);
        JsonContentSupport.putText(normalized, "address", JsonContentSupport.text(node, "address"),
                MAX_ADDRESS_LENGTH);
        return objectMapper.writeValueAsString(normalized);
    }
}
