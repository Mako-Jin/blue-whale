package com.bluewhale.farm.domain.model;

import lombok.AllArgsConstructor;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 本地旧存档中的一块菜畦（一次性导入用）。
 *
 * @author BlueWhale
 */
@Data
@AllArgsConstructor
public class LegacyPlot {

    /** 菜畦下标 0–31 */
    private int index;

    /** 作物编码 */
    private String cropCode;

    /** 本地播种时间；未知时为 {@code null} */
    private LocalDateTime plantedAt;

    /** 本地是否已浇水 */
    private boolean watered;
}
