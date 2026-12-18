package com.bluewhale.common.security.abac;

import com.bluewhale.auth.sdk.annotation.DataField;
import com.bluewhale.auth.sdk.annotation.DataResource;
import org.springframework.util.StringUtils;
import tools.jackson.core.JsonGenerator;
import tools.jackson.databind.BeanDescription;
import tools.jackson.databind.SerializationConfig;
import tools.jackson.databind.SerializationContext;
import tools.jackson.databind.ser.BeanPropertyWriter;
import tools.jackson.databind.ser.ValueSerializerModifier;

import java.lang.reflect.Field;
import java.util.ArrayList;
import java.util.List;

/**
 * 数据字段序列化脱敏修饰器（ABAC-M2 / PEP）。
 *
 * <p>在 Jackson 构建 Bean 序列化器时扫描类上的 {@link DataResource} 与属性上的 {@link DataField}：
 * 仅对同时具备「类级数据对象声明」与「字段级数据字段声明」的属性替换为脱敏属性写入器
 * {@link MaskingBeanPropertyWriter}，其余属性原样保留，避免影响既有接口序列化。</p>
 *
 * <p>脱敏判定在每次序列化时按当前 HTTP 请求主体实时计算（策略快照热刷新后立即生效，无需重建序列化器）：
 * 命中 DENY 或敏感字段无白名单时输出 {@code @DataField.mask()}，命中 ALLOW / {@code super_admin}
 * 时保留业务层已构造的值（业务层自身的脱敏仍作为兜底，ABAC 只做进一步收紧或放行）。</p>
 *
 * @author BlueWhale
 */
public class AbacFieldSerializerModifier extends ValueSerializerModifier {

    /** 默认掩码（{@code @DataField.mask()} 为空时兜底） */
    static final String DEFAULT_MASK = "***";

    private final AbacDecider decider;

    /**
     * 构造字段脱敏修饰器
     *
     * @param decider 数据策略判定器
     */
    public AbacFieldSerializerModifier(AbacDecider decider) {
        this.decider = decider;
    }

    /**
     * 替换携带 {@link DataField} 的属性写入器（仅当类上存在 {@link DataResource} 声明）
     *
     * @param config 序列化配置
     * @param beanDescRef Bean 描述
     * @param beanProperties 属性写入器列表
     * @return 替换后的属性写入器列表（无数据字段时原样返回）
     */
    @Override
    public List<BeanPropertyWriter> changeProperties(SerializationConfig config,
                                                     BeanDescription.Supplier beanDescRef,
                                                     List<BeanPropertyWriter> beanProperties) {
        Class<?> beanClass = beanDescRef.get().getBeanClass();
        DataResource resource = beanClass.getAnnotation(DataResource.class);
        if (resource == null) {
            return beanProperties;
        }
        String objectKey = AbacRequestContext.normalizeKey(resource.key());
        if (objectKey.isEmpty()) {
            return beanProperties;
        }
        List<BeanPropertyWriter> replaced = null;
        for (int i = 0; i < beanProperties.size(); i++) {
            BeanPropertyWriter writer = beanProperties.get(i);
            DataField field = findDataField(beanClass, writer);
            if (field == null) {
                continue;
            }
            String fieldKey = StringUtils.hasText(field.key()) ? field.key().trim() : writer.getName();
            String mask = StringUtils.hasText(field.mask()) ? field.mask() : DEFAULT_MASK;
            if (replaced == null) {
                replaced = new ArrayList<>(beanProperties);
            }
            replaced.set(i, new MaskingBeanPropertyWriter(writer, decider, objectKey + ":" + fieldKey,
                    field.sensitive(), mask));
        }
        return replaced == null ? beanProperties : replaced;
    }

    /**
     * 查找属性对应的 {@link DataField} 注解：先看属性成员（getter/字段），再按属性名回查声明字段
     *
     * @param beanClass Bean 类型
     * @param writer 属性写入器
     * @return 注解；缺失返回 {@code null}
     */
    private static DataField findDataField(Class<?> beanClass, BeanPropertyWriter writer) {
        DataField annotation = writer.getAnnotation(DataField.class);
        if (annotation != null) {
            return annotation;
        }
        String propertyName = writer.getName();
        Class<?> current = beanClass;
        while (current != null && current != Object.class) {
            try {
                Field field = current.getDeclaredField(propertyName);
                annotation = field.getAnnotation(DataField.class);
                if (annotation != null) {
                    return annotation;
                }
            } catch (NoSuchFieldException ignored) {
                // 属性名可能与字段名不同（如命名策略改写），继续沿父类查找
            }
            current = current.getSuperclass();
        }
        return null;
    }

    /**
     * 脱敏属性写入器：命中字段策略时以掩码字符串替代原值输出
     *
     * @author BlueWhale
     */
    static final class MaskingBeanPropertyWriter extends BeanPropertyWriter {

        private final AbacDecider decider;
        private final String fieldResourceKey;
        private final boolean sensitive;
        private final String mask;

        /**
         * 基于原属性写入器构造脱敏写入器（保留原属性的名称、顺序与注解元数据）
         *
         * @param base 原属性写入器
         * @param decider 数据策略判定器
         * @param fieldResourceKey 字段资源键（{@code data:crm:customer:taxNo}）
         * @param sensitive 是否敏感字段
         * @param mask 脱敏掩码
         */
        MaskingBeanPropertyWriter(BeanPropertyWriter base, AbacDecider decider, String fieldResourceKey,
                                  boolean sensitive, String mask) {
            super(base);
            this.decider = decider;
            this.fieldResourceKey = fieldResourceKey;
            this.sensitive = sensitive;
            this.mask = mask;
        }

        /**
         * 以属性形式输出：应脱敏时直接写掩码字符串，否则委托原写入器
         *
         * @param bean 当前对象
         * @param gen JSON 生成器
         * @param ctxt 序列化上下文
         * @throws Exception 序列化异常
         */
        @Override
        public void serializeAsProperty(Object bean, JsonGenerator gen, SerializationContext ctxt) throws Exception {
            Object value = get(bean);
            if (shouldMask(value)) {
                gen.writeStringProperty(getName(), mask);
                return;
            }
            super.serializeAsProperty(bean, gen, ctxt);
        }

        /**
         * 以数组元素形式输出（{@code @JsonFormat(shape=ARRAY)}）：应脱敏时写掩码字符串
         *
         * @param bean 当前对象
         * @param gen JSON 生成器
         * @param ctxt 序列化上下文
         * @throws Exception 序列化异常
         */
        @Override
        public void serializeAsElement(Object bean, JsonGenerator gen, SerializationContext ctxt) throws Exception {
            Object value = get(bean);
            if (shouldMask(value)) {
                gen.writeString(mask);
                return;
            }
            super.serializeAsElement(bean, gen, ctxt);
        }

        /**
         * 判断当前值是否应脱敏：空值 / 空白串保持原样（不把空值伪装成掩码）
         *
         * @param value 字段值
         * @return 应脱敏返回 {@code true}
         */
        private boolean shouldMask(Object value) {
            if (value == null) {
                return false;
            }
            if (value instanceof CharSequence text && text.toString().isBlank()) {
                return false;
            }
            AbacUserContext user = AbacRequestContext.currentUser();
            return decider.decideField(fieldResourceKey, sensitive, user).masked();
        }
    }
}
