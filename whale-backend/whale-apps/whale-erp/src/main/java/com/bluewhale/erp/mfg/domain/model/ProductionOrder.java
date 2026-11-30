package com.bluewhale.erp.mfg.domain.model;

import com.bluewhale.erp.common.Amounts;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.common.Quantities;
import lombok.Data;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * 生产订单聚合。
 *
 * <p>不变量：产出物料与用料不能为空；计划数量为正；只有草稿可下达；
 * 领料数量不得超过需求数量；完工前全部用料必须领完；完工数量不得超过计划数量。
 * 完工入库单位成本按「累计领料成本 / 计划数量」计算，最后一批完工时结转剩余成本。</p>
 *
 * @author BlueWhale
 */
@Data
public class ProductionOrder {

    /** 单位成本小数位 */
    private static final int COST_SCALE = 4;

    /** 来源单据类型：销售订单 */
    public static final String SOURCE_SALES_ORDER = "SALES_ORDER";

    /** 主键 */
    private Long id;

    /** 生产订单号 */
    private String orderNo;

    /** 产出物料主键 */
    private Long itemId;

    /** 产出物料编码快照 */
    private String itemCode;

    /** 产出物料名称快照 */
    private String itemName;

    /** 计划生产数量 */
    private BigDecimal plannedQuantity;

    /** 已完工数量 */
    private BigDecimal completedQuantity;

    /** 已入库成本 */
    private BigDecimal completedCost;

    /** 累计领料成本 */
    private BigDecimal totalMaterialCost;

    /** 领料仓库 */
    private Long issueWarehouseId;

    /** 领料仓库名称快照 */
    private String issueWarehouseName;

    /** 完工入库仓库 */
    private Long targetWarehouseId;

    /** 完工入库仓库名称快照 */
    private String targetWarehouseName;

    /** 计划开工日期 */
    private LocalDate planStartDate;

    /** 计划完工日期 */
    private LocalDate planEndDate;

    /** 实际完工日期 */
    private LocalDate completeDate;

    /** 状态：DRAFT / RELEASED / IN_PROGRESS / COMPLETED / CLOSED / CANCELLED */
    private String status;

    /** 备注 */
    private String remark;

    /** 工艺路线编号快照 */
    private String routingNo;

    /** 工艺路线版本快照 */
    private String routingVersion;

    /** 工艺路线状态：NONE / SNAPSHOT / FAILED */
    private String routingStatus;

    /** MES 下发状态：NOT_SYNCED / PUSHED / FAILED */
    private String mesSyncStatus;

    /** MES 工单编码 */
    private String mesWorkOrderCode;

    /** 最近成功下发时间 */
    private LocalDateTime mesSyncedAt;

    /** 最近一次下发/拉取失败摘要 */
    private String mesLastError;

    /** 来源单据类型：SALES_ORDER；人工建单为空 */
    private String sourceType;

    /** 来源单据主键 */
    private Long sourceOrderId;

    /** 来源单号 */
    private String sourceOrderNo;

    /** 来源单据行号 */
    private Integer sourceLineNo;

    /** 用料 */
    private List<ProductionMaterial> materials;

    /** 工序（PDM 路线快照） */
    private List<ProductionOperation> operations;

    /** 联产品 / 副产品 */
    private List<ProductionCoproduct> coproducts;

