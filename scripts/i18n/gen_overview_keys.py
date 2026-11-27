#!/usr/bin/env python3
"""生成概览语义键词条（I18N-01 P2）。

从 provider 源码还原每条展示文案，按 `OverviewKeys` 的规则推导语义键，
再用「中文原文键」在 en_US 包里查已有译文，落成三份词条包里的
`overview.<service>.<nodeKey>.*`。

英文译文不重新翻译：中文原文键的译文已经过门禁校验（非空、无中文、与原文不同），
直接搬过来可以保证同一句话在语义键与中文键两条路径下译文一致，不会出现
"概览说 Deliveries、详情页说 Sent" 这种同词两译。

用法：
    python scripts/i18n/gen_overview_keys.py            # 只报告，不写文件
    python scripts/i18n/gen_overview_keys.py --write    # 写入三份词条包
"""
import re
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from overview_keys import BUNDLE, build, collect, load_properties, write_block  # noqa: E402

BUNDLES = ("messages.properties", "messages_zh_CN.properties", "messages_en_US.properties")

SLOT = re.compile(r"\{\d+\}")
CJK = re.compile(r"[\u4e00-\u9fff]")


# 数枢殿副标题的静态底本身含 " · "，且底与后缀在 en 包里都没有独立原文键
# （P2 阶段 subtitle 未键化，这两段被当片段跳过），无法按通用规则拼接，手工给出。
# 底 "八方宫署 · 总控" = Hub of the Pivot；后缀 "殿在册" = halls registered。
SUBTITLE_MANUAL = {
    "八方宫署 · 总控 · {0} 殿在册": "Hub of the Pivot - {0} halls registered",
}

