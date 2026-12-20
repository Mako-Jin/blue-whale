# -*- coding: utf-8 -*-
"""为 whale-video 浏览器逐页点检（whale-frontend/e2e/tools/video-ui-check.mjs）造数。

前置：whale-video(8098) 与 whale-file(8085) 已起服，bluewhale_video 已迁移。
用法（直连服务注入身份头，等价网关口径）：python scripts/video-ui-seed.py
产出（固定标题，点检脚本按标题定位）：
  3 条短视频（公开×2 + 私密×1，含 1 个点赞/收藏/评论/观看进度）
  1 个系列 + 2 集视频、2 部电影、1 个片单（含 2 部电影）、1 份已签署上传声明。
测试视频为内联的 3 秒 VP9 WebM（伪造 mp4 头无法解码，播放页会一直报加载失败）。
"""
import base64
import json
import sys
import urllib.error
import urllib.request
import uuid

BASE = "http://127.0.0.1:8098"
FILE_BASE = "http://127.0.0.1:8085"
USER_ID = "1"
TENANT_ID = "1"
PERMS = ",".join([
    "sys:file:upload", "sys:file:delete",
    "sys:video:browse", "sys:video:upload", "sys:video:like",
    "sys:video:favorite", "sys:video:comment:create",
    "sys:video:content:list", "sys:video:content:add", "sys:video:content:edit",
    "sys:video:content:delete", "sys:video:content:publish", "sys:video:content:offline",
    "sys:video:content:takedown", "sys:video:comment:audit", "sys:video:stat:view",
    "sys:video:category:manage", "sys:video:series:manage",
    "sys:video:movie:manage", "sys:video:creator:manage",
])


def headers(extra=None):
    h = {
        "X-User-Id": USER_ID,
        "X-Tenant-Id": TENANT_ID,
        "X-Permission-Codes": PERMS,
    }
    if extra:
        h.update(extra)
    return h


def call(method, path, body=None, base=BASE, ok_only=True):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(base + path, data=data, method=method)
    for k, v in headers().items():
        req.add_header(k, v)
    if data is not None:
        req.add_header("Content-Type", "application/json;charset=utf-8")
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            text = resp.read().decode("utf-8")
            code = resp.status
    except urllib.error.HTTPError as exc:
        text = exc.read().decode("utf-8", "replace")
        code = exc.code
    try:
        parsed = json.loads(text)
    except ValueError:
        parsed = {"raw": text}
    if ok_only and (code != 200 or parsed.get("code") != 0):
        raise RuntimeError(f"{method} {path} -> HTTP {code} {text[:400]}")
    return parsed.get("data")


def upload(content_type, filename, payload):
    boundary = "----bw" + uuid.uuid4().hex
    parts = []
    parts.append(("--" + boundary + "\r\n").encode())
    parts.append(
        (f'Content-Disposition: form-data; name="file"; filename="{filename}"\r\n'
         f"Content-Type: {content_type}\r\n\r\n").encode()
    )
    parts.append(payload)
    parts.append(("\r\n--" + boundary + "--\r\n").encode())
    body = b"".join(parts)
    req = urllib.request.Request(FILE_BASE + "/file/v1/upload", data=body, method="POST")
    for k, v in headers().items():
        req.add_header(k, v)
    req.add_header("Content-Type", "multipart/form-data; boundary=" + boundary)
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    if data.get("code") != 0:
        raise RuntimeError("upload failed: " + json.dumps(data, ensure_ascii=False)[:300])
    return data["data"]["id"]


