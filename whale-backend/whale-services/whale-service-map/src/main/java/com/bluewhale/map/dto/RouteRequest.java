package com.bluewhale.map.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

/**
 * 路径规划请求。
 *
 * <p>四个坐标都必须给全并落在合法区间：越界值在供应商侧会被当成「不可达」，返回的错是
 * 路线为空，看起来像路径规划坏了——挡在入口比事后排查便宜。</p>
 *
 * @author BlueWhale
 */
@Data
public class RouteRequest {

    /** 起点经度 */
    @NotNull(message = "{validation.map.route.origin-lng-required}")
    @DecimalMin(value = "-180", message = "{validation.map.route.origin-lng-range}")
    @DecimalMax(value = "180", message = "{validation.map.route.origin-lng-range}")
    private Double originLng;

    /** 起点纬度 */
    @NotNull(message = "{validation.map.route.origin-lat-required}")
    @DecimalMin(value = "-90", message = "{validation.map.route.origin-lat-range}")
    @DecimalMax(value = "90", message = "{validation.map.route.origin-lat-range}")
    private Double originLat;

    /** 终点经度 */
    @NotNull(message = "{validation.map.route.destination-lng-required}")
    @DecimalMin(value = "-180", message = "{validation.map.route.destination-lng-range}")
    @DecimalMax(value = "180", message = "{validation.map.route.destination-lng-range}")
    private Double destinationLng;

    /** 终点纬度 */
    @NotNull(message = "{validation.map.route.destination-lat-required}")
    @DecimalMin(value = "-90", message = "{validation.map.route.destination-lat-range}")
    @DecimalMax(value = "90", message = "{validation.map.route.destination-lat-range}")
    private Double destinationLat;

    /** 坐标系（缺省按对外展示坐标系） */
    private String coordType;

    /** 出行方式：DRIVING / WALKING / CYCLING */
    private String mode;
}
