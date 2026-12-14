package com.bluewhale.map.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

/**
 * 批量距离请求。
 *
 * <p>起点与目标点都必须给全坐标：距离是两点之间的量，起点缺一半只能拒绝；
 * 这里与 {@link PointRequest} 用同一套必填 + 范围校验，避免「目标点挡得住、起点挡不住」
 * 的口径差。</p>
 *
 * @author BlueWhale
 */
@Data
public class DistanceRequest {

    /** 起点经度 */
    @NotNull(message = "{validation.map.distance.origin-lng-required}")
    @DecimalMin(value = "-180", message = "{validation.map.distance.origin-lng-range}")
    @DecimalMax(value = "180", message = "{validation.map.distance.origin-lng-range}")
    private Double originLng;

    /** 起点纬度 */
    @NotNull(message = "{validation.map.distance.origin-lat-required}")
    @DecimalMin(value = "-90", message = "{validation.map.distance.origin-lat-range}")
    @DecimalMax(value = "90", message = "{validation.map.distance.origin-lat-range}")
    private Double originLat;

    /** 坐标系（缺省按对外展示坐标系） */
    private String coordType;

    /** 目标点列表 */
    @Valid
    @NotEmpty(message = "{validation.map.distance.targets-required}")
    @Size(max = 200, message = "{validation.map.distance.targets-max}")
    private List<PointRequest> targets;
}