# KPI 副标（hint）与空态备注（note）的英文对照。
#
# 这些文案原先写在 provider 的辅助方法里，两个门禁都扫不到，中文键包里也没有——
# 英文请求下原样露中文。P3b 把它们键化后集中在这里翻译：
# 中文模板即键，译文必须保留同样的 {n} 占位符；`·` 统一译成 ` - `（与既有词条同风格）。
MANUAL_EN = {
    "{0} / {1} 在线": "{0} / {1} online",
    "{0} 棵删除子树待处置": "{0} deleted subtrees to dispose",
    "一切安好": "All clear",
    "七日无新归档": "No new archives in 7 days",
    "上限 {0}": "Cap {0}",
    "严重 {0} · 待确认 {1}": "Critical {0} - Unacknowledged {1}",
    "今日 +{0}": "Today +{0}",
    "今日无计划": "No plan today",
    "今日无人来问": "No one asked today",
    "今日暂无归档": "No archives today",
    "今日尚未执行": "No runs yet today",
    "作者交了稿，等着放行": "Submitted by authors, awaiting approval",
    "作者对驳回或处置不服，等复核": "Authors disputing a rejection or takedown",
    "供应商未限流": "No vendor rate limit",
    "停用 {0} 个": "{0} disabled",
    "停用 {0} 件": "{0} disabled",
    "先审后发，压着没放行": "Review before publish; held back",
    "全部上册": "All registered",
    "全部在有效期": "All still valid",
    "全部启用": "All enabled",
    "共 {0} 个定义 · 停用 {1}": "{0} definitions - {1} disabled",
    "共 {0} 份 · 检索不到 {1} 份": "{0} documents - {1} unsearchable",
    "其中超时 {0} 笔 · 今日自动关单 {1}": "{0} overdue - {1} auto-closed today",
    "协议已签，等运营过目": "Agreement signed, awaiting operations review",
    "单聊 {0} · 机器人 {1}": "Direct {0} - Bot {1}",
    "卡住 {0} · 近七日作废 {1}": "Stuck {0} - Voided in 7 days {1}",
    "压着没放行，观众等不到自己的留言": "Held back; viewers wait for their comments",
    "发布审批没有积压": "No publish approvals pending",
    "发布审批积压，要人去核": "Publish approvals piling up",
    "同步账全通": "All syncs clear",
    "同步都跟得上": "Syncs are up to date",
    "含处理中，SLA 24h，超时升级": "Includes in-progress; SLA 24h, escalated on breach",
    "售后没有积压": "No after-sales backlog",
    "回收站是空的": "Trash is empty",
    "在册 {0} · 销毁 {1}": "{0} registered - {1} destroyed",
    "场景里还没有星标": "No markers in scenes yet",
    "审批中 {0} · 签署中 {1}": "{0} approving - {1} signing",
    "对下架不服，等着复核": "Disputing takedown, awaiting review",
    "尚无启用设备": "No enabled devices",
    "已全部办结": "All cleared",
    "均在观察窗口内": "All within the observation window",
    "已发布 {0} · 草稿 {1}": "{0} published - {1} draft",
    "已归档 {0} · 已终止 {1}": "{0} archived - {1} terminated",
    "已收款未发货，要人去发": "Paid but not shipped; needs action",
    "已用八成以上": "Over 80% used",
    "平均 {0} 条/会话 · 近七日 {1}": "{0} messages/conversation - {1} in 7 days",
    "库存充足": "Stock is sufficient",
    "归档 {0} 个": "{0} archived",
    "归档 {0} 处": "{0} archived",
    "待办 {0} · 进行中 {1}": "To do {0} - In progress {1}",
    "待审核 {0} · 待退货 {1}": "{0} to review - {1} awaiting return",
    "悬榜 {0} · 题金榜 {1} · 已解决 {2}": "Pinned {0} - Featured {1} - Solved {2}",
    "成功 {0} · {1}%": "{0} succeeded - {1}%",
    "按业务对象唯一": "Unique per business object",
    "有 {0} 份起草未提交": "{0} drafts not submitted",
    "有规格缺货，下单会失败": "Some SKUs out of stock; orders will fail",
    "未上架 {0} 件": "{0} not listed",
    "未启动 {0} · 已关闭 {1}": "Not started {0} - Closed {1}",
    "永久 {0} · 临时 {1}": "Permanent {0} - Temporary {1}",
    "没有压单": "No stuck orders",
    "没有压着的变更单": "No open change requests",
    "没有在途合同": "No contracts in flight",
    "没有待办": "No pending approvals",
    "没有待受理举报": "No reports to handle",
    "没有待审内容": "No content to review",
    "没有待审帖子": "No posts to review",
    "没有待理申诉": "No appeals to handle",
    "没有悬着的过期合同": "No expired contracts left active",
    "没有拖过期限的活": "Nothing past due",
    "版权复核没有积压": "No copyright reviews pending",
    "申诉没有积压": "No appeals backlog",
    "知识库还空着": "Knowledge base is empty",
    "等下一轮重试 {0}": "{0} waiting for retry",
    "草稿 {0} · 借出 {1}": "Draft {0} - Checked out {1}",
    "草稿 {0} · 共 {1} 版": "Draft {0} - {1} versions",
    "草稿 {0} · 已下架 {1}": "Draft {0} - Off shelf {1}",
    "草稿 {0} · 已下线 {1} · 累计播放 {2}": "Draft {0} - Offline {1} - Total plays {2}",
    "要么续签要么终止，不能悬着": "Renew or terminate; do not leave it hanging",
    "评估/审批 {0} · 执行中 {1}": "Assessing/approving {0} - Executing {1}",
    "评论没有积压": "No comment backlog",
    "超 {0}h 即判断流": "Silent beyond {0}h counts as a break",
    "超 {0}h 未动 {1}": "{1} idle beyond {0}h",
    "超过一天没拉到新信": "No new mail fetched for over a day",
    "过期 {0} 条": "{0} expired",
    "运行中 {0} · 已停 {1}": "Running {0} - Stopped {1}",
    "近 24h · 成功 {0} / 失败 {1}": "Last 24h - {0} succeeded / {1} failed",
    "近七日 +{0}": "Last 7 days +{0}",
    "近七日没有退信": "No bounces in 7 days",
    "近期没有授权到期": "No licenses expiring soon",
    "还没划过围栏": "No geofences drawn yet",
    "还没有一部片子": "No titles yet",
    "还没有上过曲": "No songs yet",
    "还没有上过货": "No products yet",
    "还没有业务打点": "No business points yet",
    "还没有人开帖": "No posts yet",
    "还没有人来问": "No conversations yet",
    "还没有会话": "No conversations yet",
    "还没有发布过": "Nothing published yet",
    "还没有场景": "No scenes yet",
    "还没有建文书房": "No document spaces yet",
    "还没有建项目": "No projects yet",
    "还没有开通邮箱": "No mailboxes yet",
    "还没有排迭代": "No sprints planned",
    "还没有档案进册": "No archives registered",
    "还没有物料主数据": "No material master data",
    "还没有登记合同": "No contracts registered",
    "还没有登记工作项": "No work items yet",
    "进院未上册 {0}": "{0} not registered",
    "送审中，等着运营过目": "In review, awaiting operations",
    "配额都还宽裕": "Quota is comfortable",
    "问过的地址还没记": "No cached addresses yet",
    "高优先级 {0}": "{0} high priority",
    "30 天内没有到期合同": "No contracts expiring within 30 days",
    "30 天续签窗口，提前谈": "30-day renewal window; start the talk early",
    "7 天内到期，不续签就得下线": "Expires within 7 days; goes offline without renewal",
}