    /**
     * 校验建单数据。
     */
    public void validateForCreate() {
        if (itemCode == null || itemCode.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.ITEM_INVALID, "生产订单产出物料不能为空");
        }
        Quantities.requirePositive(plannedQuantity, "计划生产数量");
        if (materials == null || materials.isEmpty()) {
            throw ErpErrorCode.exception(ErpErrorCode.QUANTITY_INVALID, "生产订单至少需要一条用料");
        }
        for (ProductionMaterial material : materials) {
            material.validate();
        }
        if (planStartDate == null) {
            throw ErpErrorCode.exception(ErpErrorCode.DOC_DATE_INVALID, "生产订单计划开工日期不能为空");
        }
        if (planEndDate != null && planEndDate.isBefore(planStartDate)) {
            throw ErpErrorCode.exception(ErpErrorCode.DOC_DATE_INVALID, "计划完工日期不能早于计划开工日期");
        }
        validateCoproducts();
    }

    /**
     * 校验联副产品：类型、数量、成本分摊比例合计、与主产品及彼此的物料唯一性。
     */
    private void validateCoproducts() {
        if (coproducts == null || coproducts.isEmpty()) {
            return;
        }
        BigDecimal shareTotal = BigDecimal.ZERO;
        Set<String> itemCodes = new HashSet<>();
        for (ProductionCoproduct coproduct : coproducts) {
            coproduct.validate();
            if (coproduct.getItemCode().equals(itemCode)) {
                throw ErpErrorCode.exception(ErpErrorCode.MFG_INVALID, "联副产品不能与主产出物料相同");
            }
            if (!itemCodes.add(coproduct.getItemCode())) {
                throw ErpErrorCode.exception(ErpErrorCode.MFG_INVALID, "联副产品物料不能重复");
            }
            shareTotal = shareTotal.add(coproduct.getCostShare() == null
                    ? BigDecimal.ZERO : coproduct.getCostShare());
        }
        if (shareTotal.compareTo(BigDecimal.ONE) > 0) {
            throw ErpErrorCode.exception(ErpErrorCode.MFG_INVALID, "联副产品成本分摊比例合计不能超过 1");
        }
    }

    /**
     * 下达生产订单。
     */
    public void release() {
        if (!MfgStatus.DRAFT.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.MFG_STATE_CONFLICT, "只有草稿生产订单可以下达");
        }
        status = MfgStatus.RELEASED;
    }

    /**
     * 记录 MES 下发成功。
     *
     * @param workOrderCode MES 工单编码，可为空
     * @param syncedAt      下发时间
     */
    public void markMesPushed(String workOrderCode, LocalDateTime syncedAt) {
        mesSyncStatus = MesStatus.PUSHED;
        mesWorkOrderCode = workOrderCode;
        mesSyncedAt = syncedAt;
        mesLastError = null;
    }

    /**
     * 记录 MES 下发失败。
     *
     * @param error 失败摘要
     */
    public void markMesFailed(String error) {
        mesSyncStatus = MesStatus.FAILED;
        mesLastError = error;
    }

    /**
     * 领料：校验状态与数量后累加用料已领数量。
     *
     * @param material 用料
     * @param quantity 本次领料数量
     */
    public void issue(ProductionMaterial material, BigDecimal quantity) {
        if (!MfgStatus.RELEASED.equals(status) && !MfgStatus.IN_PROGRESS.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.MFG_STATE_CONFLICT, "只有已下达或生产中的订单可以领料");
        }
        material.issue(quantity);
        status = MfgStatus.IN_PROGRESS;
    }

    /**
     * 累加领料成本。
     *
     * @param cost 本次领料成本
     */
    public void accumulateMaterialCost(BigDecimal cost) {
        BigDecimal value = Amounts.nonNegative(cost, "领料成本");
        totalMaterialCost = (totalMaterialCost == null ? BigDecimal.ZERO : totalMaterialCost).add(value);
    }

    /**
     * 工序报工：累计合格/报废数量，非首道工序累计合格量不得超过前道。
     *
     * @param stepNo           工序序号
     * @param qualifiedQuantity 本次合格数量
     * @param scrappedQuantity  本次报废数量
     * @param reportedAt       报工时间
     */
    public void reportOperation(Integer stepNo, BigDecimal qualifiedQuantity, BigDecimal scrappedQuantity,
                                LocalDateTime reportedAt) {
        if (!MfgStatus.RELEASED.equals(status) && !MfgStatus.IN_PROGRESS.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.MFG_STATE_CONFLICT, "只有已下达或生产中的订单可以报工");
        }
        if (operations == null || operations.isEmpty()) {
            throw ErpErrorCode.exception(ErpErrorCode.OPERATION_INVALID, "订单没有工序，无法报工");
        }
        int index = indexOfStep(stepNo);
        ProductionOperation operation = operations.get(index);
        BigDecimal qualified = qualifiedQuantity == null
                ? BigDecimal.ZERO : Quantities.nonNegative(qualifiedQuantity, "报工合格数量");
        BigDecimal prospective = (operation.getQualifiedQuantity() == null
                ? BigDecimal.ZERO : operation.getQualifiedQuantity()).add(qualified);
        if (index > 0) {
            ProductionOperation previous = operations.get(index - 1);
            BigDecimal previousQualified = previous.getQualifiedQuantity() == null
                    ? BigDecimal.ZERO : previous.getQualifiedQuantity();
            if (prospective.compareTo(previousQualified) > 0) {
                throw ErpErrorCode.exception(ErpErrorCode.OPERATION_INVALID,
                        "工序 " + stepNo + " 累计合格数量不能超过前道工序");
            }
        }
        operation.report(qualified, scrappedQuantity, reportedAt);
        status = MfgStatus.IN_PROGRESS;
    }

    /**
     * 退料：按已领成本冲减，状态须为已下达或生产中。
     *
     * @param material 用料
     * @param quantity 退料数量
     * @return 冲减金额
     */
    public BigDecimal returnMaterial(ProductionMaterial material, BigDecimal quantity) {
        requireAdjustableState("退料");
        return reduceMaterialCost(material.reduceIssued(quantity, ErpErrorCode.MATERIAL_RETURN_EXCEEDED));
    }

    /**
     * 报废：按已领成本冲减且不回库存，状态须为已下达或生产中。
     *
     * @param material 用料
     * @param quantity 报废数量
     * @return 冲减金额
     */
    public BigDecimal scrapMaterial(ProductionMaterial material, BigDecimal quantity) {
        requireAdjustableState("报废");
        return reduceMaterialCost(material.reduceIssued(quantity, ErpErrorCode.MATERIAL_SCRAP_EXCEEDED));
    }

    /**
     * 完工入库：返回本次主产品入库金额，最后一批结转剩余材料成本。
     *
     * @param quantity 本次完工数量
     * @param completeDate 实际完工日期
     * @return 本次主产品入库金额
     */
    public BigDecimal complete(BigDecimal quantity, LocalDate completeDate) {
        return completeWithCoproducts(quantity, completeDate).getMainAmount();
    }

    /**
     * 完工入库并按比例分配联产品 / 副产品。
     *
     * <p>本次可用材料成本先按整单口径算出，再按各联副产品 {@code costShare} 分摊，
     * 主产品吸收剩余；联副产品入库数量按整单计划数量与本次完工比例计算，最后一批取剩余量。</p>
     *
     * @param quantity 本次完工数量
     * @param completeDate 实际完工日期
     * @return 本次主产品金额与联副产品入库明细
     */
    public CompletionAllocation completeWithCoproducts(BigDecimal quantity, LocalDate completeDate) {
        if (!MfgStatus.IN_PROGRESS.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.MFG_STATE_CONFLICT, "只有生产中的订单可以完工入库");
        }
        requireOperationsQualified(quantity);
        requireMaterialsIssued();
        Quantities.requirePositive(quantity, "完工数量");
        BigDecimal done = completedQuantity == null ? BigDecimal.ZERO : completedQuantity;
        BigDecimal target = done.add(quantity);
        if (target.compareTo(plannedQuantity) > 0) {
            throw ErpErrorCode.exception(ErpErrorCode.PRODUCTION_COMPLETE_EXCEEDED);
        }
        boolean lastBatch = target.compareTo(plannedQuantity) == 0;
        BigDecimal materialCost = totalMaterialCost == null ? BigDecimal.ZERO : totalMaterialCost;
        BigDecimal unitCost = materialCost.divide(plannedQuantity, COST_SCALE, RoundingMode.HALF_UP);
        BigDecimal amount = unitCost.multiply(quantity).setScale(Amounts.SCALE, RoundingMode.HALF_UP);
        if (lastBatch) {
            BigDecimal capitalized = completedCost == null ? BigDecimal.ZERO : completedCost;
            BigDecimal allocatedToCoproducts = coproductReceivedCost();
            BigDecimal remainder = materialCost.subtract(capitalized).subtract(allocatedToCoproducts);
            amount = remainder.signum() < 0 ? BigDecimal.ZERO : remainder;
        }
        CompletionAllocation allocation = allocateCoproducts(amount, quantity, lastBatch);
        BigDecimal mainAmount = amount.subtract(allocation.getCoproductCost());
        if (mainAmount.signum() < 0) {
            mainAmount = BigDecimal.ZERO;
        }
        allocation.setMainAmount(mainAmount);
        completedQuantity = target;
        completedCost = (completedCost == null ? BigDecimal.ZERO : completedCost).add(mainAmount);
        this.completeDate = completeDate;
        if (lastBatch) {
            status = MfgStatus.COMPLETED;
        }
        return allocation;
    }

    /**
     * 按成本分摊比例分配联副产品，并累计其入库数量与成本。
     *
     * @param batchAmount 本批可分配材料成本
     * @param batchQuantity 本批完工数量
     * @param lastBatch 是否最后一批
     * @return 分配结果
     */
    private CompletionAllocation allocateCoproducts(BigDecimal batchAmount, BigDecimal batchQuantity,
                                                    boolean lastBatch) {
        CompletionAllocation allocation = new CompletionAllocation();
        allocation.setCoproducts(new ArrayList<>());
        if (coproducts == null || coproducts.isEmpty()) {
            allocation.setCoproductCost(BigDecimal.ZERO);
            return allocation;
        }
        BigDecimal total = BigDecimal.ZERO;
        for (ProductionCoproduct coproduct : coproducts) {
            BigDecimal share = coproduct.getCostShare() == null ? BigDecimal.ZERO : coproduct.getCostShare();
            BigDecimal cost = batchAmount.multiply(share).setScale(Amounts.SCALE, RoundingMode.HALF_UP);
            BigDecimal quantity = nextCoproductQuantity(coproduct, batchQuantity, lastBatch);
            coproduct.receive(quantity, cost);
            total = total.add(cost);
            CoproductAllocation line = new CoproductAllocation();
            line.setLine(coproduct);
            line.setQuantity(quantity);
            line.setAmount(cost);
            allocation.getCoproducts().add(line);
        }
        allocation.setCoproductCost(total);
        return allocation;
    }

    /**
     * 计算本批联副产品入库数量：按完工比例，最后一批取剩余计划量。
     *
     * @param coproduct 联副产品
     * @param batchQuantity 本批完工数量
     * @param lastBatch 是否最后一批
     * @return 本批入库数量
     */
    private BigDecimal nextCoproductQuantity(ProductionCoproduct coproduct, BigDecimal batchQuantity,
                                             boolean lastBatch) {
        BigDecimal received = coproduct.getReceivedQuantity() == null
                ? BigDecimal.ZERO : coproduct.getReceivedQuantity();
        BigDecimal planned = coproduct.getPlannedQuantity() == null
                ? BigDecimal.ZERO : coproduct.getPlannedQuantity();
        BigDecimal remaining = planned.subtract(received);
        if (remaining.signum() <= 0) {
            return BigDecimal.ZERO;
        }
        if (lastBatch) {
            return remaining;
        }
        BigDecimal proportional = planned.multiply(batchQuantity)
                .divide(plannedQuantity, Quantities.SCALE, RoundingMode.HALF_UP);
        return proportional.compareTo(remaining) > 0 ? remaining : proportional;
    }

    /**
     * 统计联副产品累计已分配成本。
     *
     * @return 联副产品累计入库成本
     */
    private BigDecimal coproductReceivedCost() {
        if (coproducts == null) {
            return BigDecimal.ZERO;
        }
        BigDecimal total = BigDecimal.ZERO;
        for (ProductionCoproduct coproduct : coproducts) {
            total = total.add(coproduct.getReceivedCost() == null ? BigDecimal.ZERO : coproduct.getReceivedCost());
        }
        return total;
    }

    /**
     * 结案：仅已完工订单可结案。
     */
    public void close() {
        if (!MfgStatus.COMPLETED.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.MFG_STATE_CONFLICT, "只有已完工生产订单可以结案");
        }
        status = MfgStatus.CLOSED;
    }

    /**
     * 取消生产订单：仅草稿或已下达可取消。
     */
    public void cancel() {
        if (!MfgStatus.DRAFT.equals(status) && !MfgStatus.RELEASED.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.MFG_STATE_CONFLICT, "已领料或已完工的生产订单不能取消");
        }
        status = MfgStatus.CANCELLED;
    }

    /**
     * 校验全部非倒冲用料均已领完。
     */
    private void requireMaterialsIssued() {
        for (ProductionMaterial material : materials) {
            if (Boolean.TRUE.equals(material.getBackflush())) {
                continue;
            }
            if (!material.fullyIssued()) {
                throw ErpErrorCode.exception(ErpErrorCode.MATERIAL_NOT_ISSUED,
                        "物料 " + material.getItemCode() + " 尚未领完，禁止完工入库");
            }
        }
    }

    /**
     * 存在工序时，本批完工后累计完工量不得超过末道工序累计合格量。
     *
     * @param quantity 本批完工数量
     */
    private void requireOperationsQualified(BigDecimal quantity) {
        if (operations == null || operations.isEmpty()) {
            return;
        }
        ProductionOperation last = operations.stream()
                .max(Comparator.comparing(ProductionOperation::getStepNo))
                .orElse(null);
        BigDecimal qualified = last == null || last.getQualifiedQuantity() == null
                ? BigDecimal.ZERO : last.getQualifiedQuantity();
        BigDecimal done = completedQuantity == null ? BigDecimal.ZERO : completedQuantity;
        if (done.add(quantity).compareTo(qualified) > 0) {
            throw ErpErrorCode.exception(ErpErrorCode.OPERATION_INVALID,
                    "本批完工数量超过末道工序累计合格数量");
        }
    }

    /**
     * 按工序号查找下标。
     *
     * @param stepNo 工序号
     * @return 下标
     */
    private int indexOfStep(Integer stepNo) {
        for (int index = 0; index < operations.size(); index++) {
            if (operations.get(index).getStepNo().equals(stepNo)) {
                return index;
            }
        }
        throw ErpErrorCode.exception(ErpErrorCode.PRODUCTION_OPERATION_NOT_FOUND);
    }

    /**
     * 校验订单可执行退料 / 报废。
     *
     * @param action 动作名称
     */
    private void requireAdjustableState(String action) {
        if (!MfgStatus.RELEASED.equals(status) && !MfgStatus.IN_PROGRESS.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.MFG_STATE_CONFLICT,
                    "只有已下达或生产中的订单可以" + action);
        }
    }

    /**
     * 冲减订单累计材料成本。
     *
     * @param amount 冲减金额
     * @return 冲减金额
     */
    private BigDecimal reduceMaterialCost(BigDecimal amount) {
        BigDecimal cost = totalMaterialCost == null ? BigDecimal.ZERO : totalMaterialCost;
        BigDecimal remaining = cost.subtract(amount);
        totalMaterialCost = remaining.signum() < 0 ? BigDecimal.ZERO : remaining;
        return amount;
    }

    /**
     * 完工分配结果：主产品金额与联副产品入库明细。
     */
    @Data
    public static class CompletionAllocation {

        /** 本次主产品入库金额 */
        private BigDecimal mainAmount;

        /** 本次联副产品入库成本合计 */
        private BigDecimal coproductCost;

        /** 联副产品入库明细 */
        private List<CoproductAllocation> coproducts;
    }

    /**
     * 单个联副产品入库明细。
     */
    @Data
    public static class CoproductAllocation {

        /** 联副产品 */
        private ProductionCoproduct line;

        /** 本次入库数量 */
        private BigDecimal quantity;

        /** 本次入库成本 */
        private BigDecimal amount;
    }
}