# 3 秒 VP9 WebM 测试片（由 .toolchains/playwright/ffmpeg 生成并内联；旧版伪造 mp4 头无法解码，
# 页面会一直停在「视频加载失败」）。原始文件 3428 字节。
VIDEO_WEBM_B64 = (
    "GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAA00EU2bdLpNu4tTq4QVSalmU6yBoU27i1Or"
    "hBZUrmtTrIHWTbuMU6uEElTDZ1OsggEoTbuMU6uEHFO7a1Osgg0e7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
    "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsCrX"
    "sYMPQkBNgIxMYXZmNjEuMS4xMDBXQYxMYXZmNjEuMS4xMDBEiYhAp3AAAAAAABZUrmvNrgEAAAAAAABE14EBc8WIDsOgoWZh"
    "nTmcgQAitZyDdW5kiIEAhoVWX1ZQOYOBASPjg4QF9eEA4JWwggFAuoG0moECVbCIVbeBAlW4gQISVMNn/nNzn2PAgGfImUWj"
    "h0VOQ09ERVJEh4xMYXZmNjEuMS4xMDBzc9ljwItjxYgOw6ChZmGdOWfIpEWjh0VOQ09ERVJEh5dMYXZjNjEuMy4xMDAgbGli"
    "dnB4LXZwOWfIoUWjiERVUkFUSU9ORIeTMDA6MDA6MDMuMDAwMDAwMDAwAB9DtnVLbeeBAKNIjIEAAICCSYNCABPwCzYAOCQc"
    "GEIABnB8HJ5JipuhPW6PddR9ciP2/uBf8Q8/t7l2ov3/Rbu9V6T2L2LpHpuot1ek6b6j13qhYP4ecYt973Wpn3sfLQVrSiV7"
    "5sB6v+Ltnr8Tfo+T+zN/+yOg/YPUSHfh9s+d7WRfxeuH2AAAMUOa3SLaQDeo6PTLR1xVZ0ftVQqDm4Pgh4h2TYkw0tB8LTJv"
    "QKn0DyCM7LkROp7McV6esP7CQFZEXPD6yNRbkIF21dD9U5+BWTQSG2dokOW2cw+rZagvWp7KRc2pB4YbDMR57ExYQJE6IVuE"
    "2ngoMKwlKFC6ZO0Fa73AIRT7JWVmWZmRZ8egO5EoHxb3q6wOMFIAAAAACKztJTAQcVyZDVzyBmmXkn+zFdWaOJ1mUKuFEPIY"
    "dU3aIEx7Cm75RdNV2YqAAaKtB3Rm1y2c5+4lFR1aTNZSvWMlCnGKi1nb/QyGbT+YtCiN90aqy7EYsfdHg0IafGiXeY33eW2J"
    "rIp/Ow0uDd4v7KvK2pdG034dQoh3h4pa5zfKiI7fgNH00YIkyQgD3a1ZOJ/FAir7EojdXWQi8PjjPVUY59//BkPq0XhWHk2t"
    "f/n//cBChKCHWHGa6FHaayG1WddVLMLKaTaDqwQS/x4B/Tv/xDUv4MLRVLTjU4lYokEdAhEgphyCvwumRMtQp8mWH5ZmWVBK"
    "oyc4x2fuZm0K18pAN3UE9giKupWCl4E/uIZui9sYy3acxFoYPl2AAj1vlR/OF0hrhPj79ZXTUKIUr5kPqoyi4IhO8kSHNHzr"
    "r9QVFdH3HKgD5uTUvWXpAeiqxWQSjVl5YuUePHH9IvD8s17hN/SHPODmfFMlA6hl9qt/WoqGDYNvSWqXPgMc8gOzWJ781yD0"
    "mM0TK9FU76w2KJ9wZ4MvXwzd83Yd1d0agvJYs7vu/350mOsjbY2u/0x4bkSVMEB26bYd7Doh9vYZNN6yR8aVwgjCLy8xK6ys"
    "Xsj4WTyZYqIoZ6b7RAWtOGflNqVrGyq+CYJPYOoMqWucrjIBv//dTAoD/6lA3aTHHCFtRzzWNj3jVJp724eVHOkNnHuAsOXd"
    "DSnrFSXTWjTrvMuO6PzGRQaQFbvwmBq0ArcUtTt0EmxiI/3SLJHiKmyyDr0dsh0RQe7cWNjG0n+5pAcT0DENX7HXdP7AYs1c"
    "5J1cSbuppe5ks1Rx4LBhtLXzqloH3yzZyhez4JMcomcV7tPmEvfJlH/zl7NuivxYHl83RWAnsKbx3ctbLRuJ0UbZRIQ7+L0w"
    "HHhW6pz+apaK+QfIe0J+gHXDqBJ+gJTf9XNRB2lk+M3zwOza/1ctdC40eMskSu26WeqlJpT42sz8lT5a6FS/+yVSksG3nO7F"
    "+k7rIFqZ20LYl+kAEPeIo+uSMuyiitlhMj9as0fAH8FHuTANfjnV31d9L287hRu36DSkoJTDEjYJ8R+FMg4CJjSjs/vgZAMb"
    "icnNRfS5e95TqGOyY2CE+0RxU7pbpj2Fuv9yDh2N4+ZCRGEQQ6fWn+hWgxesKE4RYcYDnaxEs4xQo+V4ePpFSD+RVlwBjWho"
    "iH74M1y37tYZ8m569zcWg+lDjeUVUM/+auSQjmkgVBqJ8f5cJ3DTK36h2nZx1BmHzyVxXEL4htQ/+vrbe3A3MVo4iICCp4h2"
    "6980JPX1wev5217BwPejG4thzPohwC4MmvkUnkkNPLtLxCHfYojR9DLh37+aHroYZaKcnlR41POYV/UVJ2y/DoO4i0MNqsjI"
    "1V7jMCKAhosuBw5kbbkB3Ixg7WQsCqJHLQ0/8C49ZsEgaXOphzFo4HP36qNg4hGDvvjFeTV9OGqOAwGb0ZZncEdbiyWzcqEm"
    "8Umb3K9YwavdclKwoyPcPXsE8uN8f8h/xsFfIJH0xyfkafkczh/T/5OTxv76FTJF8GtB1xdSPSqBgdPuE8o2kqImNnZK91wq"
    "2PgsRlbHABZcaQYgglUzPLzBuuS3h3i/8TscUzzSBUJO8Fj/qE5qJQCU7xgioxyb5i40GaXzMJHjepF+ykPmztzqxuLXijL+"
    "ekeaBx8HLgkkYazX0DlzDTW9HyKsOXgeUFlbbWXWayg3Gp6e8jaPuhUQr4ckjV/acDYi1Q8KdReyvCaiecyqMlhenQh6XuH4"
    "Z6pIdqweeREDaNSPlLszIoK+09bu+zdRuQh33T+Jvh6zmFjCyxnrgqATmyPyC25Z2wOlqBia7J6YVxaBMnD/IAA04Ukdxl+q"
    "nNCirujh2vR2rLPnXtmVeeetRJng1x2RYwKXA4GfhrHkAVNGPf2uFzyJ1oXrR94+gSGuT7LT+qCDImRPHf9OxZZPip4jvf+3"
    "+RArYf3V6fmdo51SjSKtLuLWkAdh+zyBonw6V9AdSpBW8K6nKy3z6X/PLzYq2LSEY7ZXCZmuQ0TAcSuNIbkc9v4SQ6Ko6gHL"
    "ieJ/03VLN+V12Oo0dby6r40wGCT6AKyX/tAiftsRZ7525lD1zdqYj2zsJdDBlZ25SkoHMHprq+6xMQXRRRFKZgCMAnnsOpmh"
    "K/UgXsFtHEJL+90b90CEoU7bReuKoFsxbJwnuh2ZPEYVVZeQuVXpn0FsBqAlmZcoWD9EMHvo51+wuWoJUxx7QZqRNA631fxG"
    "gBOjxm61STzdvKADYNScXM1PqUAYrZ9X1Ehl96kyZK3KLV2M8UhIR5B/BfP0Ee6sZaTigCQTidTVXCJQCZUcAmYLMP9YyUt1"
    "GwnwAPwJ0dnstm164GnhhJT81abjslwZm5XSRlj3Ot8koho1x1JDw87afMYlJLoduis4D+C85Sc5RGaSTpAQpYL/k5pfn/oL"
    "QNtSz2o+E+yOx7u5nDx3VhXV1TidalDpiqUM10sMi2Ez01pT3GQxNpL1/rK2Vr9j+d6ptf60dB41hEVVh85hXa+4oQ/lQRiY"
    "4p/6GK6uvlcJgACjnYEAZACGAECS8AElAAAMYAAAAYfkQAAPMqsNWzEQo5eBAMgAhgBAkpwATEAAAyAAAGxmovXCAKOXgQEs"
    "AIYAQJKcAEogAAMgAABsZqL1wgCjl4EBkACGAECSnABJAAADIAAAbGai9cIAo5eBAfQAhgBAkpwAR8AAAyAAAGxmovXCAKOX"
    "gQJYAIYAQJKcAEcgAAMgAABsZqL1wgCjl4ECvACGAECSnABGgAADIAAAbGai9cIAo5eBAyAAhgBAkpwARgAAAyAAAGxmovXC"
    "AKOXgQOEAIYAQJKcAEWAAAMgAABsZqL1wgCjl4ED6ACGAMCSnABC4AADIAAAbGai9cIAo5eBBEwAhgBAkpwARQAAAyAAAGxm"
    "ovXCAKOXgQSwAIYAQJKcAESgAAMgAABsZqL1wgCjl4EFFACGAECSnABEIAADIAAAbGai9cIAo5eBBXgAhgBAkpwAQ+AAAyAA"
    "AGxmovXCAKOXgQXcAIYAQJKcAEOAAAMgAABsZqL1wgCjl4EGQACGAECSnABDIAADIAAAbGai9cIAo5eBBqQAhgBAkpwAQuAA"
    "AyAAAGxmovXCAKOXgQcIAIYAQJKcAEKgAAMgAABsZqL1wgCjl4EHbACGAECSnABCYAADIAAAbGai9cIAo5eBB9AAhgDAkpwA"
    "QIAAAyAAAGxmovXCAKOXgQg0AIYAQJKcAEIgAAMgAABsZqL1wgCjl4EImACGAECSnABCAAADIAAAbGai9cIAo5eBCPwAhgBA"
    "kpwAQcAAAyAAAGxmovXCAKOXgQlgAIYAQJKcAEGgAAMgAABsZqL1wgCjl4EJxACGAECSnABBgAADIAAAbGai9cIAo5eBCigA"
    "hgBAkpwAQUAAAyAAAGxmovXCAKOXgQqMAIYAQJKcAEEgAAMgAABsZqL1wgCjl4EK8ACGAECSnABBAAADIAAAbGai9cIAo5eB"
    "C1QAhgBAkpwAQOAAAyAAAGxmovXCABxTu2uRu4+zgQC3iveBAfGCAavwgQM="
)
VIDEO_BYTES = base64.b64decode(VIDEO_WEBM_B64)
# 1x1 透明 PNG 作为封面 / 海报
PNG_BYTES = bytes.fromhex(
    "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489"
    "0000000d49444154789c6360000002000100e221bc330000000049454e44ae426082"
)


