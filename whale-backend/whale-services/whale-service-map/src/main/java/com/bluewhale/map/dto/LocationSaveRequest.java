package com.bluewhale.map.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 业务打点请求。
 *
 * <p>坐标与地址二选一：给坐标就直接落（如从地图上点选），只给地址就先解析再落。
 * 两者都给时以坐标为准，地址作为展示值——用户手填的地址往往比解析结果更符合他的习惯。</p>
 *
 * <p><b>这里只挡越界值，不强制坐标必填</b>：只给地址是合法用法。只给经度不给纬度时
 * 按「没给坐标」处理（走地址解析分支，经度被忽略）——这是有意的语义，不是遗漏；
 * 成对校验写在这里反而会把「只填地址」的正常请求一起挡掉。</p>
 *
 * @author BlueWhale
 */
@Data
public class LocationSaveRequest {

    /** 地址（与坐标二选一） */
    @Size(max = 200, message = "{validation.map.location.address-max}")
    private String address;

    /** 经度 */
    @DecimalMin(value = "-180", message = "{validation.map.location.lng-range}")
    @DecimalMax(value = "180", message = "{validation.map.location.lng-range}")
    private Double lng;

    /** 纬度 */
    @DecimalMin(value = "-90", message = "{validation.map.location.lat-range}")
    @DecimalMax(value = "90", message = "{validation.map.location.lat-range}")
    private Double lat;

    /** 坐标系（缺省按对外展示坐标系） */
    private String coordType;

    /** 备注 */
    @Size(max = 200, message = "{validation.map.location.remark-max}")
    private String remark;
}