def subtitle_english(chinese, en):
    """把 subtitle 完整中文模板拼成英文模板。

    subtitle 形如「静态底 · 后缀」，en 包里没有整句译文，但有两类碎片译文：
    - 静态底原文键：`合同印章` -> `Contract Seals`（数枢殿底 `八方宫署 · 总控` 需专用译文）；
    - 含底的整句模板：`{0} · 契约台账` -> `{0} - Contract Ledger`，
      `{0} · 近 {1} 个统计日` -> `{0} - Last {1} Reporting Days`。
    把静态底下沉成 `{0}` 查整句模板，再把底译文填回、占位符编号回退，得到整句英文。
    后缀是纯占位（日期等）时没有模板译文，直接用 `底译文 · 后缀`。
    """
    if chinese in SUBTITLE_MANUAL:
        return SUBTITLE_MANUAL[chinese]
    # 静态底优先取已知的最长匹配（数枢殿底本身带 " · "）
    bases = sorted((k for k in en if CJK.search(k) and not k.startswith("overview.")
                    and chinese.startswith(k)), key=len, reverse=True)
    base = next((b for b in bases if chinese[len(b):].startswith(" · ")), None)
    if not base:
        match = re.match(r"^([\u4e00-\u9fff]+)\s*·\s*(.+)$", chinese)
        base = match.group(1) if match else None
    if not base or base not in en:
        return None
    base_en = en[base]
    rest = chinese[len(base):].lstrip()
    if not rest.startswith("·"):
        return None
    rest = rest[1:].strip()
    # 有占位符时编号 +1，给静态底的 {0} 腾位（后缀模板键里 {0} 恒指静态底）
    shifted = SLOT.sub(lambda m: "{" + str(int(m.group(0)[1:-1]) + 1) + "}", rest) if SLOT.search(rest) else rest
    template = "{0} · " + shifted
    value = en.get(template)
    if value:
        out = value.replace("{0}", base_en)
        if SLOT.search(out):
            out = SLOT.sub(lambda m: "{" + str(int(m.group(0)[1:-1]) - 1) + "}", out)
        return out
    if not CJK.search(rest):
        return base_en + " · " + rest
    return None


def main(argv):
    write = "--write" in argv
    items, skipped = collect()
    entries, conflicts, no_key = build(items)

    en = load_properties(BUNDLE / "messages_en_US.properties")
    missing_en = []
    resolved = {}
    for key, chinese in entries.items():
        if key in conflicts:
            # 同一语义键对应多条文案（如空态与有数据态各一句 hint），
            # 键不足以区分，退回中文原文键，行为与迁移前一致
            continue
        english = subtitle_english(chinese, en) if key.endswith(".subtitle") else \
            MANUAL_EN.get(chinese) or en.get(chinese)
        if not english or english == chinese or any("\u4e00" <= ch <= "\u9fff" for ch in english):
            missing_en.append((key, chinese))
            continue
        resolved[key] = (chinese, english)

    print(f"扫描到中文条目 {len(items)} 条 → 语义键 {len(entries)} 个")
    print(f"  可落库 {len(resolved)}，缺英文译文 {len(missing_en)}，缺业务 key {len(no_key)}")
    if skipped:
        print(f"  [WARN] 未识别 service/nodeKey 的源文件：{len(skipped)}")
        for path, detail in skipped:
            print(f"    - {path}: {detail}")
    if conflicts:
        print(f"  [WARN] 同键不同文案（跳过，保留中文键路径）：{len(conflicts)} 处")
        for key, values in conflicts.items():
            print(f"    - {key}: {sorted(values)}")
    if missing_en:
        print(f"  [WARN] 缺英文（保留中文回退）：{len(missing_en)} 处")
        for key, chinese in missing_en:
            print(f"    - {key}: {chinese[:40]}")

    print("\n缺业务 key（note/alert 未命名，英文请求仍走中文原文键）：")
    by_service = defaultdict(int)
    for item in no_key:
        by_service[item.service] += 1
    for service, count in sorted(by_service.items()):
        print(f"  {service:10} {count:3}")

    if not write:
        print("\n（未写文件；加 --write 落库）")
        return 0

    ordered = sorted(resolved.items(), key=lambda kv: kv[0])
    # 生成器只负责「能从源码推导出来」的键；已经存在但推不出来的键（如 P1 手写的
    # 动态 subtitle）必须原样保留，否则重建词条块会把它们清掉、英文请求立刻退化
    existing_cn = {k: v for k, v in load_properties(BUNDLE / "messages.properties").items()
                   if k.startswith("overview.")}
    existing_en = {k: v for k, v in load_properties(BUNDLE / "messages_en_US.properties").items()
                   if k.startswith("overview.")}
    kept = sorted(set(existing_cn) - set(resolved))
    cn_block = dict(existing_cn)
    en_block = dict(existing_en)
    for key, (chinese, english) in ordered:
        cn_block[key] = chinese
        en_block[key] = english
    if kept:
        print(f"\n保留手工/未推导键 {len(kept)} 条（不由生成器维护）：")
        for key in kept:
            print(f"  - {key}")

    for name in BUNDLES:
        block = sorted((en_block if name == "messages_en_US.properties" else cn_block).items())
        write_block(BUNDLE / name, block)
        print(f"  写入 {name}: {len(block)} 条")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