def main():
    out = {}
    video_file = upload("video/webm", "ui-demo.webm", VIDEO_BYTES)
    cover_file = upload("image/png", "ui-cover.png", PNG_BYTES)
    print("files:", video_file, cover_file)

    call("POST", "/video/v1/declaration/accept",
         {"version": "V1", "contentSource": "ORIGINAL"})

    # 短视频：3 条（其中 1 条私密），全部发布
    shorts = []
    for idx, (title, vis) in enumerate([
        ("点检短视频·晨跑", "PUBLIC"),
        ("点检短视频·街角咖啡", "PUBLIC"),
        ("点检短视频·私密片段", "PRIVATE"),
    ], start=1):
        cid = call("POST", "/video/v1/user/shorts", {
            "title": title,
            "description": "浏览器逐页点检造数 " + title,
            "fileId": video_file,
            "coverFileId": cover_file,
            "durationMs": 3000,
            "width": 1080,
            "height": 1920,
            "contentSource": "ORIGINAL",
            "visibility": vis,
        })
        call("POST", f"/video/v1/user/shorts/{cid}/publish")
        shorts.append(cid)
    out["shorts"] = shorts

    # 系列 + 2 集视频
    series = call("POST", "/video/v1/admin/series", {
        "title": "点检系列·蓝鲸纪事",
        "description": "系列页点检造数",
        "coverFileId": cover_file,
        "sortNo": 1,
    })
    series_id = series["id"]
    call("POST", f"/video/v1/admin/series/{series_id}/publish")
    videos = []
    for ep in (1, 2):
        vid = call("POST", "/video/v1/user/videos", {
            "title": f"点检视频·第{ep}集",
            "description": "视频页点检造数",
            "fileId": video_file,
            "coverFileId": cover_file,
            "durationMs": 3000,
            "width": 1920,
            "height": 1080,
            "contentSource": "ORIGINAL",
            "seriesId": series_id,
            "episodeNo": ep,
            "visibility": "PUBLIC",
        })
        call("POST", f"/video/v1/user/videos/{vid}/publish")
        videos.append(vid)
    out["seriesId"] = series_id
    out["videos"] = videos

    # 电影 2 部 + 片单
    movies = []
    for title in ("点检电影·深海回声", "点检电影·星河旅途"):
        mv = call("POST", "/video/v1/admin/movies", {
            "videoFileId": video_file,
            "title": title,
            "subtitle": "演示影片",
            "description": "电影页点检造数",
            "durationMs": 5400000,
            "width": 1920,
            "height": 1080,
            "posterFileId": cover_file,
            "director": "点检导演",
            "actors": "演员甲,演员乙",
            "region": "中国大陆",
            "language": "中文",
            "releaseDate": "2026-01-01",
            "rating": 8.5,
            "licenseSource": "OWNED",
            "licenseNo": "UI-DEMO-001",
            "licenseExpireAt": "2028-12-31T23:59:59",
        })
        mid = mv["id"]
        call("POST", f"/video/v1/admin/movies/{mid}/publish")
        movies.append(mid)
    out["movies"] = movies

    collection = call("POST", "/video/v1/admin/collections", {
        "title": "点检片单·周末观影",
        "description": "片单页点检造数",
        "coverFileId": cover_file,
        "sortNo": 1,
    })
    cid_coll = collection["id"]
    call("POST", f"/video/v1/admin/collections/{cid_coll}/item", {"contentId": movies[0], "sortNo": 1})
    call("POST", f"/video/v1/admin/collections/{cid_coll}/item", {"contentId": movies[1], "sortNo": 2})
    call("POST", f"/video/v1/admin/collections/{cid_coll}/publish")
    out["collectionId"] = cid_coll

    # 互动与观看进度：让「我的」页有点赞 / 收藏 / 历史 / 评论
    target = shorts[0]
    call("POST", f"/video/v1/content/{target}/like")
    call("POST", f"/video/v1/content/{target}/favorite")
    call("POST", f"/video/v1/content/{target}/comment", {"content": "点检评论：画面很清晰"})
    call("POST", "/video/v1/play/progress", {"contentId": target, "positionMs": 5000, "durationMs": 15000})

    print(json.dumps(out, ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:  # noqa: BLE001
        print("SEED-FAIL:", exc, file=sys.stderr)
        sys.exit(1)
