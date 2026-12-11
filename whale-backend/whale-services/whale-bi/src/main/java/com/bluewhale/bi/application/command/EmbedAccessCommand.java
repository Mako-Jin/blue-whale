package com.bluewhale.bi.application.command;

import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 嵌入数据解析命令。
 *
 * <p>已登录换票走 {@code ticket}；匿名嵌入走 {@code ts + nonce + sign} 三元组，
 * 二者互斥，同时携带时优先票据。</p>
 *
 * @author BlueWhale
 */
@Data
public class EmbedAccessCommand {

    /** 一次性票据（登录态换取，TTL 300s） */
    @Size(max = 64, message = "票据最多 64 个字符")
    private String ticket;

    /** 匿名签名时间戳 */
    @Size(max = 32, message = "时间戳最多 32 个字符")
    private String ts;

    /** 匿名签名随机串（一次性） */
    @Size(max = 64, message = "nonce 最多 64 个字符")
    private String nonce;

    /** 匿名签名 */
    @Size(max = 128, message = "签名最多 128 个字符")
    private String sign;

    /** 宿主页面来源（embed 页从 document.referrer/ancestorOrigins 读取后回传） */
    @Size(max = 512, message = "来源最长 512 个字符")
    private String origin;
}
