package com.bluewhale.erp.analytics.infrastructure.support;

import net.sourceforge.pinyin4j.PinyinHelper;
import net.sourceforge.pinyin4j.format.HanyuPinyinCaseType;
import net.sourceforge.pinyin4j.format.HanyuPinyinOutputFormat;
import net.sourceforge.pinyin4j.format.HanyuPinyinToneType;
import net.sourceforge.pinyin4j.format.HanyuPinyinVCharType;
import net.sourceforge.pinyin4j.format.exception.BadHanyuPinyinOutputFormatCombination;

/**
 * 中文检索串生成：无声调全拼（空格分隔）+ 首字母串，用于拼音/首字母模糊检索。
 *
 * <p>示例：{@code 销售日报} → {@code "xiao shou ri bao xsrb"}；
 * 非中文字符保留小写原样（标点转为空格），便于与编号、邮箱等混排检索。</p>
 *
 * @author BlueWhale
 */
public final class PinyinSearchText {

    /** 拼音输出格式：小写、无声调、ü 转 v */
    private static final HanyuPinyinOutputFormat FORMAT = new HanyuPinyinOutputFormat();

    static {
        FORMAT.setCaseType(HanyuPinyinCaseType.LOWERCASE);
        FORMAT.setToneType(HanyuPinyinToneType.WITHOUT_TONE);
        FORMAT.setVCharType(HanyuPinyinVCharType.WITH_V);
    }

    /** 工具类禁止实例化。 */
    private PinyinSearchText() {
    }

    /**
     * 生成检索串。
     *
     * @param text 原始文本
     * @return 全拼 + 首字母检索串；空文本返回 {@code null}
     */
    public static String toSearchText(String text) {
        if (text == null || text.isBlank()) {
            return null;
        }
        StringBuilder full = new StringBuilder();
        StringBuilder initials = new StringBuilder();
        for (char ch : text.toCharArray()) {
            String pinyin = hanYuPinyin(ch);
            if (pinyin != null) {
                if (!full.isEmpty() && full.charAt(full.length() - 1) != ' ') {
                    full.append(' ');
                }
                full.append(pinyin).append(' ');
                initials.append(pinyin.charAt(0));
            } else if (Character.isLetterOrDigit(ch)) {
                full.append(Character.toLowerCase(ch));
            } else {
                full.append(' ');
            }
        }
        String result = (full.toString().trim() + " " + initials).trim();
        return result.isBlank() ? null : result;
    }

    /**
     * 读取单个汉字的无声调拼音。
     *
     * @param ch 字符
     * @return 拼音小写；非汉字或转换失败返回 {@code null}
     */
    private static String hanYuPinyin(char ch) {
        if (ch < '\u4E00' || ch > '\u9FA5') {
            return null;
        }
        try {
            String[] pinyins = PinyinHelper.toHanyuPinyinStringArray(ch, FORMAT);
            return pinyins == null || pinyins.length == 0 ? null : pinyins[0];
        } catch (BadHanyuPinyinOutputFormatCombination exception) {
            return null;
        }
    }
}
